import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, resolveMediaUrl } from "../services/api";
import "../styles/home.css";

const DEPT_DETAILS = {
  cma: {
    tag: "Commerce & Finance",
    stat: "500+ Students Enrolled",
    title: "CA CMA",
    img: "/images/cma1.jpeg",
    desc: "Comprehensive Chartered Accountancy and Cost & Management Accountancy coaching with expert mentorship and exam-focused training.",
    subjects: [
      "Financial Accounting & Reporting",
      "Corporate & Business Laws",
      "Cost & Management Accounting",
      "Direct & Indirect Taxation",
      "Auditing & Assurance",
      "Financial Management & Strategy"
    ],
    highlights: [
      "Structured Foundation, Intermediate & Final level coaching",
      "Regular mock exams with CA/CMA ranker mentorship",
      "Dedicated doubt-clearing and case-study practice"
    ]
  },
  bca: {
    tag: "UG Programme",
    stat: "300+ Students Enrolled",
    title: "Work Integrated BCA",
    img: "/images/bca.jpeg",
    desc: "Earn while you learn with industry partnerships, live projects, and placement support in computer applications.",
    subjects: [
      "C, Python & Java Programming",
      "Data Structures & Algorithms",
      "Database Management (SQL)",
      "Full-Stack Web Development",
      "Cloud Computing & Networking",
      "Industry Internship & Live Projects"
    ],
    highlights: [
      "Industry-integrated curriculum with stipend opportunities",
      "Hands-on software development & live client projects",
      "Dedicated career & placement assistance"
    ]
  },
  ias: {
    tag: "Civil Services",
    stat: "150+ Students Enrolled",
    title: "IAS Coaching",
    img: "/images/ias.jpeg",
    desc: "Comprehensive UPSC preparation with structured study plans, mock interviews, and current affairs mastery.",
    subjects: [
      "Indian Polity & Governance",
      "History, Art & Culture",
      "Geography & Environment",
      "Indian Economy",
      "Ethics, Integrity & Aptitude",
      "CSAT & Current Affairs"
    ],
    highlights: [
      "Prelims, Mains & Personality Test preparation",
      "Daily newspaper analysis & current affairs briefs",
      "One-on-one mentorship & simulated mock interviews"
    ]
  },
  neet: {
    tag: "Medical Entrance",
    stat: "250+ Students Enrolled",
    title: "NEET Coaching",
    img: "/images/neet.jpeg",
    desc: "Intensive medical entrance preparation with NCERT mastery, daily mock tests, and personalized doubt-clearing sessions.",
    subjects: [
      "Physics (Mechanics & Optics)",
      "Physical Chemistry",
      "Organic & Inorganic Chemistry",
      "Botany (Genetics & Ecology)",
      "Zoology (Human Physiology)",
      "NCERT & Daily Mock Tests"
    ],
    highlights: [
      "Line-by-line NCERT Physics, Chemistry & Biology mastery",
      "Weekly OMR-based full-syllabus mock examinations",
      "Individual performance tracking & rank booster modules"
    ]
  },
  higher: {
    tag: "Plus One & Plus Two",
    stat: "Science • Commerce • Humanities",
    title: "Higher Secondary",
    img: "/images/higher.jpeg",
    desc: "Science, Commerce, and Humanities streams with integrated board + entrance exam coaching. No separate tuition needed.",
    subjects: [
      "Science: Physics, Chemistry, Maths & Biology",
      "Commerce: Accountancy & Business Studies",
      "Commerce: Economics & Computer Applications",
      "Humanities: History, Political Science & Sociology",
      "Humanities: Psychology & Economics",
      "Languages: English & Second Language"
    ],
    highlights: [
      "Choice of Science, Commerce, and Humanities streams (+1 & +2)",
      "Built-in NEET / JEE / CA / CUET entrance foundation",
      "All-in-one campus schedule with zero external tuition"
    ]
  }
};

