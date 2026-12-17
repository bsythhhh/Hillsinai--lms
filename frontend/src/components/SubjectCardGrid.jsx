import { SUBJECT_CATALOG } from "../utils/subjectsCatalog";

export default function SubjectCardGrid({
  subjects = SUBJECT_CATALOG,
  onSelect,
  getBadgeText,
  getBadgeTone,
  subtitleSuffix = "BCA"
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
        gap: 14
      }}
    >
      {subjects.map((sub) => {
        const badgeText = getBadgeText ? getBadgeText(sub) : "";
        const badgeTone = getBadgeTone ? getBadgeTone(sub) : "sage";
        return (
          <button
            key={sub.code}
            type="button"
            onClick={() => onSelect(sub)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "16px 18px",
              background: "#fff",
              border: "1px solid #e5e7eb",
              borderRadius: 12,
              textAlign: "left",
              cursor: "pointer",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
              transition: "transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 8px 18px rgba(52,69,53,0.1)";
              e.currentTarget.style.borderColor = "#91AA86";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 2px 6px rgba(0,0,0,0.03)";
              e.currentTarget.style.borderColor = "#e5e7eb";
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#f3f4f6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#5b6460",
                fontSize: 19,
                flexShrink: 0
              }}
            >
              <i className="fa-solid fa-book" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  color: "#dc4c3e",
                  fontWeight: 600,
                  fontSize: 15,
                  lineHeight: 1.35,
                  marginBottom: 4
                }}
              >
                {sub.name} [{sub.code}]
              </div>
              <div style={{ fontSize: 13, color: "#374151", lineHeight: 1.4 }}>
                {sub.name} - {subtitleSuffix}
              </div>
              <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <span>{sub.type} · {sub.faculty}</span>
                {badgeText && (
                  <span
                    className={`badge ${
                      badgeTone === "warn"
                        ? "badge-warn"
                        : badgeTone === "danger"
                        ? "badge-danger"
                        : badgeTone === "success"
                        ? "badge-success"
                        : "badge-sage"
                    }`}
                  >
                    {badgeText}
                  </span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
