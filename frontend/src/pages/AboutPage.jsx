import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "../styles/about.css";

const ABOUT_GALLERY = [
  { src: "https://www.hillsinai.com/assets/img/visionary-talk/vt-01.jpg", alt: "Model Parliament session", caption: "Leadership & Public Speaking", delay: "0ms" },
  { src: "https://www.hillsinai.com/assets/img/plus-one-two/p12-16.jpg", alt: "Chameleon science event", caption: "Innovation & Creativity", delay: "70ms" },
  { src: "https://www.hillsinai.com/assets/img/bca/bca-06.jpg", alt: "Student workshop", caption: "Workshops & Skill Development", delay: "140ms" },
  { src: "https://www.hillsinai.com/assets/img/model-parliament/mp-01.jpg", alt: "Campus talk", caption: "Ideas & Inspiration", delay: "0ms" },
  { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQwgUJExZLxRwpM0KNTxWczM_Ep7vma7dCzoWv8ivHnBzkbKTTw64vynIU&s=10", alt: "Think Tank campus activity", caption: "Teamwork & Collaboration", delay: "70ms" },
  { src: "https://www.hillsinai.com/assets/img/ias/ias-03.jpg", alt: "Swachh Campus activity", caption: "Community & Responsibility", delay: "140ms" },
  { src: "https://media.licdn.com/dms/image/v2/D5622AQG51XvItag_Xw/feedshare-shrink_800/B56Zy9IpRHKcAk-/0/1772699687245?e=2147483647&v=beta&t=bNn7f8UBOuF6avFlGSkVqJ407jbP5dB95HYaKzKsP8c", alt: "Students gathered at an event", caption: "Campus Community", delay: "0ms" },
  { src: "https://www.hillsinai.com/assets/img/home3/Hillsinai_Campus.png", alt: "Students in a classroom", caption: "Everyday Learning", delay: "70ms" }
];

export default function AboutPage() {
  const rootRef = useRef(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(-1);

  useEffect(() => {
    const onScroll = () => {
      const top = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(docHeight > 0 ? Math.min(100, (top / docHeight) * 100) : 0);
      setIsScrolled(top > 18);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const root = rootRef.current;
    const reveals = root ? root.querySelectorAll(".reveal-up, .reveal-left, .reveal-right") : [];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    reveals.forEach((el) => io.observe(el));

    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    if (lightboxIdx < 0) return;
    const onKey = (e) => {
      if (e.key === "Escape") setLightboxIdx(-1);
      if (e.key === "ArrowLeft") setLightboxIdx((i) => (i - 1 + ABOUT_GALLERY.length) % ABOUT_GALLERY.length);
      if (e.key === "ArrowRight") setLightboxIdx((i) => (i + 1) % ABOUT_GALLERY.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx]);

  const activePhoto = lightboxIdx >= 0 ? ABOUT_GALLERY[lightboxIdx] : null;

  return (
    <div ref={rootRef} className="about-page-root">
      <div className="scroll-progress" aria-hidden="true">
        <div className="scroll-progress-bar" style={{ width: `${scrollPct}%` }} />
      </div>

      <header className={`navbar ${isScrolled ? "is-scrolled" : ""}`} id="navbar">
        <Link className="logo" to="/">
          <span className="logo-dot" aria-hidden="true" />
          <span>HILLSINAI</span>
        </Link>
        <nav className="nav-links" aria-label="About sections">
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 14px",
              borderRadius: 999,
              background: "#344535",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: 13
            }}
          >
            <i className="fa-solid fa-arrow-left" /> Home
          </Link>
          <a href="#story">Our Story</a>
          <a href="#programmes">Programmes</a>
          <a href="#why-us">Why Hillsinai</a>
          <a href="#campus">Campus Life</a>
          <Link to="/courses">Courses</Link>
          <Link to="/portal">Portal</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-ambient" aria-hidden="true">
          <span className="ambient-circle circle-a" />
          <span className="ambient-circle circle-b" />
        </div>
        <div className="hero-content hero-stagger">
          <p className="eyebrow">ABOUT HILLSINAI</p>
          <h1>Where ambition meets <span className="hero-accent">real-world excellence.</span></h1>
          <p className="hero-description">
            A multidisciplinary learning ecosystem at Markaz Knowledge City, bringing together academic learning,
            mentorship and career-focused opportunities.
          </p>
          <a className="button" href="#story">
            <span>Discover our story</span>
            <span className="btn-arrow" aria-hidden="true">&rarr;</span>
          </a>
        </div>
        <div className="hero-photo hero-photo-entrance">
          <div className="hero-photo-frame">
            <img src="/images/ab2.jpeg" alt="Hillsinai campus and surroundings" />
            <div className="hero-photo-badge">
              <span className="badge-pulse" aria-hidden="true" />
              <span>Markaz Knowledge City</span>
            </div>
          </div>
        </div>
      </section>

      <section className="facts" aria-label="Campus highlights in numbers">
        <div className="fact reveal-up" style={{ "--delay": "0ms" }}><strong className="counter">6+</strong><span>Academic programmes</span></div>
        <div className="fact reveal-up" style={{ "--delay": "120ms" }}><strong className="counter">1500+</strong><span>Students enrolled</span></div>
        <div className="fact reveal-up" style={{ "--delay": "240ms" }}><strong className="counter">50+</strong><span>Expert faculty</span></div>
      </section>

      <section className="section story" id="story">
        <div className="section-heading reveal-left">
          <p className="eyebrow">01 — OUR STORY</p>
          <h2>Education with a wider purpose.</h2>
        </div>
        <div className="story-content reveal-right" style={{ "--delay": "100ms" }}>
          <p>
            Hillsinai Centre of Excellence is a residential learning ecosystem at Markaz Knowledge City. It brings
            together different academic pathways in one campus, supporting learners through focused programmes,
            guidance and opportunities to develop beyond the classroom.
          </p>
          <p>
            From higher secondary education and competitive examination preparation to technology and work-integrated
            learning, Hillsinai aims to help students build knowledge, confidence and practical skills.
          </p>
        </div>
      </section>

      <section className="section programmes" id="programmes">
        <div className="section-heading reveal-up">
          <p className="eyebrow">02 — OUR PROGRAMMES</p>
          <h2>Different pathways. One learning community.</h2>
          <p className="section-intro">Explore the four programme areas presented on the Hillsinai website.</p>
        </div>
        <div className="programme-grid">
          <article className="programme-card reveal-up" style={{ "--delay": "0ms" }}><span className="card-number">01</span><h3>Plus One &amp; Plus Two</h3><p>Integrated higher secondary learning with board preparation and entrance coaching options including NEET, JEE and CUET.</p></article>
          <article className="programme-card reveal-up" style={{ "--delay": "100ms" }}><span className="card-number">02</span><h3>Hillsinai IAS Academy</h3><p>Civil services and other competitive examination preparation, including UPSC, SSC, RRB, State PSC, CUET and Junior IAS.</p></article>
          <article className="programme-card reveal-up" style={{ "--delay": "180ms" }}><span className="card-number">03</span><h3>NEET Repeaters Batch</h3><p>A girls-only residential programme for medical entrance aspirants, with concept-focused teaching, mock tests and individual mentoring.</p></article>
          <article className="programme-card reveal-up" style={{ "--delay": "260ms" }}><span className="card-number">04</span><h3>DBI Skill Park — Work-Integrated BCA</h3><p>A work-integrated BCA programme with practical exposure, live projects and learning pathways in technology.</p></article>
        </div>
      </section>

      <section className="mission" id="why-us">
        <div className="mission-text reveal-left">
          <p className="eyebrow">03 — OUR MISSION</p>
          <h2>Learning. Building. Serving.</h2>
          <p>“Our mission is to build future-ready leaders by unlocking limitless potential through purposeful education and cutting-edge technology.”</p>
        </div>
        <div className="mission-tags reveal-right" style={{ "--delay": "120ms" }}>
          <span className="float-tag">Inclusive</span>
          <span className="float-tag">Innovative</span>
          <span className="float-tag">Resilient</span>
        </div>
      </section>

      <section className="campus section" id="campus">
        <div className="campus-photo reveal-left">
          <div className="campus-photo-frame">
            <img src="/images/ab1.jpeg" alt="Students learning at Hillsinai" />
            <span className="campus-pin">Kaithapoyil · Kozhikode</span>
          </div>
        </div>
        <div className="campus-text reveal-right" style={{ "--delay": "120ms" }}>
          <p className="eyebrow">05 — OUR LOCATION</p>
          <h2>Learn and grow at Markaz Knowledge City.</h2>
          <p>Hillsinai is located at Markaz Knowledge City, Kaithapoyil, in a learning township designed around learning, working, living and leisure.</p>
          <Link className="text-link" to="/courses"><span>Explore Programmes</span><span className="link-arrow" aria-hidden="true">&rarr;</span></Link>
        </div>
      </section>

      <section className="section gallery-section">
        <div className="section-heading reveal-up">
          <p className="eyebrow">06 — LIFE AT HILLSINAI</p>
          <h2>Learning happens everywhere.</h2>
        </div>
        <div className="gallery" id="campusGallery">
          {ABOUT_GALLERY.map((item, idx) => (
            <figure key={item.caption} className="gallery-card reveal-up" style={{ "--delay": item.delay }} tabIndex={0} role="button" onClick={() => setLightboxIdx(idx)} onKeyDown={(e) => e.key === "Enter" && setLightboxIdx(idx)}>
              <div className="gallery-media"><img src={item.src} alt={item.alt} /></div>
              <figcaption>{item.caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <footer className="footer">
        <Link className="logo" to="/">HILLSINAI</Link>
        <p>Centre of Excellence · Markaz Knowledge City</p>
        <p>Learning · Leadership · Growth</p>
      </footer>

      {activePhoto && (
        <div className="lightbox is-open" role="dialog" aria-modal="true">
          <div className="lightbox-backdrop" onClick={() => setLightboxIdx(-1)} />
          <div className="lightbox-panel">
            <button type="button" className="lightbox-close" onClick={() => setLightboxIdx(-1)} aria-label="Close">&times;</button>
            <button type="button" className="lightbox-nav lightbox-prev" onClick={() => setLightboxIdx((i) => (i - 1 + ABOUT_GALLERY.length) % ABOUT_GALLERY.length)}>&larr;</button>
            <div className="lightbox-frame"><img src={activePhoto.src} alt={activePhoto.alt} /><p>{activePhoto.caption}</p></div>
            <button type="button" className="lightbox-nav lightbox-next" onClick={() => setLightboxIdx((i) => (i + 1) % ABOUT_GALLERY.length)}>&rarr;</button>
          </div>
        </div>
      )}
    </div>
  );
}
