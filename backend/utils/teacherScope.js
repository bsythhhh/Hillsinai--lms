function canTeacherAccessSubject(user, slotOrSubject) {
  if (!user || user.role !== "teacher") return true;
  const assigned = Array.isArray(user.subjects) ? user.subjects : [];
  if (!assigned.length) return false;

  const subj = String(slotOrSubject || "").trim();
  if (assigned.includes(subj)) return true;

  if (
    subj.startsWith("OJT —") &&
    (assigned.includes("OJT — Workplace Learning") || assigned.includes("OJT Weekly Assessment"))
  ) {
    return true;
  }

  if (
    subj.toLowerCase().includes("discrete math") &&
    assigned.includes("Discrete Mathematics")
  ) {
    return true;
  }

  return false;
}

function canTeacherAccessYear(user, year) {
  if (!user || user.role !== "teacher") return true;
  const years = Array.isArray(user.years) ? user.years : [];
  if (!years.length) return true;
  return years.includes(year);
}

module.exports = { canTeacherAccessSubject, canTeacherAccessYear };
