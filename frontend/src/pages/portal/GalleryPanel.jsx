import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, resolveMediaUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { Images } from "lucide-react";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

export default function GalleryPanel({ showToast }) {
  const { user } = useAuth();
  const canManage = user?.role === "media";

  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: "", img: "", photoFile: null });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getGalleryPhotos();
      setPhotos(res.data || []);
    } catch (err) {
      if (/route not found/i.test(err.message || "")) {
        showToast("Backend needs redeployment on Render to enable /api/gallery", "error");
      } else {
        showToast(err.message, "error");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (uploading) return;
    if (!form.photoFile && !form.img.trim()) {
      return showToast("Please select a photo from your device or enter an image URL", "error");
    }
    setUploading(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append("title", form.title.trim() || "Campus Moment");
      if (form.img.trim()) fd.append("img", form.img.trim());
      if (form.photoFile) fd.append("photo", form.photoFile);

      await api.uploadGalleryPhoto(fd, (evt) => {
        if (evt?.total) {
          setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      });
      showToast("Photo uploaded to Campus Gallery");
      setModalOpen(false);
      setForm({ title: "", img: "", photoFile: null });
      load();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteGalleryPhoto(id);
      showToast("Gallery photo removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>Campus Gallery Photos</h3>
          <p>Photos uploaded here appear directly in the public Campus in Orbit Gallery</p>
        </div>
        <div className="search-filters">
          <Link to="/gallery" className="btn-soft">
            <i className="fa-solid fa-images" /> View Public Gallery
          </Link>
          {canManage && (
            <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
              + Upload Gallery Photo
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p>Loading gallery photos...</p>
      ) : photos.length ? (
        <div className="cards-grid">
          {photos.map((p) => (
            <article key={p._id} className="item-card event-news-card">
              <div className="event-news-media">
                <img src={resolveMediaUrl(p.img)} alt={p.alt || p.title} />
                <span className="event-news-badge">Gallery</span>
              </div>
              <div className="event-news-body">
                <h3>{p.title}</h3>
                <div className="item-card-meta">
                  <span>By {p.uploadedBy || "Campus Media"}</span>
                  <span>{p.createdAt ? p.createdAt.slice(0, 10) : ""}</span>
                </div>
                {canManage && (
                  <div className="event-actions">
                    <button type="button" className="icon-btn del" onClick={() => handleDelete(p._id)}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Images}
          title="No custom gallery photos yet"
          description={canManage ? 'Click "+ Upload Gallery Photo" to add photos to the Campus in Orbit gallery.' : "Uploaded campus photos will appear here."}
        />
      )}

      <Modal open={modalOpen} title="Upload Photo to Campus Gallery" onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handleUpload}>
          <div>
            <label>Photo Title / Caption</label>
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Think Tank Camp / Annual Sports Meet"
              required
            />
          </div>
          <div>
            <label>Upload Photo from Device</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setForm((p) => ({ ...p, photoFile: e.target.files?.[0] || null }))}
            />
            {form.photoFile && <small style={{ color: "#166534" }}>Selected: {form.photoFile.name}</small>}
          </div>
          <div>
            <label>Or Image URL (optional)</label>
            <input
              value={form.img}
              onChange={(e) => setForm((p) => ({ ...p, img: e.target.value }))}
              placeholder="https://... (optional if uploading a file)"
            />
          </div>
          {uploading && form.photoFile && (
            <div style={{ fontSize: 12.5, color: "#344535", fontWeight: 600 }}>
              Uploading photo: {uploadProgress}%
              <div style={{ height: 6, borderRadius: 999, background: "#e5e7eb", overflow: "hidden", marginTop: 4 }}>
                <div style={{ width: `${uploadProgress}%`, height: "100%", background: "#344535", transition: "width 0.2s ease" }} />
              </div>
            </div>
          )}
          <button type="submit" className="btn-primary btn-full" disabled={uploading}>
            {uploading ? `Uploading ${uploadProgress}%...` : "Upload to Gallery"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
