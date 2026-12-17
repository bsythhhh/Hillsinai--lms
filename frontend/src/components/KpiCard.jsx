export default function KpiCard({ label, value, subtext, icon }) {
  return (
    <div className="kpi-card">
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        {subtext && <small>{subtext}</small>}
      </div>
      <div className="kpi-icon">
        <i className={`fa-solid ${icon}`} />
      </div>
    </div>
  );
}
