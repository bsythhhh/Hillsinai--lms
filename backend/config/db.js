const mongoose = require("mongoose");

let memoryServer = null;

function isPlaceholderUri(uri) {
  if (!uri || typeof uri !== "string") return true;
  const trimmed = uri.trim();
  return !trimmed || trimmed.includes("<username>") || trimmed.includes("<password>") || trimmed.includes("<cluster>");
}

async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!isPlaceholderUri(uri)) {
    try {
      const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 6000, maxPoolSize: 10 });
      console.log(`MongoDB connected: ${conn.connection.host}`);
      return { isInMemory: false };
    } catch (error) {
      if (process.env.NODE_ENV === "production") {
        console.error(`MongoDB connection error: ${error.message}`);
        process.exit(1);
      }
      console.warn(`WARNING: Failed to connect to MONGO_URI (${error.message}). Falling back to mongodb-memory-server for development.`);
    }
  } else {
    console.warn("WARNING: MONGO_URI is missing or a placeholder. Using mongodb-memory-server for development.");
  }

  const { MongoMemoryServer } = require("mongodb-memory-server");
  memoryServer = await MongoMemoryServer.create();
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri);
  console.log(`mongodb-memory-server connected: ${memUri}`);
  return { isInMemory: true };
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
