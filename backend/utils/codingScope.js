function isCodingEligibleSubject(subject) {
  const s = String(subject || "").trim().toLowerCase();
  if (!s) return false;
  if (s === "programming & software eng. foundations" || s === "programming & software engineering foundations") {
    return true;
  }
  if (s === "ojt" || s.startsWith("ojt —") || s.startsWith("ojt -") || s === "ojt workplace learning" || s === "ojt weekly assessment") {
    return true;
  }
  return false;
}

function getTeacherCodingSubjects(user) {
  if (!user || user.role !== "teacher") return [];
  const assigned = Array.isArray(user.subjects) ? user.subjects : [];
  return assigned.filter((subj) => isCodingEligibleSubject(subj));
}

function canTeacherAccessCodingLab(user, subject = null) {
  if (!user || user.role !== "teacher") return false;
  const eligible = getTeacherCodingSubjects(user);
  if (!eligible.length) return false;
  if (subject) {
    return isCodingEligibleSubject(subject) && eligible.includes(String(subject).trim());
  }
  return true;
}

module.exports = {
  isCodingEligibleSubject,
  getTeacherCodingSubjects,
  canTeacherAccessCodingLab
};
