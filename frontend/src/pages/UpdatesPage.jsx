import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, resolveMediaUrl } from "../services/api";

const FALLBACK_UPDATES = [
  { id: "EVT-1", type: "College Event", title: "Sama Graa – The Art of Admission & Retention", date: "2026-12-05", venue: "Knowledge City Auditorium", desc: "Intensive training programme for educational leaders, principals and academic teams.", registered: [], img: "/images/samagra.jpeg" },
  { id: "EVT-2", type: "Sports Event", title: "Hills Olimbia – Annual Track Meet", date: "2026-12-22", venue: "Campus Sports Turf", desc: "Inter-department athletics, football, and relay championship.", registered: [], img: "/images/hills olimpia.jpeg" },
  { id: "EVT-3", type: "Circular", title: "Semester Internal Assessment Schedule", date: "2026-12-10", venue: "Academic Office", desc: "Internal evaluation timetable published for all BCA batches.", registered: [], img: "/images/tinktang.jpeg" }
];

const TODAY = new Date().toISOString().split("T")[0];

const UPDATES_CSS = `
  .updates-root {
    --cream: #F6F8F4;
    --sage-soft: #DFE9DB;
    --sage: #91AA86;
    --forest: #344535;
    --forest-deep: #1b261d;
    --white: #ffffff;
    --border: rgba(52, 69, 53, 0.14);
    --ease: cubic-bezier(0.22, 1, 0.36, 1);
    font-family: 'Plus Jakarta Sans', 'Poppins', sans-serif;
    background: var(--cream);
    color: var(--forest);
    min-height: 100vh;
    overflow-x: clip;
  }
  .updates-hero {
    background: linear-gradient(150deg, #1b261d 0%, #2b3d2e 60%, #344535 100%);
    color: var(--cream);
    padding: 28px 24px 56px;
    position: relative;
    overflow: hidden;
  }
  .updates-hero::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 82% 20%, rgba(145, 170, 134, 0.25) 0%, transparent 45%);
    pointer-events: none;
  }
  .updates-hero .wrap { position: relative; z-index: 1; max-width: 1180px; margin: 0 auto; }
  .top-bar { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 34px; }
  .brand-row { display: flex; align-items: center; gap: 12px; color: inherit; text-decoration: none; }
  .brand-row img { width: 48px; height: 48px; object-fit: contain; }
  .brand-row span { font-family: 'Cinzel', serif; font-size: 20px; font-weight: 800; letter-spacing: 2px; }
  .nav-actions { display: flex; gap: 10px; flex-wrap: wrap; }
  .pill-btn {
    display: inline-flex; align-items: center; gap: 8px; padding: 9px 18px; border-radius: 999px;
    border: 1px solid rgba(223, 233, 219, 0.28); background: rgba(255, 255, 255, 0.08);
    color: var(--cream); font-size: 13px; font-weight: 600; transition: all 0.28s var(--ease); text-decoration: none;
  }
  .pill-btn:hover { background: var(--sage); border-color: var(--sage); color: var(--forest-deep); transform: translateY(-2px); }
  .hero-copy .eyebrow {
    display: inline-block; padding: 5px 12px; border-radius: 999px; background: rgba(145, 170, 134, 0.22);
    color: var(--sage-soft); font-size: 11.5px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 12px;
  }
  .hero-copy h1 { font-family: 'Cinzel', serif; font-size: clamp(30px, 4.5vw, 48px); font-weight: 800; letter-spacing: 1.5px; margin-bottom: 10px; }
  .hero-copy p { max-width: 640px; color: rgba(223, 233, 219, 0.85); font-size: 15px; line-height: 1.65; }
  .updates-main { max-width: 1180px; margin: -24px auto 0; padding: 0 24px 64px; position: relative; z-index: 2; }
  .toolbar-card {
    background: var(--white); border: 1px solid var(--border); border-radius: 18px; padding: 16px 20px;
    box-shadow: 0 12px 30px rgba(27, 38, 29, 0.08); display: flex; align-items: center;
    justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 26px;
  }
  .filter-pills { display: flex; gap: 8px; flex-wrap: wrap; }
  .f-pill {
    border: 1px solid var(--border); background: var(--cream); color: var(--forest); padding: 8px 15px;
    border-radius: 999px; font-size: 12.5px; font-weight: 700; cursor: pointer; transition: all 0.25s ease;
  }
  .f-pill.is-active, .f-pill:hover { background: var(--forest); color: var(--white); border-color: var(--forest); }
  .search-wrap { position: relative; display: flex; align-items: center; }
  .search-wrap i { position: absolute; left: 12px; color: var(--sage); font-size: 13px; }
  .search-wrap input { padding: 9px 14px 9px 34px; border-radius: 10px; border: 1px solid var(--border); background: var(--cream); font-size: 13px; min-width: 230px; }
  .updates-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 22px; }
  .u-card {
    background: var(--white); border: 1px solid var(--border); border-radius: 20px; overflow: hidden;
    box-shadow: 0 8px 22px rgba(27, 38, 29, 0.06); display: flex; flex-direction: column;
    transition: transform 0.35s var(--ease), box-shadow 0.35s ease, border-color 0.3s ease;
    animation: cardUp 0.5s var(--ease) both;
  }
  .u-card:hover { transform: translateY(-6px); box-shadow: 0 20px 42px rgba(27, 38, 29, 0.14); border-color: var(--sage); }
  .u-media { position: relative; height: 200px; overflow: hidden; background: var(--sage-soft); }
  .u-media img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.6s var(--ease); }
  .u-card:hover .u-media img { transform: scale(1.08); }
  .u-type { position: absolute; top: 14px; left: 14px; padding: 5px 12px; border-radius: 999px; background: rgba(27, 38, 29, 0.86); color: var(--cream); font-size: 11px; font-weight: 700; backdrop-filter: blur(6px); }
  .u-upcoming { position: absolute; top: 14px; right: 14px; padding: 5px 10px; border-radius: 999px; background: var(--sage); color: var(--forest-deep); font-size: 10.5px; font-weight: 800; text-transform: uppercase; }
  .u-body { padding: 20px 22px 22px; display: flex; flex-direction: column; gap: 10px; flex: 1; }
  .u-date { font-size: 12px; font-weight: 700; color: var(--sage); }
  .u-body h2 { font-size: 18px; color: var(--forest-deep); }
  .u-body p { font-size: 13.5px; color: #5b6d5c; line-height: 1.6; flex: 1; }
  .u-meta { display: flex; justify-content: space-between; font-size: 12px; color: #5b6d5c; padding-top: 10px; border-top: 1px solid var(--border); }
  @keyframes cardUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
  @media (max-width: 600px) {
    .updates-hero { padding: 20px 16px 46px; }
    .updates-main { padding: 0 14px 48px; }
    .search-wrap, .search-wrap input { width: 100%; min-width: 0; }
    .updates-grid { grid-template-columns: 1fr; }
  }
`;

