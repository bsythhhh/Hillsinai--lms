export default function KpiCard({ label, value, subtext, icon, iconComponent: IconComponent = null }) {
  return (
    <div className="kpi-card">
      <div className="kpi-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        {subtext && <small>{subtext}</small>}
      </div>
      <div className="kpi-icon">
        {IconComponent ? <IconComponent size={20} strokeWidth={2} /> : <i className={`fa-solid ${icon}`} />}
      </div>
    </div>
  );
}
