const Holiday = require("../models/Holiday");

const ACADEMIC_HOLIDAYS = {
  "2026-08-08": "2nd Saturday - Holiday",
  "2026-08-15": "Independence Day Holiday",
  "2026-08-24": "Onam / Milad Holiday",
  "2026-08-25": "Onam / Milad Holiday",
  "2026-08-26": "Onam / Milad Holiday",
  "2026-08-27": "Onam / Milad Holiday",
  "2026-08-28": "Onam / Milad Holiday",
  "2026-08-29": "Onam / Milad Holiday",
  "2026-10-02": "Gandhi Jayanti Holiday",
  "2026-10-03": "Holiday",
  "2026-10-20": "Pooja Holidays",
  "2026-10-21": "Pooja Holidays",
  "2026-11-14": "2nd Saturday - Holiday",
  "2026-12-24": "Christmas Break",
  "2026-12-25": "Christmas",
  "2026-12-26": "Christmas Break",
  "2027-01-26": "Republic Day",
  "2027-02-06": "Semester Break",
  "2027-02-07": "Semester Break",
  "2027-02-08": "Semester Break",
  "2027-02-09": "Semester Break",
  "2027-02-10": "Semester Break",
  "2027-02-11": "Semester Break",
  "2027-02-12": "Semester Break",
  "2027-02-13": "Semester Break",
  "2027-02-14": "Semester Break",
  "2027-03-08": "Eid Holiday",
  "2027-03-09": "Eid Holiday",
  "2027-03-10": "Eid Holiday",
  "2027-03-11": "Eid Holiday",
  "2027-03-12": "Eid Holiday",
  "2027-03-13": "2nd Saturday - Holiday",
  "2027-04-10": "2nd Saturday - Holiday",
  "2027-04-14": "Vishu Holiday",
  "2027-05-01": "May Day",
  "2027-05-08": "2nd Saturday - Holiday",
  "2027-05-15": "Eid-ul-Azha Holiday",
  "2027-05-16": "Eid-ul-Azha Holiday",
  "2027-05-17": "Eid-ul-Azha Holiday",
  "2027-05-18": "Eid-ul-Azha Holiday"
};

function getLocalTodayDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

async function getCollegeDayStatus(dateStr) {
  const custom = await Holiday.findOne({ date: dateStr }).lean();
  if (custom) {
    if (custom.type === "Working Override" || custom.type === "Special Class") {
      return { isLeave: false, label: custom.reason || "Working Day", source: custom.type };
    }
    return { isLeave: true, label: custom.reason, source: custom.type || "Sudden Leave" };
  }

  if (ACADEMIC_HOLIDAYS[dateStr]) {
    return { isLeave: true, label: ACADEMIC_HOLIDAYS[dateStr], source: "Academic Calendar" };
  }

  const [y, m, d] = String(dateStr).split("-").map(Number);
  if (y && m && d) {
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    if (dow === 0) return { isLeave: true, label: "Weekly Off (Sunday)", source: "Weekly Off" };
    if (dow === 6 && d >= 8 && d <= 14) {
      return { isLeave: true, label: "2nd Saturday - Holiday", source: "Academic Calendar" };
    }
    if (dateStr >= "2027-07-04" && dateStr <= "2027-07-25") {
      return { isLeave: true, label: "Semester Break", source: "Academic Calendar" };
    }
  }

  return { isLeave: false, label: "Working Day", source: "" };
}

module.exports = { getCollegeDayStatus, getLocalTodayDate };
