import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { TIMETABLE_BY_YEAR } from "../../utils/timetable";
import { ALL_YEARS, canTeacherAccessSubject } from "../../utils/teacherScope";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function TimetablePanel() {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const studentYear = user?.years?.[0] || "1st Year";
  const [selectedYear, setSelectedYear] = useState(studentYear);
  const year = isStudent ? studentYear : selectedYear;
  const tt = TIMETABLE_BY_YEAR[year] || TIMETABLE_BY_YEAR["1st Year"];
  const isTeacher = user?.role === "teacher";
  const teachesThisYear = !isTeacher || !user?.years?.length || user.years.includes(year);

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>BCA {year} — Weekly Timetable</h3>
          <p>Work Integrated BCA · Hourly Schedule (Monday – Saturday)</p>
        </div>
        <div className="search-filters">
          {isStudent ? (
            <span className="badge badge-sage">{year}</span>
          ) : (
            <select value={year} onChange={(e) => setSelectedYear(e.target.value)}>
              {ALL_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="table-wrap">
        <table className="tt-table">
          <thead>
            <tr>
              <th>Day</th>
              <th>09:00–11:00</th>
              <th>11:15–12:45</th>
              <th>01:45–03:45</th>
              <th>04:00–05:30</th>
            </tr>
          </thead>
          <tbody>
            {DAYS.map((day) => (
              <tr key={day}>
                <th>{day}</th>
                {[0, 1, 2, 3].map((idx) => {
                  const slot = tt[day]?.[idx];
                  if (!slot) return <td key={idx}><em>End of Day</em></td>;
                  const mine = isTeacher && teachesThisYear && canTeacherAccessSubject(user, slot.subject);
                  return (
                    <td
                      key={idx}
                      style={mine ? { background: "rgba(145, 170, 134, 0.2)", borderRadius: 6 } : undefined}
                    >
                      <strong>{slot.subject}</strong>
                      <br />
                      <small>{slot.faculty}</small>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
