import { useAuth } from "../context/AuthContext";

export const STUDENT_SUBJECT_CARDS = [
  { name: "Discrete Mathematics", code: "CAL100", type: "Lecture" },
  { name: "Programming & Software Eng. Foundations", code: "PSEF", type: "Practical" },
  { name: "Technology, Society & Digital Ethics", code: "CAL101", type: "Lecture" },
  { name: "Communication Skills", code: "AAP113", type: "Practical" },
  { name: "OJT — Workplace Learning", code: "OJT1JSD", type: "Practical" }
];

export default function StudentSubjectPicker({
  title,
  subtitle,
  items = [],
  singularLabel = "Item",
  pluralLabel = "Items",
  onSelectSubject
}) {
  const { user } = useAuth();
  const studentYear = user?.years?.[0] || "1st Year";

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="badge badge-sage">{studentYear} · BCA</span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 14
        }}
      >
        {STUDENT_SUBJECT_CARDS.map((sub) => {
          const count = items.filter((it) => it.subject === sub.name).length;
          return (
            <button
              key={sub.code}
              type="button"
              onClick={() => onSelectSubject(sub.name)}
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
                transition: "transform 0.2s ease, box-shadow 0.2s ease"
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
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#1b261d", marginBottom: 4 }}>
                  {sub.name} [{sub.code}]
                </div>
                <div style={{ fontSize: 12.5, color: "#4a5d4c", lineHeight: 1.4 }}>
                  {sub.name} - {studentYear} - BCA
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6, gap: 8 }}>
                  <span style={{ fontSize: 12, color: "#6b7d6d" }}>{sub.type}</span>
                  <span className={`badge ${count > 0 ? "badge-success" : "badge-warn"}`}>
                    {count > 0 ? `${count} ${count === 1 ? singularLabel : pluralLabel}` : `No ${pluralLabel}`}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
