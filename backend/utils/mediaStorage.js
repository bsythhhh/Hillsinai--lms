const crypto = require("crypto");
const { Readable } = require("stream");
const mongoose = require("mongoose");

function getCloudinaryConfig() {
  if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    return {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME.trim(),
      apiKey: process.env.CLOUDINARY_API_KEY.trim(),
      apiSecret: process.env.CLOUDINARY_API_SECRET.trim()
    };
  }
  const rawUrl = process.env.CLOUDINARY_URL || "";
  const match = rawUrl.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/i);
  if (match) {
    return {
      apiKey: match[1].trim(),
      apiSecret: match[2].trim(),
      cloudName: match[3].trim()
    };
  }
  return null;
}

function getGridFsBucket() {
  if (!mongoose.connection?.db) {
    throw new Error("MongoDB connection is not ready for media storage");
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "media"
  });
}

async function uploadToCloudinary({ buffer, originalname, mimetype }, cfg) {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "hillsinai-lms";
  const signStr = `folder=${folder}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = crypto.createHash("sha1").update(signStr).digest("hex");

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimetype || "application/octet-stream" }), originalname || "upload");
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/auto/upload`, {
    method: "POST",
    body: form
  });
  const data = await res.json();
  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || "Cloudinary upload failed");
  }
  return {
    url: data.secure_url,
    storage: "cloudinary",
    publicId: data.public_id
  };
}

function uploadToGridFs({ buffer, originalname, mimetype }) {
  return new Promise((resolve, reject) => {
    const bucket = getGridFsBucket();
    const safeName = `${Date.now()}-${String(originalname || "media").replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const uploadStream = bucket.openUploadStream(safeName, {
      contentType: mimetype || "application/octet-stream",
      metadata: {
        originalName: originalname || safeName,
        mimetype: mimetype || "application/octet-stream",
        size: buffer.length
      }
    });

    Readable.from(buffer)
      .pipe(uploadStream)
      .on("error", reject)
      .on("finish", () => {
        resolve({
          url: `/api/media/${uploadStream.id}`,
          storage: "gridfs",
          fileId: String(uploadStream.id)
        });
      });
  });
}

async function uploadBufferToPersistentStorage(file) {
  if (!file || !file.buffer) return null;
  const cloudCfg = getCloudinaryConfig();
  if (cloudCfg) {
    return uploadToCloudinary(file, cloudCfg);
  }
  return uploadToGridFs(file);
}

async function streamGridFsMedia(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: "Media not found" });
    }
    const objectId = new mongoose.Types.ObjectId(id);
    const bucket = getGridFsBucket();
    const files = await bucket.find({ _id: objectId }).toArray();
    if (!files.length) {
      return res.status(404).json({ success: false, message: "Media not found" });
    }

    const fileDoc = files[0];
    const totalLength = fileDoc.length;
    const contentType =
      fileDoc.contentType || fileDoc.metadata?.mimetype || "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Cache-Control", "public, max-age=31536000");

    const range = req.headers.range;
    if (range && totalLength > 0) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : totalLength - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start >= totalLength || end >= totalLength || start > end) {
        res.status(416).setHeader("Content-Range", `bytes */${totalLength}`);
        return res.end();
      }

      res.status(206);
      res.setHeader("Content-Range", `bytes ${start}-${end}/${totalLength}`);
      res.setHeader("Content-Length", end - start + 1);
      bucket.openDownloadStream(objectId, { start, end: end + 1 }).pipe(res);
      return;
    }

    res.setHeader("Content-Length", totalLength);
    bucket.openDownloadStream(objectId).pipe(res);
  } catch (error) {
    next(error);
  }
}

async function deleteStoredMediaByUrl(url) {
  if (!url) return;
  const match = String(url).match(/\/api\/media\/([a-f0-9]{24})/i);
  if (!match) return;
  try {
    const bucket = getGridFsBucket();
    await bucket.delete(new mongoose.Types.ObjectId(match[1]));
  } catch {
    // Ignore if already deleted
  }
}

module.exports = {
  uploadBufferToPersistentStorage,
  streamGridFsMedia,
  deleteStoredMediaByUrl
};
