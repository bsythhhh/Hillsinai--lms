import { useState } from "react";
import { Link } from "react-router-dom";
import "../styles/course.css";

const COURSES_DATA = [
  {
    id: "higher-secondary",
    category: "school",
    number: "01 / SCHOOL",
    index: "01",
    label: "HILLSINAI FINISHING SCHOOL",
    title: "Plus One & Plus Two",
    image: "/images/higher.jpeg",
    summary: "Choose Science, Commerce, or Humanities, with skill-building alongside your studies.",
    tags: "AI & Robotics add-on · CUET support",
    sideDesc: "Higher secondary study with academic subjects, practical learning, and support for your next step.",
    link: "https://www.hillsinai.com/plus-one-two",
    linkLabel: "See more on Hillsinai",
    heading: "Pick a stream. Build useful skills.",
    intro: "Study Science, Commerce, or Humanities. Includes an AI & Robotics add-on, English fluency, and skill development.",
    topics: ["Science: Physics, Chemistry, Biology, and Mathematics", "Commerce: Business Studies, Accountancy, and Economics", "Humanities: History, Political Science, and Sociology", "CUET and entrance-exam preparation", "Practical-based learning and one-to-one mentoring"],
    note: "Ask admissions about residential availability and entry requirements.",
    faculty: [
      { initials: "SK", name: "Shihab Klayikode", role: "Principal · Higher Secondary" },
      { initials: "AV", name: "Adv. Aboobaker Al Varit", role: "Chief Mentor · Higher Secondary" },
      { initials: "MI", name: "Muhammed Irfan KP", role: "HoD, Commerce" }
    ]
  },
  {
    id: "ias-academy",
    category: "civil-services",
    number: "02 / CIVIL SERVICES",
    index: "02",
    label: "CIVIL SERVICES",
    title: "IAS Academy",
    image: "/images/ias.jpeg",
    summary: "Build a foundation for civil services through degree study, exam preparation, and mentoring.",
    tags: "Integrated BA · UPSC preparation",
    sideDesc: "Prepare for public service through structured study, current affairs, and leadership development.",
    link: "https://www.hillsinai.com/ias-coaching",
    linkLabel: "See more on Hillsinai",
    heading: "Connect your degree with your goal.",
    intro: "Three-year integrated degree programme alongside UPSC Civil Services coaching.",
    topics: ["UPSC Civil Services: Prelims, Mains, and Interview preparation", "SSC, RRB, State PSC, and CUET", "Current affairs, essay writing, and answer writing", "Junior IAS foundation programme for Classes 8 to 12"],
    note: "Contact the academy to confirm eligibility and admission dates.",
    faculty: []
  },
  {
    id: "neet-repeaters",
    category: "medical",
    number: "03 / MEDICAL ENTRANCE",
    index: "03",
    label: "MEDICAL ENTRANCE",
    title: "Girls-Only NEET Repeaters",
    image: "/images/neet.jpeg",
    summary: "Focused NEET preparation with regular practice, feedback, and a supportive study setting.",
    tags: "NEET · Girls-only batch",
    sideDesc: "A focused preparation year for girls aiming to improve their NEET readiness.",
    link: "https://www.hillsinai.com/neet-coaching",
    linkLabel: "See more on Hillsinai",
    heading: "Practice, review, and keep improving.",
    intro: "NEET syllabus coverage, concept-based teaching, and individual guidance in a girls-only environment.",
    topics: ["Regular unit tests and full-length mock exams", "Performance review, revision, and previous-paper practice", "Daily doubt-clearing and feedback", "Study strategy and personal mentoring"],
    note: "Confirm current eligibility directly with Hillsinai before applying.",
    faculty: [{ initials: "AS", name: "Adeeb Shafi", role: "Academic Coordinator · NEET" }]
  },
  {
    id: "work-integrated-bca",
    category: "technology",
    number: "04 / TECHNOLOGY",
    index: "04",
    label: "DBI SKILL PARK · TECHNOLOGY",
    title: "Work-Integrated BCA",
    image: "/images/bca.jpeg",
    summary: "Study computer applications while gaining practical experience through projects.",
    tags: "BCA · Certificates · Live projects",
    sideDesc: "Learn computer applications alongside practical training and workplace projects.",
    link: "https://www.hillsinai.com/bca",
    linkLabel: "See more on Hillsinai",
    heading: "Learn technology by doing the work.",
    intro: "Work-integrated study environment with an in-house IT company, industry mentors, and live client projects.",
    facts: [
      { label: "Duration", value: "3-year BCA", sub: "1-year advanced and 6-month certificate options" },
      { label: "Eligibility", value: "Plus Two / Higher Secondary", sub: "Any stream" }
    ],
    topics: ["Three-year Work-Integrated BCA programme", "AI, Machine Learning, and Data Science", "Full Stack Development, Digital Marketing, and Data Analytics", "On-the-job training, team projects, and career guidance"],
    note: "Check the official programme page for degree and placement-support details.",
    faculty: [
      { initials: "AN", name: "Anuprabha", role: "Head of Academics · BCA" },
      { initials: "ND", name: "Nandana", role: "Senior Faculty" },
      { initials: "NS", name: "Nasih", role: "Senior Faculty" },
      { initials: "SU", name: "Sushina", role: "Faculty" }
    ]
  },
  {
    id: "professional-accounting",
    category: "professional",
    number: "05 / PROFESSIONAL COMMERCE",
    index: "05",
    label: "PROFESSIONAL COMMERCE PATHWAYS",
    title: "CA & CMA",
    image: "/images/cma1.jpeg",
    summary: "Explore professional accounting pathways in audit, taxation, costing, finance, and business strategy.",
    tags: "Chartered Accountancy · Cost & Management Accounting",
    sideDesc: "Compare two professional routes in accounting, audit, taxation, costing, and financial management.",
    link: "https://www.icai.org/",
    linkLabel: "Visit ICAI for CA",
    heading: "Choose the professional route that fits your goals.",
    intro: "Structured pathways regulated by ICAI and ICMAI.",
    topics: ["CA Foundation, Intermediate & Final", "CMA Foundation, Intermediate & Final", "Audit, Direct & Indirect Taxation, Costing & Strategy"],
    note: "Verify current exam dates and eligibility on the official ICAI / ICMAI websites.",
    faculty: []
  }
];