export default function UpdatesPage() {
  const [events, setEvents] = useState(FALLBACK_UPDATES);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let mounted = true;
    api
      .getUpdates()
      .then((res) => {
        if (mounted && Array.isArray(res?.data) && res.data.length) {
          setEvents(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = events.filter((ev) => {
    if (activeType !== "all" && ev.type !== activeType) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (ev.title || "").toLowerCase().includes(q) || (ev.venue || "").toLowerCase().includes(q) || (ev.desc || "").toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="updates-root">
      <style>{UPDATES_CSS}</style>
      <header className="updates-hero">
        <div className="wrap">
          <div className="top-bar">
            <Link to="/" className="brand-row">
              <img src="/images/logo.png" alt="Hillsinai logo" />
              <span>HILLSINAI</span>
            </Link>
            <div className="nav-actions">
              <Link to="/" className="pill-btn"><i className="fa-solid fa-house" /> Home</Link>
              <Link to="/courses" className="pill-btn"><i className="fa-solid fa-graduation-cap" /> Courses</Link>
              <Link to="/portal" className="pill-btn"><i className="fa-solid fa-right-to-bracket" /> Portal Login</Link>
            </div>
          </div>
          <div className="hero-copy">
            <span className="eyebrow">OFFICIAL CAMPUS UPDATES &amp; EVENTS</span>
            <h1>Hillsinai News, Circulars &amp; Upcoming Events</h1>
            <p>Live announcements, academic circulars, sports meets, and tech showcases published directly by Hillsinai administration and media desk.</p>
          </div>
        </div>
      </header>

      <main className="updates-main">
        <div className="toolbar-card">
          <div className="filter-pills">
            {["all", "College Event", "Sports Event", "Circular"].map((t) => (
              <button key={t} type="button" className={`f-pill ${activeType === t ? "is-active" : ""}`} onClick={() => setActiveType(t)}>
                {t === "all" ? "All Updates" : t}
              </button>
            ))}
          </div>
          <div className="search-wrap">
            <i className="fa-solid fa-magnifying-glass" />
            <input type="text" placeholder="Search updates or venue..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {loading ? <p>Loading campus updates...</p> : (
          <div className="updates-grid">
            {filtered.map((ev) => {
              const isUpcoming = (ev.date || "") >= TODAY;
              return (
                <article key={ev._id || ev.id} className="u-card">
                  <div className="u-media">
                    {ev.video ? (
                      <video
                        controls
                        playsInline
                        preload="metadata"
                        poster={resolveMediaUrl(ev.img || "/images/w1.jpeg")}
                        src={resolveMediaUrl(ev.video)}
                        style={{ width: "100%", height: "100%", objectFit: "cover", background: "#000" }}
                      />
                    ) : (
                      <img src={resolveMediaUrl(ev.img || "/images/w1.jpeg")} alt={ev.title} />
                    )}
                    <span className="u-type">{ev.type}</span>
                    {isUpcoming && <span className="u-upcoming">Upcoming</span>}
                  </div>
                  <div className="u-body">
                    <span className="u-date">{ev.date}</span>
                    <h2>{ev.title}</h2>
                    <p>{ev.desc}</p>
                    <div className="u-meta">
                      <span><i className="fa-solid fa-location-dot" /> {ev.venue}</span>
                      <span><i className="fa-solid fa-users" /> {(ev.registeredStudentIds || ev.registered || []).length} Registered</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
