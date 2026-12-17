export const SUBJECT_CATALOG = [
  {
    name: "Discrete Mathematics",
    code: "CAL100",
    type: "Lecture",
    faculty: "Anuprabha"
  },
  {
    name: "Programming & Software Eng. Foundations",
    code: "PSEF",
    type: "Practical",
    faculty: "Nandana / Sone / Rashi"
  },
  {
    name: "Technology, Society & Digital Ethics",
    code: "CAL101",
    type: "Lecture",
    faculty: "Sushina"
  },
  {
    name: "Communication Skills",
    code: "AAP113",
    type: "Practical",
    faculty: "Sarath"
  },
  {
    name: "OJT — Workplace Learning",
    code: "OJT1JSD",
    type: "Practical",
    faculty: "OJT Mentors"
  },
  {
    name: "Professional / Employability Skill Dev.",
    code: "PESD",
    type: "Skill",
    faculty: "Sarath"
  },
  {
    name: "OJT Weekly Assessment",
    code: "OJTW",
    type: "Assessment",
    faculty: "OJT Mentors"
  }
];

export function matchesCatalogSubject(itemSubject, catalogName) {
  const a = String(itemSubject || "").trim().toLowerCase();
  const b = String(catalogName || "").trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  if (b.includes("discrete math") && a.includes("discrete math")) return true;
  if (b.includes("programming") && a.includes("programming")) return true;
  if (b.includes("ethics") && a.includes("ethics")) return true;
  if (b.includes("communication") && a.includes("communication")) return true;
  if (b.includes("professional") && a.includes("professional")) return true;
  if (b.includes("ojt weekly") && a.includes("ojt weekly")) return true;
  if (b.includes("workplace learning") && (a.includes("workplace learning") || a === "ojt")) return true;
  return false;
}