export default function CoursesPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [expandedId, setExpandedId] = useState("");

  const filtered = COURSES_DATA.filter((c) => {
    if (category !== "all" && c.category !== category) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return c.title.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q) || c.tags.toLowerCase().includes(q);
    }
    return true;
  });

  const handleToggle = (id) => {
    setExpandedId((prev) => (prev === id ? "" : id));
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="page course-page has-course-animations">
      <div className="page-content course-content">
        <div className="site-header">
          <header className="site-nav">
            <Link className="site-brand" to="/"><img src="/images/logo.png" alt="Hillsinai Logo" /><span>Hillsinai</span></Link>
            <nav className="site-nav-links" aria-label="Primary navigation">
              <Link to="/" className="nav-login-pill" style={{ background: "#f2f5ef", color: "#1c241b", border: "1px solid #dce3d7" }}>
                ← Home
              </Link>
              <Link to="/about">About</Link>
              <Link to="/courses" aria-current="page">Courses</Link>
              <Link to="/gallery">Gallery</Link>
              <Link to="/updates">Updates</Link>
              <Link to="/portal" className="nav-login-pill">Login</Link>
            </nav>
          </header>
        </div>

        <main>
          <section className="course-hero">
            <div className="course-hero-photo"><img src="https://hillsinai.com/assets/img/bca/bca-06.jpg" alt="Students collaborating" /></div>
            <div className="course-wrap course-hero-inner">
              <div className="course-hero-copy">
                <span className="course-eyebrow">ACADEMIC PROGRAMMES · HILLSINAI</span>
                <h1>Find your next step at Hillsinai.</h1>
                <p>Explore higher secondary, civil services, NEET, work-integrated technology, and professional commerce pathways.</p>
                <a className="course-button" href="#programmes">Explore programmes <span aria-hidden="true">↓</span></a>
              </div>
              <div className="course-hero-breadcrumb"><span>Hillsinai</span><span>•</span><strong>Academic Programmes</strong></div>
            </div>
          </section>

          <div className="course-wrap course-highlights">
            <div><strong>4</strong><span>Hillsinai institutions</span></div>
            <div><strong>1:1</strong><span>mentoring in selected programmes</span></div>
            <div><strong>Markaz</strong><span>Knowledge City · Kozhikode</span></div>
          </div>

          <section className="course-section course-programmes" id="programmes">
            <div className="course-wrap">
              <div className="course-section-heading">
                <span className="course-eyebrow">01 / OUR PROGRAMMES</span>
                <h2>Choose a path that fits your ambition.</h2>
              </div>

              <div className="course-toolbar">
                <label className="course-search-label" htmlFor="course-search">Find a course</label>
                <input id="course-search" className="course-search" type="search" placeholder="Search courses" value={search} onChange={(e) => setSearch(e.target.value)} />
                <label className="course-filter-label" htmlFor="course-category">Category</label>
                <select id="course-category" className="course-filter" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="all">All courses</option>
                  <option value="school">School</option>
                  <option value="civil-services">Civil services</option>
                  <option value="medical">Medical entrance</option>
                  <option value="technology">Technology</option>
                  <option value="professional">Professional commerce</option>
                </select>
                <p className="course-results" aria-live="polite">Showing {filtered.length} of {COURSES_DATA.length} courses</p>
              </div>

              <div className="course-cards">
                {filtered.map((course) => (
                  <article key={course.id} className="course-card is-filtered-in">
                    <div className="course-card-media"><img className="course-card-image" src={course.image} alt={course.title} loading="lazy" /></div>
                    <span className="course-card-number">{course.number}</span>
                    <h3>{course.title}</h3>
                    <p>{course.summary}</p>
                    <span className="course-card-tags">{course.tags}</span>
                    <button type="button" className="course-more" onClick={() => handleToggle(course.id)}>
                      <span>{expandedId === course.id ? "Hide details" : "Explore this path"}</span>
                      <span aria-hidden="true">{expandedId === course.id ? "↓" : "↗"}</span>
                    </button>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="course-section course-details">
            <div className="course-wrap">
              {COURSES_DATA.map((course) => (
                <article key={course.id} className="course-detail" id={course.id}>
                  <div className="course-detail-side">
                    <span className="course-detail-index">{course.index}</span>
                    <span className="course-detail-label">{course.label}</span>
                    <h2>{course.title}</h2>
                    <p>{course.sideDesc}</p>
                    <a className="course-button course-button-dark" href={course.link} target="_blank" rel="noopener noreferrer">{course.linkLabel} ↗</a>
                  </div>
                  <div className="course-detail-main">
                    <h3>{course.heading}</h3>
                    <p>{course.intro}</p>
                    {course.facts && (
                      <div className="course-facts">
                        {course.facts.map((f) => (
                          <div key={f.label} className="course-fact"><span>{f.label}</span><strong>{f.value}</strong><small>{f.sub}</small></div>
                        ))}
                      </div>
                    )}
                    <ul className="course-topic-list">{course.topics.map((t) => <li key={t}>{t}</li>)}</ul>
                    <p className="course-note">{course.note}</p>
                    {course.faculty.length > 0 && (
                      <div className="course-faculty-inline">
                        <h4 className="course-track-title">Faculty</h4>
                        <div className="faculty-grid">
                          {course.faculty.map((f) => (
                            <article key={f.name} className="faculty-card"><span className="faculty-initials">{f.initials}</span><h3>{f.name}</h3><p>{f.role}</p></article>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="course-faq">
            <div className="course-wrap course-faq-grid">
              <div><span className="course-eyebrow">03 / ADMISSIONS FAQ</span><h2>Choosing a course?</h2><p>Ask Hillsinai about the right pathway and current admissions details.</p></div>
              <div className="course-questions">
                <details><summary>Which programmes can I explore?</summary><p>Higher Secondary, IAS Academy, Girls-Only NEET Repeaters, Work-Integrated BCA, CA, and CMA.</p></details>
                <details><summary>How do I know if I am eligible?</summary><p>Requirements differ by programme. Contact admissions to confirm your eligibility.</p></details>
                <details><summary>Where are the programmes based?</summary><p>Hillsinai is at Markaz Knowledge City in Kozhikode, Kerala.</p></details>
              </div>
            </div>
          </section>
        </main>

        <footer className="course-footer">
          <div className="course-wrap course-footer-inner">
            <div><strong>Hillsinai Finishing School</strong><span>Markaz Knowledge City · Kozhikode, Kerala</span></div>
            <div className="course-footer-links"><a href="tel:+917025494000">+91 70254 94000</a><a href="mailto:info@hillsinai.com">info@hillsinai.com</a></div>
          </div>
        </footer>
      </div>
    </div>
  );
}
