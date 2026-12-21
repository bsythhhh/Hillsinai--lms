import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { Handshake } from "lucide-react";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

function getLocalToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const TODAY = getLocalToday();

export default function MeetingsPanel({ showToast }) {
  const { user } = useAuth();
  const canManage = ["admin", "coordinator"].includes(user?.role);

  const [meetings, setMeetings] = useState([]);
  const [audienceFilter, setAudienceFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    audience: "all",
    year: "all",
    date: TODAY,
    time: "10:30 AM",
    mode: "In-Person",
    venue: "Seminar Hall",
    meetLink: "",
    agenda: ""
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getMeetings();
      setMeetings(res.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handlePublish = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.createMeeting(form);
      showToast("Meeting published & notification sent");
      setModalOpen(false);
      setForm({
        title: "",
        audience: "all",
        year: "all",
        date: TODAY,
        time: "10:30 AM",
        mode: "In-Person",
        venue: "Seminar Hall",
        meetLink: "",
        agenda: ""
      });
      load();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteMeeting(id);
      showToast("Meeting removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const visible = meetings.filter((m) => audienceFilter === "all" || m.audience === audienceFilter);

  const audienceLabel = (aud) => {
    if (aud === "teacher") return "Teachers Only";
    if (aud === "student") return "Students Only";
    return "Teachers & Students";
  };

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>Campus Meetings</h3>
          <p>
            {canManage
              ? "Schedule & publish meetings — automatically notifies Student & Teacher portals"
              : "Scheduled meetings published by Coordinator & Admin"}
          </p>
        </div>
        <div className="search-filters">
          {canManage && (
            <select value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value)}>
              <option value="all">All Audiences</option>
              <option value="teacher">Teachers Only</option>
              <option value="student">Students Only</option>
            </select>
          )}
          {canManage && (
            <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
              + Publish Meeting
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p>Loading meetings...</p>
      ) : visible.length ? (
        <div className="cards-grid">
          {visible.map((m) => (
            <article key={m._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{audienceLabel(m.audience)}</span>
                <span className={`badge ${m.mode === "Online" ? "badge-success" : "badge-warn"}`}>
                  {m.mode} · {m.year === "all" ? "All Years" : m.year}
                </span>
              </div>
              <h3>{m.title}</h3>
              <p>{m.agenda}</p>
              <div className="item-card-meta">
                <span><i className="fa-regular fa-calendar" /> {m.date} · {m.time}</span>
                <span>
                  <i className={`fa-solid ${m.mode === "Online" ? "fa-video" : "fa-location-dot"}`} />{" "}
                  {m.mode === "Online" ? "Google Meet / Online" : m.venue || "Campus Hall"}
                </span>
              </div>
              <div className="item-card-meta">
                <span>Published by {m.publishedBy} ({m.publishedRole})</span>
              </div>
              <div className="event-actions">
                {m.mode === "Online" && m.meetLink && (
                  <a
                    href={/^https?:\/\//i.test(m.meetLink) ? m.meetLink : `https://${m.meetLink}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary"
                  >
                    <i className="fa-solid fa-video" /> Join Meeting
                  </a>
                )}
                {canManage && (
                  <button type="button" className="icon-btn del" onClick={() => handleDelete(m._id)}>
                    <i className="fa-solid fa-trash" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={Handshake} title="No meetings scheduled" description="Published campus and department meetings will appear here." />
      )}

      <Modal open={modalOpen} title="Publish Meeting (Notifies Student & Teacher Portals)" onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handlePublish}>
          <div>
            <label>Meeting Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Monthly Academic Review / OJT Briefing"
              required
            />
          </div>
          <div className="modal-form-row">
            <div>
              <label>Notify Audience</label>
              <select value={form.audience} onChange={(e) => setForm((p) => ({ ...p, audience: e.target.value }))}>
                <option value="all">Teachers &amp; Students</option>
                <option value="teacher">Teachers Only</option>
                <option value="student">Students Only</option>
              </select>
            </div>
            <div>
              <label>Target Year</label>
              <select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>
                <option value="all">All Years</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
              </select>
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <div>
              <label>Time</label>
              <input
                value={form.time}
                onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))}
                placeholder="e.g. 10:30 AM"
                required
              />
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Mode</label>
              <select value={form.mode} onChange={(e) => setForm((p) => ({ ...p, mode: e.target.value }))}>
                <option value="In-Person">In-Person</option>
                <option value="Online">Online (Google Meet)</option>
              </select>
            </div>
            {form.mode === "Online" ? (
              <div>
                <label>Meeting Link</label>
                <input
                  value={form.meetLink}
                  onChange={(e) => setForm((p) => ({ ...p, meetLink: e.target.value }))}
                  placeholder="https://meet.google.com/..."
                />
              </div>
            ) : (
              <div>
                <label>Venue</label>
                <input
                  value={form.venue}
                  onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                  placeholder="e.g. Seminar Hall / Room 201"
                />
              </div>
            )}
          </div>
          <div>
            <label>Agenda / Details</label>
            <textarea
              rows={3}
              value={form.agenda}
              onChange={(e) => setForm((p) => ({ ...p, agenda: e.target.value }))}
              placeholder="Meeting purpose and instructions..."
              required
            />
          </div>
          <button type="submit" className="btn-primary btn-full" disabled={submitting}>
            {submitting ? "Publishing..." : "Publish Meeting & Notify"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