const FALLBACK_STORIES = [
  {
    id: "samagra",
    topic: "leadership",
    category: "TRAINING PROGRAMME",
    title: "Sama Graa – The Art of Admission & Retention",
    date: "05 December 2026",
    badge: "05 Dec 2026",
    image: "/images/samagra.jpeg",
    shortDesc: "An intensive training programme for educational leaders, principals and academic teams.",
    fullDesc: "An intensive training programme for educational leaders, principals and academic teams focused on thoughtful student onboarding, mentoring systems, and long-term academic engagement."
  },
  {
    id: "chirag",
    topic: "campus",
    category: "CAMPUS EVENT",
    title: "Chirag 2026 – Inception Ceremony",
    date: "10 August 2026",
    badge: "10 Aug 2026",
    image: "/images/chirag.jpeg",
    shortDesc: "Welcoming a new batch with an inspiring inception ceremony and special guests.",
    fullDesc: "Welcoming a new batch with an inspiring inception ceremony, keynote reflections, and special guests marking the start of a transformative campus journey."
  },
  {
    id: "model",
    topic: "leadership",
    category: "STUDENT ACTIVITIES",
    title: "Model Parliament – Budget Session",
    date: "14 February 2026",
    badge: "14 Feb 2026",
    image: "/images/model.jpeg",
    shortDesc: "Students take part in a parliamentary-style session, exploring leadership and public policy.",
    fullDesc: "Students take part in a parliamentary-style session, exploring leadership, structured debate, public policy discussion, and collaborative decision-making."
  },
  {
    id: "olimpia",
    topic: "sports",
    category: "SPORTS",
    title: "Hills Olimpia – Annual Sports Meet",
    date: "2026",
    badge: "Sports",
    image: "/images/hills olimpia.jpeg",
    shortDesc: "Track, field and team championships uniting students across all Hillsinai programmes.",
    fullDesc: "Track, field and team championships uniting students across all Hillsinai programmes in a spirited celebration of athletics and teamwork."
  }
];

function mapUpdateToStory(ev) {
  const topic = ev.type === "Sports Event" ? "sports" : ev.type === "Circular" ? "leadership" : "campus";
  return {
    id: ev._id || ev.id,
    topic,
    category: (ev.type || "CAMPUS EVENT").toUpperCase(),
    title: ev.title,
    date: ev.date,
    badge: ev.date,
    image: resolveMediaUrl(ev.img) || "/images/campus1.jpeg",
    shortDesc: ev.desc,
    fullDesc: `${ev.desc}${ev.venue ? ` Venue: ${ev.venue}.` : ""}`
  };
}

