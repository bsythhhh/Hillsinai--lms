import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export function downloadStudentPerformancePdf(data, aiInsightsText = "") {
  const doc = new jsPDF();
  const s = data?.student || {};
  const ov = data?.overview || {};
  const asg = data?.assignmentStats || {};

  doc.setFillColor(52, 69, 53);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("HILLSINAI LMS — STUDENT PERFORMANCE REPORT", 14, 14);
  doc.setFontSize(10);
  doc.text(`${s.name || "Student"} (${s.studentId || ""}) · ${s.year || ""} · Generated ${new Date().toLocaleDateString("en-IN")}`, 14, 22);

  doc.setTextColor(27, 38, 29);
  doc.setFontSize(12);
  doc.text("Academic Summary", 14, 38);

  autoTable(doc, {
    startY: 42,
    head: [["Overall Avg", "Quizzes", "Exams", "Assignments Submitted", "Evaluated Total", "Improvement"]],
    body: [[
      ov.overallAverage !== null && ov.overallAverage !== undefined ? `${ov.overallAverage}%` : "Insufficient data",
      String(ov.completedQuizzes ?? 0),
      String(ov.completedExams ?? 0),
      `${asg.submitted ?? 0} / ${asg.total ?? 0}`,
      String(ov.evaluatedAssessments ?? 0),
      ov.improvementPct !== null && ov.improvementPct !== undefined ? `${ov.improvementPct > 0 ? "+" : ""}${ov.improvementPct}%` : "Insufficient data"
    ]],
    theme: "grid",
    headStyles: { fillColor: [52, 69, 53] }
  });

  if ((data?.subjectStats || []).length) {
    doc.text("Subject-Wise Performance", 14, doc.lastAutoTable.finalY + 12);
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 16,
      head: [["Subject", "Average", "Highest", "Lowest", "Assessments"]],
      body: data.subjectStats.map((r) => [r.subject, `${r.average}%`, `${r.highest}%`, `${r.lowest}%`, String(r.assessmentsCount)]),
      theme: "striped",
      headStyles: { fillColor: [52, 69, 53] }
    });
  }

  const suggestions = aiInsightsText
    ? aiInsightsText.split("\n").filter(Boolean)
    : data?.insights?.recommendations || [];
  if (suggestions.length) {
    const startY = (doc.lastAutoTable?.finalY || 90) + 12;
    doc.setFontSize(12);
    doc.text("Improvement Suggestions (Advisory)", 14, startY);
    doc.setFontSize(9.5);
    let y = startY + 7;
    suggestions.slice(0, 6).forEach((line) => {
      const wrapped = doc.splitTextToSize(line, 180);
      doc.text(wrapped, 14, y);
      y += wrapped.length * 5 + 2;
    });
  }

  doc.save(`Hillsinai-Performance-${s.studentId || "Report"}.pdf`);
}

export function downloadClassPerformancePdf({ overview, students, year, subject }) {
  const doc = new jsPDF();
  doc.setFillColor(52, 69, 53);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text("HILLSINAI LMS — CLASS PERFORMANCE ANALYTICS REPORT", 14, 14);
  doc.setFontSize(10);
  doc.text(`Year: ${year || "All"} · Subject: ${subject || "All"} · Generated ${new Date().toLocaleDateString("en-IN")}`, 14, 22);

  doc.setTextColor(27, 38, 29);
  autoTable(doc, {
    startY: 36,
    head: [["Students", "Class Avg", "Completed Assessments", "Pending Assignments", "Improving", "Needs Support"]],
    body: [[
      String(overview?.totalStudents ?? 0),
      overview?.classAverage !== null && overview?.classAverage !== undefined ? `${overview.classAverage}%` : "Insufficient data",
      String(overview?.completedAssessments ?? 0),
      String(overview?.pendingAssignments ?? 0),
      String(overview?.improvingStudents ?? 0),
      String(overview?.supportNeeded ?? 0)
    ]],
    theme: "grid",
    headStyles: { fillColor: [52, 69, 53] }
  });

  if ((students || []).length) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [["ID", "Name", "Year", "Avg Marks", "Assignments", "Status"]],
      body: students.map((s) => [
        s.studentId,
        s.studentName,
        s.year,
        s.averageMarks !== null && s.averageMarks !== undefined ? `${s.averageMarks}%` : "Insufficient data",
        `${s.submittedAssignments}/${s.totalAssignments}`,
        s.status
      ]),
      theme: "striped",
      headStyles: { fillColor: [52, 69, 53] }
    });
  }

  doc.save(`Hillsinai-Class-Analytics-${year || "All"}.pdf`);
}
