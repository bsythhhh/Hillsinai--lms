import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, resolveMediaUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";

function getLocalToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const TODAY = getLocalToday();

export default function EventsPanel({ showToast }) {
  const { user } = useAuth();
  const canManage = ["admin", "coordinator", "media"].includes(user?.role);
  const isStudent = user?.role === "student";

  const [events, setEvents] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    type: "College Event",
    date: TODAY,
    venue: "",
    img: "",
    video: "",
    photoFile: null,
    videoFile: null,
    desc: ""
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getUpdates();
      setEvents(res.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (publishing) return;
    setPublishing(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("type", form.type);
      fd.append("date", form.date);
      fd.append("venue", form.venue);
      if (form.img && form.img.trim()) fd.append("img", form.img.trim());
      if (form.video && form.video.trim()) fd.append("video", form.video.trim());
      fd.append("desc", form.desc);
      if (form.photoFile) fd.append("photo", form.photoFile);
      if (form.videoFile) fd.append("videoFile", form.videoFile);

      await api.createUpdate(fd, (evt) => {
        if (evt?.total) {
          setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      });
      showToast(`Published "${form.title}"`);
      setModalOpen(false);
      setForm({
        title: "",
        type: "College Event",
        date: TODAY,
        venue: "",
        img: "",
        video: "",
        photoFile: null,
        videoFile: null,
        desc: ""
      });
      load();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setPublishing(false);
      setUploadProgress(0);
    }
  };

  const handleRegister = async (id) => {
    try {
      await api.toggleEventRegistration(id);
      showToast("Updated event registration");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteUpdate(id);
      showToast("Event removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const filtered = events.filter((ev) => typeFilter === "all" || ev.type === typeFilter);

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div><h3>Events &amp; Announcements</h3><p>Campus news, sports meets &amp; official circulars</p></div>
        <div className="search-filters">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All Categories</option>
            <option>College Event</option>
            <option>Sports Event</option>
            <option>Circular</option>
          </select>
          {canManage && <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>+ Post Event</button>}
        </div>
      </div>

      {loading ? <p>Loading events...</p> : (
        <div className="cards-grid">
          {filtered.map((ev) => {
            const myId = user?.studentId || user?.campusId || user?.id || user?._id;
            const regList = ev.registeredStudentIds || ev.registered || [];
            const isReg = regList.includes(myId);
            const videoSrc = resolveMediaUrl(ev.video);
            const imgSrc = resolveMediaUrl(ev.img || "/images/campus1.jpeg");
            return (
              <article key={ev._id} className="item-card event-news-card">
                <div className="event-news-media">
                  {videoSrc ? (
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      poster={imgSrc}
                      src={videoSrc}
                      style={{ width: "100%", height: "100%", objectFit: "cover", background: "#000" }}
                    />
                  ) : (
                    <img src={imgSrc} alt={ev.title} />
                  )}
                  <span className="event-news-badge">{ev.type}</span>
                </div>
                <div className="event-news-body">
                  <div className="item-card-top">
                    <span className="badge badge-warn">{ev.date}</span>
                    <span className="badge badge-sage">{regList.length} Registered</span>
                  </div>
                  <h3>{ev.title}</h3>
                  <p>{ev.desc}</p>
                  <div className="item-card-meta"><span><i className="fa-solid fa-location-dot" /> {ev.venue}</span></div>
                  <div className="event-actions">
                    {isStudent && ev.type !== "Circular" && (
                      <button type="button" className={isReg ? "btn-soft" : "btn-primary"} onClick={() => handleRegister(ev._id)}>
                        {isReg ? "Registered ✓" : "Register"}
                      </button>
                    )}
                    <Link to="/updates" className="btn-soft">Official Updates</Link>
                    {canManage && <button type="button" className="icon-btn del" onClick={() => handleDelete(ev._id)}><i className="fa-solid fa-trash" /></button>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title="Post Event or Circular" onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handleCreate}>
          <div><label>Title</label><input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required /></div>
          <div className="modal-form-row">
            <div><label>Category</label><select value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}><option>College Event</option><option>Sports Event</option><option>Circular</option></select></div>
            <div><label>Date</label><input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} required /></div>
          </div>
          <div><label>Venue / Office</label><input value={form.venue} onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))} required /></div>
          <div className="modal-form-row">
            <div>
              <label>Upload Photo</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setForm((p) => ({ ...p, photoFile: e.target.files?.[0] || null }))}
              />
              {form.photoFile && <small style={{ color: "#166534" }}>Selected: {form.photoFile.name}</small>}
            </div>
            <div>
              <label>Upload Video</label>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setForm((p) => ({ ...p, videoFile: e.target.files?.[0] || null }))}
              />
              {form.videoFile && <small style={{ color: "#166534" }}>Selected: {form.videoFile.name}</small>}
            </div>
          </div>
          <div className="modal-form-row">
            <div><label>Or Image Path / URL</label><input value={form.img} onChange={(e) => setForm((p) => ({ ...p, img: e.target.value }))} placeholder="https://... (optional)" /></div>
            <div><label>Or Video Link / URL</label><input value={form.video} onChange={(e) => setForm((p) => ({ ...p, video: e.target.value }))} placeholder="https://... (optional)" /></div>
          </div>
          <div><label>Details</label><textarea rows={3} value={form.desc} onChange={(e) => setForm((p) => ({ ...p, desc: e.target.value }))} required /></div>
          {publishing && (form.photoFile || form.videoFile) && (
            <div style={{ fontSize: 12.5, color: "#344535", fontWeight: 600 }}>
              Uploading media: {uploadProgress}%
              <div style={{ height: 6, borderRadius: 999, background: "#e5e7eb", overflow: "hidden", marginTop: 4 }}>
                <div style={{ width: `${uploadProgress}%`, height: "100%", background: "#344535", transition: "width 0.2s ease" }} />
              </div>
            </div>
          )}
          <button type="submit" className="btn-primary btn-full" disabled={publishing}>
            {publishing ? (uploadProgress > 0 && uploadProgress < 100 ? `Uploading ${uploadProgress}%...` : "Publishing...") : "Publish"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