export default function HomePage() {
  const [heroStarted, setHeroStarted] = useState(false);
  const [heroReady, setHeroReady] = useState(false);
  const [activeDept, setActiveDept] = useState(null);
  const [newsFilter, setNewsFilter] = useState("all");
  const [stories, setStories] = useState(FALLBACK_STORIES);
  const [activeStory, setActiveStory] = useState(null);
  const [contactForm, setContactForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [formStatus, setFormStatus] = useState({ text: "", type: "" });
  const [sending, setSending] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);

  useEffect(() => {
    const reveals = document.querySelectorAll(".reveal, .reveal-on-scroll, .float-slot");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    reveals.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [stories, newsFilter]);

  useEffect(() => {
    const onScroll = () => {
      const top = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(docHeight > 0 ? Math.min(100, (top / docHeight) * 100) : 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    let tStart;
    let tDone;
    const startHeroAnimation = () => {
      clearTimeout(tStart);
      clearTimeout(tDone);
      tStart = setTimeout(() => setHeroStarted(true), 80);
      tDone = setTimeout(() => setHeroReady(true), 1680);
    };

    if (typeof window !== "undefined" && window.__hillsinaiPreloaderActive) {
      window.addEventListener("hillsinai:preloader-done", startHeroAnimation, { once: true });
      tStart = setTimeout(startHeroAnimation, 6000);
    } else {
      startHeroAnimation();
    }

    const slots = document.querySelectorAll(".float-slot");
    slots.forEach((slot) => {
      slot.addEventListener("animationend", (e) => {
        if (e.animationName === "slotEntrance") {
          slot.classList.add("has-entered");
        }
      });
    });

    // Subtle 3D tilt on desktop hover for department cards
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cardCleanups = [];
    if (!prefersReducedMotion) {
      document.querySelectorAll(".dept-card").forEach((card) => {
        const onMove = (e) => {
          const rect = card.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width - 0.5;
          const y = (e.clientY - rect.top) / rect.height - 0.5;
          card.style.transform = `translateY(-14px) perspective(950px) rotateX(${(-y * 5.5).toFixed(2)}deg) rotateY(${(x * 5.5).toFixed(2)}deg)`;
        };
        const onLeave = () => {
          card.style.transform = "";
        };
        card.addEventListener("mousemove", onMove);
        card.addEventListener("mouseleave", onLeave);
        cardCleanups.push(() => {
          card.removeEventListener("mousemove", onMove);
          card.removeEventListener("mouseleave", onLeave);
        });
      });
    }

    // Count-up animation triggered when numbers enter viewport
    const countObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          if (el.dataset.counted) return;
          el.dataset.counted = "true";
          const target = Number(el.dataset.target || 0);
          const plus = el.dataset.plus === "true" ? "+" : "";
          const suffix = el.dataset.suffix || "";
          const duration = 1200;
          const start = performance.now();
          const tick = (now) => {
            const p = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            const val = Math.floor(eased * target);
            el.textContent = `${val}${plus}${suffix}`;
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = `${target}${plus}${suffix}`;
          };
          requestAnimationFrame(tick);
          countObserver.unobserve(el);
        });
      },
      { threshold: 0.2 }
    );
    document.querySelectorAll(".count-up").forEach((el) => countObserver.observe(el));

    api
      .getUpdates()
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length) {
          setStories(res.data.map(mapUpdateToStory));
        }
      })
      .catch(() => {
        // Graceful fallback to static campus stories
      });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hillsinai:preloader-done", startHeroAnimation);
      clearTimeout(tStart);
      clearTimeout(tDone);
      countObserver.disconnect();
      cardCleanups.forEach((fn) => fn());
    };
  }, []);

  const filteredStories = stories.filter((s) => newsFilter === "all" || s.topic === newsFilter);

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    const { name, email, subject, message } = contactForm;
    if (!name.trim() || !email.trim() || !subject || !message.trim()) {
      setFormStatus({ text: "Please fill in all fields before sending.", type: "error" });
      return;
    }
    setSending(true);
    try {
      await api.submitContact({ name, email, subject, message });
      setFormStatus({ text: "✓ Inquiry saved & redirecting to WhatsApp (+91 7025494000)...", type: "success" });
    } catch {
      setFormStatus({ text: "✓ Redirecting to WhatsApp (+91 7025494000) with your inquiry details.", type: "success" });
    } finally {
      setSending(false);
    }

    const whatsappText =
      `*New Campus Inquiry — Hillsinai Finishing School*\n` +
      `*Name:* ${name}\n` +
      `*Email:* ${email}\n` +
      `*Topic:* ${subject}\n` +
      `*Message:* ${message}`;
    window.open(`https://wa.me/917025494000?text=${encodeURIComponent(whatsappText)}`, "_blank", "noopener,noreferrer");
    setContactForm({ name: "", email: "", subject: "", message: "" });
  };

  return (
    <div className="hillsinai-home">
      <div className="hero-slideshow" aria-hidden="true">
        <div className="hero-slide slide-1" />
        <div className="hero-slide slide-2" />
        <div className="hero-slide slide-3" />
        <div className="hero-overlay" />
      </div>

      <nav>
        <div className="img">
          <img src="/images/logo.png" alt="Hillsinai Logo" />
          <img src="/images/dbi.png" alt="DBI Logo" />
        </div>
        <ul>
          <li><a href="#hero">Home</a></li>
          <li><Link to="/about">About</Link></li>
          <li><Link to="/courses">Courses</Link></li>
          <li><Link to="/gallery">Gallery</Link></li>
          <li><Link to="/updates">Updates</Link></li>
        </ul>
        <Link className="login" to="/portal">LOGIN</Link>
      </nav>

      <section id="hero">
        <h1 className={heroReady ? "writing-done" : ""}>
          {heroStarted && (
            <svg className="hero-write-svg" viewBox="-12 -12 840 154" aria-label="HILLSINAI">
              <text x="0" y="110" className="hero-write-text">
                {"HILLSINAI".split("").map((ch, idx) => {
                  const strokeDelay = (idx * 0.14).toFixed(2);
                  const fillDelay = (idx * 0.14 + 0.55).toFixed(2);
                  return (
                    <tspan
                      key={`${ch}-${idx}`}
                      className="write-char"
                      style={{ animationDelay: `${strokeDelay}s, ${fillDelay}s` }}
                    >
                      {ch}
                    </tspan>
                  );
                })}
              </text>
            </svg>
          )}
        </h1>
        <h3 className={heroReady ? "is-visible" : ""}>
          Center <span>Of</span> Excellence
        </h3>
      </section>

      <div className="page-content">
        <section className="overview" id="school-overview">
          <div className="wrap">
            <div className="section-top">
              <div className="intro">
                <span className="label">HILLSINAI FINISHING SCHOOL · MARKAZ KNOWLEDGE CITY</span>
                <h1 className="title">Campus Overview</h1>
                <p className="intro-text">See school numbers, classes, and learning details.</p>
              </div>
              <div className="year">
                <span className="dot" />
                <span>School Year 2026–27</span>
              </div>
            </div>

            <div className="campus-card">
              <div className="campus-photo">
                <img src="/images/markaz-knowledge-city.webp" alt="Aerial view of Markaz Knowledge City" />
                <span className="photo-label">Markaz Knowledge City</span>
              </div>
              <div className="campus-info">
                <div className="school-name-row">
                  <img className="school-logo" src="/images/logo3.jpeg" alt="Hillsinai Emblem" />
                  <div>
                    <h2 className="school-name">Hillsinai Finishing School</h2>
                    <span className="school-place">Markaz Knowledge City</span>
                  </div>
                </div>
                <p className="campus-text">
                  We help students learn, build useful skills, and prepare for work. Read about our school and the tools we use.
                </p>
                <div className="campus-tags">
                  <span>Plus One &amp; Plus Two</span>
                  <span>IAS Academy</span>
                  <span>Girls-Only NEET Repeaters</span>
                  <span>Work-Integrated BCA</span>
                </div>
              </div>
            </div>

            <div className="campus-gallery" aria-label="Photos from Hillsinai">
              <figure className="gallery-card">
                <img src="/images/w2.jpeg" alt="Students learning in a computer classroom" loading="lazy" />
                <figcaption>Learning with technology</figcaption>
              </figure>
              <figure className="gallery-card">
                <img src="/images/w1.jpeg" alt="A speaker at a Hillsinai campus event" loading="lazy" />
                <figcaption>Campus events</figcaption>
              </figure>
              <figure className="gallery-card">
                <img src="/images/w3.jpg" alt="Students learning together at DBI Skill Park" loading="lazy" />
                <figcaption>Work-integrated learning</figcaption>
              </figure>
            </div>

            <div className="number-grid">
              <div className="number-card">
                <div className="number-top">
                  <div className="number-icon soft-green"><i className="fa-solid fa-graduation-cap" /></div>
                  <span className="small-tag soft-green">Study Paths</span>
                </div>
                <span className="number-label">ACADEMIC STREAMS</span>
                <h3 className="number count-up" data-target="4">0</h3>
                <p className="number-info">Study options across Hillsinai</p>
                <span className="number-note">↗ Learn at Markaz Knowledge City</span>
              </div>
              <div className="number-card">
                <div className="number-top">
                  <div className="number-icon green"><i className="fa-solid fa-calendar-days" /></div>
                  <span className="small-tag soft-green">Each Year</span>
                </div>
                <span className="number-label">SIGNATURE EVENTS</span>
                <h3 className="number count-up" data-target="8" data-plus="true">0</h3>
                <p className="number-info">Talks, clubs, sports, and student events</p>
                <span className="number-note">↗ Learn beyond class</span>
              </div>
              <div className="number-card">
                <div className="number-top">
                  <div className="number-icon dark-green"><i className="fa-solid fa-building" /></div>
                  <span className="small-tag soft-green">Markaz</span>
                </div>
                <span className="number-label">CAMPUS SIZE · ACRES</span>
                <h3 className="number count-up" data-target="100" data-plus="true">0</h3>
                <p className="number-info">A residential campus in Kozhikode</p>
                <span className="number-note">↗ A place to live and learn</span>
              </div>
              <div className="number-card">
                <div className="number-top">
                  <div className="number-icon light-green"><i className="fa-solid fa-house" /></div>
                  <span className="small-tag soft-green">Stay &amp; Learn</span>
                </div>
                <span className="number-label">RESIDENTIAL CAMPUS</span>
                <h3 className="number count-up" data-target="100" data-suffix="%">0</h3>
                <p className="number-info">Hostels for girls and boys</p>
                <span className="number-note">↗ A place to live and learn</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <header className="dept-header">
        <span className="dept-eyebrow">Academic Excellence</span>
        <h1 className="big">Our <span className="dept-word">Department</span></h1>
        <div className="title-underline" />
        <p className="dept-subtitle">
          Empowering students across commerce, technology, civil services, medical entrance, and higher secondary education.
        </p>
      </header>

      <section id="ultra" aria-label="Campus Departments">
        {[
          { key: "cma", cls: "box1", slot: "slot-odd", delay: "0.05s", floatDelay: "0s", icon: "fa-graduation-cap", tag: "Commerce & Finance", stat: "500+", title: "CA CMA", img: "/images/cma1.jpeg", desc: "Comprehensive Chartered Accountancy and Cost & Management Accountancy coaching with expert mentorship and exam-focused training." },
          { key: "bca", cls: "box2", slot: "slot-even", delay: "0.14s", floatDelay: "-1.4s", icon: "fa-laptop-code", tag: "UG Programme", stat: "300+", title: "Work Integrated BCA", img: "/images/bca.jpeg", desc: "Earn while you learn with industry partnerships, live projects, and placement support in computer applications." },
          { key: "ias", cls: "box1", slot: "slot-odd", delay: "0.23s", floatDelay: "-2.8s", icon: "fa-landmark", tag: "Civil Services", stat: "150+", title: "IAS Coaching", img: "/images/ias.jpeg", desc: "Comprehensive UPSC preparation with structured study plans, mock interviews, and current affairs mastery." },
          { key: "neet", cls: "box2", slot: "slot-even", delay: "0.32s", floatDelay: "-0.9s", icon: "fa-stethoscope", tag: "Medical Entrance", stat: "250+", title: "NEET Coaching", img: "/images/neet.jpeg", desc: "Intensive medical entrance preparation with NCERT mastery, daily mock tests, and personalized doubt-clearing sessions." },
          { key: "higher", cls: "box1", slot: "slot-odd", delay: "0.41s", floatDelay: "-2.1s", icon: "fa-book-open-reader", tag: "Plus One & Plus Two", stat: "+1 & +2", title: "Higher Secondary", img: "/images/higher.jpeg", desc: "Science, Commerce, and Humanities streams with integrated board + entrance exam coaching." }
        ].map((d) => (
          <div key={d.key} className={`float-slot ${d.slot}`} style={{ "--delay": d.delay, "--float-delay": d.floatDelay }}>
            <article className={`dept-card ${d.cls}`}>
              <div className="card-shine" />
              <div className="card-media">
                <img src={d.img} alt={d.title} />
                <div className="floating-stat">
                  <span className="counter">{d.stat}</span>
                  <small>{d.key === "higher" ? "Streams" : "Students"}</small>
                </div>
                <div className="floating-icon">
                  <i className={`fa-solid ${d.icon}`} />
                </div>
              </div>
              <div className="card-content">
                <span className="prog-tag">{d.tag}</span>
                <h3>{d.title}</h3>
                <p className="desc">{d.desc}</p>
                <div className="card-footer">
                  <span className="subject-hint"><i className="fa-solid fa-layer-group" /> 6 Subjects</span>
                  <button className="explore-btn" type="button" onClick={() => setActiveDept(DEPT_DETAILS[d.key])}>
                    <span>Explore</span>
                    <i className="fa-solid fa-arrow-right" />
                  </button>
                </div>
              </div>
            </article>
            <div className="float-shadow" aria-hidden="true" />
          </div>
        ))}
      </section>

      <div className="scroll-progress" aria-hidden="true">
        <div className="scroll-progress-bar" id="scrollProgressBar" style={{ width: `${scrollPct}%` }} />
      </div>

      <div className="ambient-bg" aria-hidden="true">
        <span className="ambient-orb orb-1" />
        <span className="ambient-orb orb-2" />
        <span className="ambient-orb orb-3" />
      </div>

      <main className="news-section" id="news">
        <div className="container">
          <div className="section-heading hero-entrance">
            <div className="eyebrow-badge">
              <span className="eyebrow-line" aria-hidden="true" />
              <p className="small-heading">LIFE AT HILLSINAI</p>
              <span className="eyebrow-line" aria-hidden="true" />
            </div>
            <h1>Latest News <span className="amp">&amp;</span> Events</h1>
            <p className="intro">Discover the latest stories, campus activities and memorable moments from Hillsinai.</p>
            <div className="hero-meta-strip" aria-label="Campus highlights summary">
              <div className="meta-chip"><strong>06</strong><span>Featured Stories</span></div>
              <span className="meta-divider" aria-hidden="true" />
              <div className="meta-chip"><strong>2026</strong><span>Campus Season</span></div>
              <span className="meta-divider" aria-hidden="true" />
              <div className="meta-chip"><strong>Markaz Knowledge City</strong><span>Campus Life</span></div>
            </div>
          </div>

          <article
            id="featured"
            className="featured-news reveal-on-scroll"
            onClick={() =>
              setActiveStory({
                title: "A Glimpse of Hillsinai",
                category: "CAMPUS LIFE",
                date: "Where Learning Meets Life",
                image: "/images/campus1.jpeg",
                desc: "Life Beyond Classrooms: Discover Hillsinai Campus — a vibrant residential and academic community where mentorship, curiosity, leadership, and shared traditions shape everyday student life."
              })
            }
          >
            <div className="featured-image">
              <img src="/images/campus1.jpeg" alt="Hillsinai Campus" />
              <span className="image-tag">Featured Story</span>
            </div>
            <div className="featured-text">
              <p className="category">CAMPUS LIFE</p>
              <h2>A Glimpse of Hillsinai</h2>
              <p>Life Beyond Classrooms: Discover Hillsinai Campus.</p>
              <div className="featured-footer">
                <p className="event-date">Where Learning Meets Life</p>
                <span className="read-cue">Explore Story &rarr;</span>
              </div>
            </div>
          </article>

          <div id="highlights" className="content-heading reveal-on-scroll">
            <div>
              <p className="small-heading">FROM OUR CAMPUS</p>
              <h2>Latest Highlights</h2>
            </div>
            <p className="heading-note">Stories, events and experiences</p>
          </div>

          <div className="filter-bar reveal-on-scroll" role="tablist">
            {[
              { key: "all", label: "All Stories" },
              { key: "campus", label: "Campus & Culture" },
              { key: "leadership", label: "Training & Leadership" },
              { key: "sports", label: "Sports" }
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                className={`filter-pill ${newsFilter === pill.key ? "is-active" : ""}`}
                onClick={() => setNewsFilter(pill.key)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="news-grid" id="newsGrid">
            {filteredStories.map((story) => (
              <article
                key={story.id}
                className="news-card reveal-on-scroll"
                onClick={() =>
                  setActiveStory({
                    title: story.title,
                    category: story.category,
                    date: story.date,
                    image: story.image,
                    desc: story.fullDesc
                  })
                }
              >
                <div className="card-media">
                  <img src={story.image} alt={story.title} />
                  <span className="media-badge">{story.badge}</span>
                </div>
                <div className="card-content">
                  <p className="category">{story.category}</p>
                  <h3>{story.title}</h3>
                  <p>{story.shortDesc}</p>
                  <div className="card-footer">
                    <p className="event-date">{story.date}</p>
                    <span className="card-arrow" aria-hidden="true">&rarr;</span>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div id="upcoming" className="upcoming-section reveal-on-scroll">
            <div className="upcoming-copy">
              <p className="small-heading">SAVE THE DATE</p>
              <h2>Upcoming Events</h2>
              <p>More programmes, workshops and campus activities are coming soon. Check back for the latest announcements.</p>
            </div>
            <Link to="/updates" className="event-button">
              <span>View Official Updates</span>
              <span className="btn-arrow" aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </main>

      <section className="contact" id="contact">
        <div className="contact-wrapper">
          <div className="contact-heading reveal">
            <span className="eyebrow"><span className="eyebrow-dot" aria-hidden="true" /> GET IN TOUCH</span>
            <h1>Let's <em>Connect</em><span>.</span></h1>
            <p className="subtitle">Have a question? We'd love to hear from you.</p>
          </div>

          <div className="contact-container">
            <div className="contact-left">
              <figure className="campus-photo-card reveal">
                <div className="campus-photo-frame">
                  <img src="/images/contact.jpg" alt="Hillsinai Campus" />
                  <div className="campus-photo-overlay" />
                </div>
                <figcaption className="campus-badge">
                  <span className="campus-badge-tag">Our Campus</span>
                  <strong>Hillsinai Finishing School</strong>
                  <span>Markaz Knowledge City • Calicut</span>
                </figcaption>
              </figure>

              <div className="contact-info-card reveal">
                <div className="contact-info-header">
                  <h2>Contact Information</h2>
                  <p>Feel free to contact us anytime.</p>
                </div>
                <div className="info-list">
                  <a href="mailto:info@hillsinai.com" className="info-item">
                    <span className="info-icon"><i className="fa-solid fa-envelope" /></span>
                    <div className="info-text"><h4>Email</h4><p>info@hillsinai.com</p></div>
                  </a>
                  <a href="tel:+917025494000" className="info-item">
                    <span className="info-icon"><i className="fa-solid fa-phone" /></span>
                    <div className="info-text"><h4>Phone</h4><p>+91 7025494000</p></div>
                  </a>
                  <div className="info-item">
                    <span className="info-icon"><i className="fa-solid fa-location-dot" /></span>
                    <div className="info-text">
                      <h4>Address</h4>
                      <p>Hillsinai Finishing School, Markaz Knowledge City, Kaithappoyil, Calicut (Kozhikode), Kerala 673580.</p>
                    </div>
                  </div>
                  <a href="https://www.instagram.com/dbi_skillpark" target="_blank" rel="noopener noreferrer" className="info-item">
                    <span className="info-icon"><i className="fa-brands fa-instagram" /></span>
                    <div className="info-text">
                      <h4>Social Media</h4>
                      <p>Instagram - @dbi_skillpark</p>
                    </div>
                  </a>
                </div>
              </div>
            </div>

            <div className="contact-form-card reveal">
              <div className="form-header">
                <span className="form-chip">Quick Inquiry</span>
                <h2>Send Us a Message</h2>
                <p>Have admissions, program, or campus visit questions? Write to us and our team will reply promptly.</p>
              </div>

              <form id="contactForm" className="contact-form" onSubmit={handleContactSubmit} noValidate>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="name">Your Name</label>
                    <div className="input-wrap">
                      <input type="text" id="name" placeholder="Enter your full name" value={contactForm.name} onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))} required />
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="email">Your Email</label>
                    <div className="input-wrap">
                      <input type="email" id="email" placeholder="you@example.com" value={contactForm.email} onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))} required />
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="subject">Topic / Subject</label>
                  <div className="input-wrap">
                    <select id="subject" value={contactForm.subject} onChange={(e) => setContactForm((p) => ({ ...p, subject: e.target.value }))} required>
                      <option value="" disabled>Select an inquiry topic</option>
                      <option value="Admissions Inquiry">Admissions Inquiry</option>
                      <option value="Work Integrated BCA">Work Integrated BCA</option>
                      <option value="CA CMA Programme">CA CMA Programme</option>
                      <option value="IAS Coaching">IAS Coaching</option>
                      <option value="NEET Coaching">NEET Coaching</option>
                      <option value="Higher Secondary (+1 & +2)">Higher Secondary (+1 &amp; +2)</option>
                      <option value="Campus Tour & Visit">Campus Tour &amp; Visit</option>
                      <option value="Fee & Scholarship Details">Fee &amp; Scholarship Details</option>
                      <option value="General Inquiry">General Inquiry</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="message">Your Message</label>
                  <div className="input-wrap input-wrap--textarea">
                    <textarea id="message" rows={5} placeholder="Tell us how we can help you..." value={contactForm.message} onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))} required />
                  </div>
                </div>

                <button type="submit" className="submit-btn" disabled={sending}>
                  <span className="btn-text">{sending ? "Sending..." : "Send Message"}</span>
                </button>
                {formStatus.text && (
                  <div className={`form-status ${formStatus.type === "success" ? "is-success" : "is-error"}`}>
                    {formStatus.text}
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer" aria-label="Site Footer">
        <div className="footer-top-accent" aria-hidden="true" />
        <div className="footer-wrap">
          <div className="footer-grid">
            <div className="footer-brand">
              <div className="footer-logos">
                <img src="/images/logo.png" alt="Hillsinai Finishing School logo" />
                <img src="/images/dbi.png" alt="DBI Skill Park logo" />
              </div>
              <h2 className="footer-title">HILLSINAI</h2>
              <p className="footer-tagline">Center <span>Of</span> Excellence</p>
              <p className="footer-about">
                Empowering students at Markaz Knowledge City with integrated academics,
                professional coaching, and real-world skills for tomorrow&apos;s leaders.
              </p>
              <div className="footer-socials">
                <a href="https://www.instagram.com/dbi_skillpark" target="_blank" rel="noopener noreferrer" aria-label="Instagram @dbi_skillpark">
                  <i className="fa-brands fa-instagram" />
                </a>
                <a href="mailto:info@hillsinai.com" aria-label="Email Hillsinai">
                  <i className="fa-solid fa-envelope" />
                </a>
                <a href="tel:+917025494000" aria-label="Call Hillsinai">
                  <i className="fa-solid fa-phone" />
                </a>
              </div>
            </div>

            <div className="footer-col">
              <h3 className="footer-heading">Quick Links</h3>
              <ul className="footer-links">
                <li><a href="#hero"><i className="fa-solid fa-chevron-right" /> Home</a></li>
                <li><Link to="/about"><i className="fa-solid fa-chevron-right" /> About</Link></li>
                <li><Link to="/courses"><i className="fa-solid fa-chevron-right" /> Courses</Link></li>
                <li><Link to="/gallery"><i className="fa-solid fa-chevron-right" /> Gallery</Link></li>
                <li><Link to="/updates"><i className="fa-solid fa-chevron-right" /> Official Updates</Link></li>
                <li><Link to="/portal"><i className="fa-solid fa-chevron-right" /> Smart Campus Portal</Link></li>
              </ul>
            </div>

            <div className="footer-col">
              <h3 className="footer-heading">Programmes</h3>
              <ul className="footer-links">
                <li><a href="#ultra"><i className="fa-solid fa-graduation-cap" /> CA CMA</a></li>
                <li><a href="#ultra"><i className="fa-solid fa-laptop-code" /> Work Integrated BCA</a></li>
                <li><a href="#ultra"><i className="fa-solid fa-landmark" /> IAS Coaching</a></li>
                <li><a href="#ultra"><i className="fa-solid fa-stethoscope" /> NEET Coaching</a></li>
                <li><a href="#ultra"><i className="fa-solid fa-book-open-reader" /> Higher Secondary (+1 &amp; +2)</a></li>
              </ul>
            </div>

            <div className="footer-col">
              <h3 className="footer-heading">Visit Campus</h3>
              <ul className="footer-contact">
                <li>
                  <i className="fa-solid fa-location-dot" />
                  <span>Hillsinai Finishing School, Markaz Knowledge City, Kaithappoyil, Kozhikode, Kerala 673580</span>
                </li>
                <li>
                  <i className="fa-solid fa-phone" />
                  <a href="tel:+917025494000">+91 7025494000</a>
                </li>
                <li>
                  <i className="fa-solid fa-envelope" />
                  <a href="mailto:info@hillsinai.com">info@hillsinai.com</a>
                </li>
                <li>
                  <i className="fa-brands fa-instagram" />
                  <a href="https://www.instagram.com/dbi_skillpark" target="_blank" rel="noopener noreferrer">@dbi_skillpark</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <p className="footer-copy">&copy; 2026 Hillsinai Finishing School &middot; Markaz Knowledge City. All rights reserved.</p>
            <a href="#hero" className="footer-top-btn" aria-label="Back to top">
              <span>Back to Top</span>
              <i className="fa-solid fa-arrow-up" />
            </a>
          </div>
        </div>
      </footer>

      {activeDept && (
        <div id="deptModal" className="modal-backdrop open" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setActiveDept(null)}>
          <div className="modal-card">
            <button type="button" className="modal-close" onClick={() => setActiveDept(null)} aria-label="Close modal">
              <i className="fa-solid fa-xmark" />
            </button>
            <div className="modal-img-wrap">
              <img id="modalImg" src={activeDept.img} alt={activeDept.title} />
              <span id="modalTag" className="modal-tag">{activeDept.tag}</span>
            </div>
            <div className="modal-body">
              <div className="modal-stat" id="modalStat">{activeDept.stat}</div>
              <h2 id="modalTitle">{activeDept.title}</h2>
              <p id="modalDesc">{activeDept.desc}</p>
              <div className="modal-section">
                <h3 className="modal-section-title"><i className="fa-solid fa-book-open" /><span>Course Subjects</span></h3>
                <div id="modalSubjects" className="modal-subjects">
                  {activeDept.subjects.map((s, idx) => (
                    <span key={s} className="subject-pill" style={{ "--pill-delay": `${(idx * 0.05).toFixed(2)}s` }}>
                      <i className="fa-solid fa-book" />{s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="modal-section">
                <h3 className="modal-section-title"><i className="fa-solid fa-star" /><span>Key Highlights</span></h3>
                <ul id="modalHighlights" className="modal-highlights">
                  {activeDept.highlights.map((h) => (
                    <li key={h}><i className="fa-solid fa-circle-check" /><span>{h}</span></li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeStory && (
        <div className="story-modal is-open" id="storyModal" role="dialog" aria-modal="true">
          <div className="modal-backdrop" onClick={() => setActiveStory(null)} />
          <div className="modal-dialog">
            <button type="button" className="modal-close" onClick={() => setActiveStory(null)} aria-label="Close">&times;</button>
            <div className="modal-media"><img src={activeStory.image} alt={activeStory.title} /></div>
            <div className="modal-body">
              <p className="category">{activeStory.category}</p>
              <h2>{activeStory.title}</h2>
              <p className="modal-desc">{activeStory.desc}</p>
              <p className="event-date">{activeStory.date}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
