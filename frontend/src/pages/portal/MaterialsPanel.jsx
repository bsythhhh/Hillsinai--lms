import { useEffect, useState } from "react";
import { api, resolveMediaUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import StudentSubjectPicker from "../../components/StudentSubjectPicker";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";

export default function MaterialsPanel({ showToast, subjectFilter }) {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = ["teacher"].includes(user?.role);
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [items, setItems] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [pickedSubject, setPickedSubject] = useState("");
  const activeSubject = subjectFilter || pickedSubject;
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [videoModal, setVideoModal] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [form, setForm] = useState({ title: "", type: "Study Material", year: teacherYears[0] || "1st Year", subject: teacherSubjects[0] || "", link: "", desc: "", file: null });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getMaterials({ type: typeFilter, year: yearFilter });
      setItems(res.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [typeFilter, yearFilter]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (uploading) return;
    setUploading(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("type", form.type);
      fd.append("year", form.year);
      fd.append("subject", form.subject);
      fd.append("link", form.link);
      fd.append("desc", form.desc);
      if (form.file) fd.append("file", form.file);

      await api.createMaterial(fd, (evt) => {
        if (evt?.total) {
          setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      });
      showToast(`Published ${form.type}: "${form.title}"`);
      setModalOpen(false);
      setForm({ title: "", type: "Study Material", year: teacherYears[0] || "1st Year", subject: teacherSubjects[0] || "", link: "", desc: "", file: null });
      load();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const isPlaceholderLink = (url) => /^https?:\/\/(www\.)?example\.com/i.test(String(url || "").trim());

  const handleOpenMedia = async (m) => {
    const isVideo = (m.fileMime && m.fileMime.startsWith("video/")) || /\.(mp4|webm|ogg|mov)$/i.test(m.fileName || "") || m.type === "Recorded Class";
    if (m.fileUrl) {
      const directUrl = resolveMediaUrl(m.fileUrl);
      if (isVideo) {
        setVideoModal({ title: m.title, url: directUrl, fileName: m.fileName || "recorded-class.mp4" });
      } else {
        window.open(directUrl, "_blank", "noopener,noreferrer");
      }
      return;
    }
    if (m.filePath) {
      try {
        const blob = await api.downloadMaterialBlob(m._id);
        const url = URL.createObjectURL(blob);
        if (isVideo) {
          setVideoModal({ title: m.title, url, fileName: m.fileName || "recorded-class.mp4" });
        } else {
          const a = document.createElement("a");
          a.href = url;
          a.download = m.fileName || "material";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
      } catch (err) {
        let msg = err?.message || "Failed to open file";
        if (err?.response?.data instanceof Blob) {
          try {
            const txt = await err.response.data.text();
            const parsed = JSON.parse(txt);
            if (parsed?.message) msg = parsed.message;
          } catch {
            // ignore non-JSON blob
          }
        }
        if (/404|not found/i.test(msg)) {
          msg = "File not found on server. Please ask your teacher to re-upload this material.";
        }
        showToast(msg, "error");
      }
    } else if (m.link && !isPlaceholderLink(m.link)) {
      window.open(/^https?:\/\//i.test(m.link) ? m.link : `https://${m.link}`, "_blank", "noopener,noreferrer");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteMaterial(id);
      showToast("Material removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  if (isStudent && !activeSubject) {
    return (
      <StudentSubjectPicker
        title="Study Materials — Select Subject"
        subtitle="Click a subject to view its study materials, notes, and recorded classes"
        items={items}
        singularLabel="Material"
        pluralLabel="Materials"
        onSelectSubject={setPickedSubject}
      />
    );
  }

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div><h3>Study Material, Notes &amp; Recorded Classes</h3><p>Server-stored files (multer /uploads) &amp; class links</p></div>
        <div className="search-filters">
          {isStudent && !subjectFilter && pickedSubject && (
            <button type="button" className="btn-soft" onClick={() => setPickedSubject("")}>
              <i className="fa-solid fa-arrow-left" /> All Subjects
            </button>
          )}
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All Types</option>
            <option value="Study Material">Study Material</option>
            <option value="Notes">Notes</option>
            <option value="Recorded Class">Recorded Class</option>
          </select>
          {!isStudent && (
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">All Assigned Years</option>
              {teacherYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}
          {canManage && <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>+ Add Material</button>}
        </div>
      </div>

      {loading ? <p>Loading study materials...</p> : (
        <div className="cards-grid">
          {items.filter((m) => !activeSubject || m.subject === activeSubject).map((m) => (
            <article key={m._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{m.type}</span>
                <span className="badge badge-warn">{m.year}</span>
              </div>
              <h3>{m.title}</h3>
              <p>{m.desc}</p>
              <div className="item-card-meta"><span>{m.subject}</span><span>By {m.teacher} · {m.date}</span></div>
              <div className="event-actions" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", maxWidth: "100%", minWidth: 0 }}>
                {(m.fileUrl || m.filePath || (m.link && !isPlaceholderLink(m.link))) && (
                  <button
                    type="button"
                    className="btn-soft"
                    onClick={() => handleOpenMedia(m)}
                    title={m.type === "Recorded Class" ? "Watch Class" : m.fileName || "Open"}
                    style={{ maxWidth: "100%", minWidth: 0, flex: "0 1 auto", display: "inline-flex", alignItems: "center", gap: "6px", overflow: "hidden" }}
                  >
                    <i className={`fa-solid ${m.type === "Recorded Class" ? "fa-play" : "fa-download"}`} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                      {m.type === "Recorded Class" ? "Watch Class" : m.fileName || "Open"}
                    </span>
                  </button>
                )}
                {canManage && <button type="button" className="icon-btn del" style={{ flexShrink: 0 }} onClick={() => handleDelete(m._id)}><i className="fa-solid fa-trash" /></button>}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Add Study Material / Notes / Recorded Class" onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handleUpload}>
          <div><label>Title</label><input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required /></div>
          <div className="modal-form-row">
            <div><label>Type</label><select value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}><option>Study Material</option><option>Notes</option><option>Recorded Class</option></select></div>
            <div><label>Year</label><select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>{teacherYears.map((y) => <option key={y}>{y}</option>)}</select></div>
          </div>
          <div><label>Subject</label><select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>{teacherSubjects.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="modal-form-row">
            <div><label>Upload File (PDF / Video / Doc)</label><input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,video/*" onChange={(e) => setForm((p) => ({ ...p, file: e.target.files?.[0] || null }))} /></div>
            <div><label>Or Video / Drive Link</label><input type="text" value={form.link} onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))} placeholder="https://..." /></div>
          </div>
          <div><label>Description</label><textarea rows={3} value={form.desc} onChange={(e) => setForm((p) => ({ ...p, desc: e.target.value }))} required /></div>
          {uploading && form.file && (
            <div style={{ fontSize: 12.5, color: "#344535", fontWeight: 600 }}>
              Uploading file: {uploadProgress}%
              <div style={{ height: 6, borderRadius: 999, background: "#e5e7eb", overflow: "hidden", marginTop: 4 }}>
                <div style={{ width: `${uploadProgress}%`, height: "100%", background: "#344535", transition: "width 0.2s ease" }} />
              </div>
            </div>
          )}
          <button type="submit" className="btn-primary btn-full" disabled={uploading}>{uploading ? (uploadProgress > 0 && uploadProgress < 100 ? `Uploading ${uploadProgress}%...` : "Publishing...") : "Publish to Students"}</button>
        </form>
      </Modal>

      <Modal
        open={Boolean(videoModal)}
        title={`Recorded Class — ${videoModal?.title || ""}`}
        onClose={() => {
          if (videoModal?.url) URL.revokeObjectURL(videoModal.url);
          setVideoModal(null);
        }}
      >
        {videoModal && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <video controls playsInline preload="metadata" autoPlay style={{ width: "100%", maxHeight: 400, borderRadius: 10, background: "#000" }} src={videoModal.url} />
            <a href={videoModal.url} download={videoModal.fileName} className="btn-soft">Download Video</a>
          </div>
        )}
      </Modal>
    </div>
  );
}
