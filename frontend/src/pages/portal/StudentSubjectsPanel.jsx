import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import QuizzesPanel from "./QuizzesPanel";
import LiveClassesPanel from "./LiveClassesPanel";
import AssignmentsPanel from "./AssignmentsPanel";
import MaterialsPanel from "./MaterialsPanel";
import DoubtsPanel from "./DoubtsPanel";
import ExamsPanel from "./ExamsPanel";

const SUBJECT_CATALOG = [
  {
    name: "Discrete Mathematics",
    code: "CAL100",
    type: "Lecture",
    faculty: "Anuprabha"
  },
  {
    name: "Programming & Software Eng. Foundations",
    code: "PSEF",
    type: "Practical",
    faculty: "Nandana / Sone / Rashi"
  },
  {
    name: "Technology, Society & Digital Ethics",
    code: "CAL101",
    type: "Lecture",
    faculty: "Sushina"
  },
  {
    name: "Communication Skills",
    code: "AAP113",
    type: "Practical",
    faculty: "Sarath"
  },
  {
    name: "OJT — Workplace Learning",
    code: "OJT1JSD",
    type: "Practical",
    faculty: "OJT Mentors"
  },
  {
    name: "Professional / Employability Skill Dev.",
    code: "PESD",
    type: "Skill",
    faculty: "Sarath"
  },
  {
    name: "OJT Weekly Assessment",
    code: "OJTW",
    type: "Assessment",
    faculty: "OJT Mentors"
  }
];

const SUB_TABS = [
  { id: "quizzes", label: "Quizzes & Tests", icon: "fa-stopwatch" },
  { id: "live-classes", label: "Live Classes", icon: "fa-video" },
  { id: "assignments", label: "Assignments", icon: "fa-file-pen" },
  { id: "materials", label: "Study Materials", icon: "fa-book-open" },
  { id: "doubts", label: "Ask a Doubt", icon: "fa-circle-question" },
  { id: "exams", label: "Exam Results", icon: "fa-award" }
];

export default function StudentSubjectsPanel({ showToast }) {
  const { user } = useAuth();
  const studentYear = user?.years?.[0] || "1st Year";
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [subTab, setSubTab] = useState("quizzes");

  if (!selectedSubject) {
    return (
      <div className="card-box">
        <div className="card-box-head">
          <div>
            <h3>My BCA Subjects ({studentYear})</h3>
            <p>Select any subject to view its Quizzes, Live Classes, Assignments, Doubts &amp; Exam Results</p>
          </div>
          <span className="badge badge-sage">{studentYear} · Work Integrated BCA</span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
            gap: 14
          }}
        >
          {SUBJECT_CATALOG.map((sub) => (
            <button
              key={sub.code}
              type="button"
              onClick={() => {
                setSelectedSubject(sub);
                setSubTab("quizzes");
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "16px 18px",
                borderRadius: 14,
                border: "1.5px solid rgba(52, 69, 53, 0.14)",
                background: "#fff",
                textAlign: "left",
                cursor: "pointer",
                transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease"
              }}
            >
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  background: "#f1f5f0",
                  border: "1px solid rgba(52, 69, 53, 0.12)",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                  color: "#344535",
                  fontSize: 20
                }}
              >
                <i className="fa-solid fa-book" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#1b261d", marginBottom: 4 }}>
                  {sub.name} [{sub.code}]
                </div>
                <div style={{ fontSize: 12.5, color: "#4a5d4c", lineHeight: 1.4 }}>
                  {sub.name} - {studentYear} - BCA
                </div>
                <div style={{ fontSize: 12, color: "#6b7d6d", marginTop: 2 }}>{sub.type}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card-box">
        <div className="card-box-head" style={{ marginBottom: 12 }}>
          <div>
            <h3>{selectedSubject.name} [{selectedSubject.code}]</h3>
            <p>{studentYear} · Work Integrated BCA · {selectedSubject.type}</p>
          </div>
          <button
            type="button"
            className="btn-soft"
            onClick={() => setSelectedSubject(null)}
          >
            <i className="fa-solid fa-arrow-left" /> All Subjects
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {SUB_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={subTab === t.id ? "btn-primary" : "btn-soft"}
              onClick={() => setSubTab(t.id)}
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <i className={`fa-solid ${t.icon}`} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {subTab === "quizzes" && <QuizzesPanel showToast={showToast} subjectFilter={selectedSubject.name} />}
      {subTab === "live-classes" && <LiveClassesPanel showToast={showToast} subjectFilter={selectedSubject.name} />}
      {subTab === "assignments" && <AssignmentsPanel showToast={showToast} subjectFilter={selectedSubject.name} />}
      {subTab === "materials" && <MaterialsPanel showToast={showToast} subjectFilter={selectedSubject.name} />}
      {subTab === "doubts" && <DoubtsPanel showToast={showToast} subjectFilter={selectedSubject.name} />}
      {subTab === "exams" && <ExamsPanel showToast={showToast} subjectFilter={selectedSubject.name} />}
    </div>
  );
}
