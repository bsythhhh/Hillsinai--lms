import { BarChart3 } from "lucide-react";
import EmptyState from "./EmptyState";

export default function AttendanceGraph({ records = [], title = "Attendance Trend", subtitle = "Recent marked sessions" }) {
  // Group records by date (supports both teacher daily logs and student hourly logs)
  const byDateMap = new Map();
  for (const r of records) {
    const d = r.date || "";
    if (!d) continue;
    if (!byDateMap.has(d)) {
      byDateMap.set(d, { date: d, present: 0, absent: 0, leave: 0, total: 0 });
    }
    const bucket = byDateMap.get(d);
    bucket.total += 1;
    if (r.status === "Present") bucket.present += 1;
    else if (r.status === "Absent") bucket.absent += 1;
    else bucket.leave += 1;
  }

  const days = Array.from(byDateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  const totalAll = records.length;
  const presentAll = records.filter((r) => r.status === "Present").length;
  const absentAll = records.filter((r) => r.status === "Absent").length;
  const leaveAll = totalAll - presentAll - absentAll;

  if (!days.length) {
    return (
      <div className="card-box">
        <div className="card-box-head">
          <div>
            <h3>{title}</h3>
            <p>{subtitle}</p>
          </div>
        </div>
        <EmptyState icon={BarChart3} title="No attendance data yet" description="Your attendance graph will appear once sessions are marked." />
      </div>
    );
  }

  const chartHeight = 132;
  const barWidth = 28;
  const gap = 16;
  const svgWidth = Math.max(320, days.length * (barWidth + gap) + 24);

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>{title}</h3>
          <p>{subtitle} · Last {days.length} day(s)</p>
        </div>
        <div className="att-graph-legend">
          <span><i style={{ background: "#344535" }} /> Present ({presentAll})</span>
          <span><i style={{ background: "#dc2626" }} /> Absent ({absentAll})</span>
          {leaveAll > 0 && <span><i style={{ background: "#d97706" }} /> Leave ({leaveAll})</span>}
        </div>
      </div>

      <div className="att-graph-scroll">
        <svg
          width="100%"
          height={chartHeight + 34}
          viewBox={`0 0 ${svgWidth} ${chartHeight + 34}`}
          preserveAspectRatio="xMinYMid meet"
          role="img"
          aria-label={title}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = Math.round(12 + (1 - ratio) * (chartHeight - 16));
            return (
              <g key={ratio}>
                <line x1="8" y1={y} x2={svgWidth - 8} y2={y} stroke="rgba(52,69,53,0.1)" strokeDasharray="4 4" />
                <text x="10" y={y - 4} fontSize="10" fill="#6b7c6d">
                  {Math.round(ratio * 100)}%
                </text>
              </g>
            );
          })}

          {days.map((d, idx) => {
            const pct = d.total ? Math.round((d.present / d.total) * 100) : 0;
            const maxH = chartHeight - 20;
            const barH = Math.max(10, Math.round((pct / 100) * maxH));
            const x = 38 + idx * (barWidth + gap);
            const y = 12 + (maxH - barH);
            const color = d.absent > 0 && d.present === 0 ? "#dc2626" : d.leave > 0 && d.present === 0 ? "#d97706" : "#344535";
            const shortDate = d.date.slice(5);
            return (
              <g key={d.date}>
                <title>{`${d.date}: ${d.present}/${d.total} Present (${pct}%)`}</title>
                <rect x={x} y={12} width={barWidth} height={maxH} rx={8} fill="rgba(223,233,219,0.45)" />
                <rect x={x} y={y} width={barWidth} height={barH} rx={8} fill={color} />
                <text x={x + barWidth / 2} y={y - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1b261d">
                  {pct}%
                </text>
                <text x={x + barWidth / 2} y={chartHeight + 18} textAnchor="middle" fontSize="10.5" fill="#4a5d4c">
                  {shortDate}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
