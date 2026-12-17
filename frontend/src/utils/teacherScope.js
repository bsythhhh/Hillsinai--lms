export const BCA_SUBJECTS = [
  "Discrete Mathematics",
  "Programming & Software Eng. Foundations",
  "Communication Skills",
  "Technology, Society & Digital Ethics",
  "OJT — Workplace Learning",
  "Professional / Employability Skill Dev.",
  "OJT Weekly Assessment"
];

export const ALL_YEARS = ["1st Year", "2nd Year", "3rd Year"];

export function canTeacherAccessSubject(user, slotOrSubject) {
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

export function getTeacherSubjects(user) {
  if (user?.role === "teacher" && Array.isArray(user.subjects) && user.subjects.length) {
    return user.subjects;
  }
  return BCA_SUBJECTS;
}

export function getTeacherYears(user) {
  if (user?.role === "teacher" && Array.isArray(user.years) && user.years.length) {
    return user.years;
  }
  return ALL_YEARS;
}
