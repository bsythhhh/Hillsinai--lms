const Student = require("../models/Student");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const ExamResult = require("../models/ExamResult");
const Assignment = require("../models/Assignment");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("./teacherScope");

function getTeacherYears(user) {
  return Array.isArray(user?.years) && user.years.length ? user.years : ["1st Year", "2nd Year", "3rd Year"];
}

function parseGradePercentage(gradeStr) {
  const s = String(gradeStr || "").trim();
  if (!s) return null;
  const frac = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    if (den > 0 && num >= 0) return Math.min(100, Math.round((num / den) * 100));
  }
  const pctMatch = s.match(/^(\d+(?:\.\d+)?)\s*%?$/);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    if (val >= 0 && val <= 100) return Math.round(val);
  }
  const upper = s.toUpperCase();
  const letterMap = { "A+": 95, A: 85, "B+": 75, B: 65, C: 55, D: 45, F: 30 };
  if (Object.prototype.hasOwnProperty.call(letterMap, upper)) return letterMap[upper];
  return null;
}

function computeImprovementPct(timeline) {
  if (!Array.isArray(timeline) || timeline.length < 2) return null;
  const mid = Math.floor(timeline.length / 2);
  const firstHalf = timeline.slice(0, mid);
  const secondHalf = timeline.slice(mid);
  if (!firstHalf.length || !secondHalf.length) return null;
  const avg1 = firstHalf.reduce((sum, x) => sum + x.percentage, 0) / firstHalf.length;
  const avg2 = secondHalf.reduce((sum, x) => sum + x.percentage, 0) / secondHalf.length;
  return Math.round((avg2 - avg1) * 10) / 10;
}

function buildRuleBasedInsights({ subjectStats, assignmentStats, improvementPct, overallAverage }) {
  const suggestions = [];
  if (overallAverage === null) {
    suggestions.push("More evaluated quiz or examination data is needed to generate full performance insights.");
  } else {
    for (const s of subjectStats) {
      if (s.average !== null && s.average < 60) {
        suggestions.push(`Your ${s.subject} performance (${s.average}%) needs more practice. Try revising core concepts regularly.`);
      } else if (s.average !== null && s.average >= 80) {
        suggestions.push(`Great work in ${s.subject} (${s.average}%). Keep reinforcing your strengths with practice sets.`);
      }
      if (s.trend > 0) {
        suggestions.push(`Your ${s.subject} performance is improving (+${s.trend}%).`);
      }
    }
  }
  if (assignmentStats.pending > 0) {
    suggestions.push(`Complete your ${assignmentStats.pending} pending assignment(s) to improve your learning progress.`);
  }
  if (!suggestions.length) {
    suggestions.push("Keep attending classes, submitting assignments on time, and taking practice quizzes to build your trend.");
  }
  return suggestions;
}

async function computeStudentAnalytics({ studentId, studentName, year, allowedSubjects = null }) {
  const filterSubject = (subj) => {
    if (!allowedSubjects) return true;
    return allowedSubjects(subj);
  };

  const [quizzes, attempts, exams, assignments] = await Promise.all([
    Quiz.find({ year }).select("title subject year date startTime endTime").lean(),
    QuizAttempt.find({ studentId }).lean(),
    ExamResult.find({ studentId, published: { $ne: false } }).lean(),
    Assignment.find({ year }).lean()
  ]);

  const quizById = new Map(quizzes.map((q) => [String(q._id), q]));

  // Completed & evaluated quiz attempts only (exclude In Progress / unattempted / zero-total)
  const completedQuizzes = [];
  const seenQuizIds = new Set();
  for (const att of attempts) {
    const qid = String(att.quizId);
    if (seenQuizIds.has(qid)) continue;
    const quiz = quizById.get(qid);
    if (!quiz || !filterSubject(quiz.subject)) continue;
    if (!att.submittedAt || !att.mcqTotal || att.mcqTotal <= 0) continue;
    seenQuizIds.add(qid);
    const pct = Math.round((Number(att.mcqScore || 0) / Number(att.mcqTotal)) * 100);
    const ts = new Date(att.submittedAt || att.date || att.createdAt).getTime();
    completedQuizzes.push({
      id: qid,
      type: "Quiz",
      title: quiz.title,
      subject: quiz.subject,
      score: Number(att.mcqScore || 0),
      maxScore: Number(att.mcqTotal),
      percentage: pct,
      status: att.resultStatus,
      date: att.date || new Date(ts).toISOString().slice(0, 10),
      timestamp: Number.isNaN(ts) ? Date.now() : ts
    });
  }

  // Published examinations
  const completedExams = [];
  const seenExamIds = new Set();
  for (const ex of exams) {
    const eid = String(ex._id);
    if (seenExamIds.has(eid) || !filterSubject(ex.subject)) continue;
    seenExamIds.add(eid);
    const total = ex.total !== undefined && ex.total !== null ? Number(ex.total) : Number(ex.internal || 0) + Number(ex.semester || 0);
    const ts = new Date(ex.createdAt || Date.now()).getTime();
    completedExams.push({
      id: eid,
      type: "Exam",
      title: `${ex.subject} Examination`,
      subject: ex.subject,
      internal: Number(ex.internal || 0),
      semester: Number(ex.semester || 0),
      score: total,
      maxScore: 100,
      percentage: Math.min(100, Math.max(0, Math.round(total))),
      grade: ex.grade || "",
      date: new Date(ts).toISOString().slice(0, 10),
      timestamp: ts
    });
  }

  // Assignments
  const filteredAssignments = assignments.filter((a) => filterSubject(a.subject));
  let submittedAssignments = 0;
  let evaluatedAssignments = 0;
  const assignmentRecords = [];
  const evaluatedAssignmentScores = [];

  for (const a of filteredAssignments) {
    const sub = (a.submissions || []).find((s) => s.studentId === studentId);
    const isSubmitted = Boolean(sub);
    const isEvaluated = Boolean(sub && String(sub.grade || "").trim());
    if (isSubmitted) submittedAssignments += 1;
    if (isEvaluated) evaluatedAssignments += 1;
    const parsedPct = isEvaluated ? parseGradePercentage(sub.grade) : null;
    if (parsedPct !== null) {
      evaluatedAssignmentScores.push({
        id: String(a._id),
        type: "Assignment",
        title: a.title,
        subject: a.subject,
        grade: sub.grade,
        percentage: parsedPct,
        date: sub.submittedAt || a.dueDate || "",
        timestamp: new Date(sub.evaluatedAt || sub.submittedAt || a.createdAt).getTime() || Date.now()
      });
    }
    assignmentRecords.push({
      _id: String(a._id),
      title: a.title,
      subject: a.subject,
      dueDate: a.dueDate,
      status: isEvaluated ? "Evaluated" : isSubmitted ? "Submitted" : "Pending",
      grade: sub?.grade || "",
      feedback: sub?.feedback || "",
      submittedAt: sub?.submittedAt || ""
    });
  }

  const assignmentStats = {
    total: filteredAssignments.length,
    submitted: submittedAssignments,
    pending: Math.max(0, filteredAssignments.length - submittedAssignments),
    evaluated: evaluatedAssignments,
    completionPct: filteredAssignments.length ? Math.round((submittedAssignments / filteredAssignments.length) * 100) : 0,
    records: assignmentRecords
  };

  // Combine scored assessments for timeline & averages
  const allScored = [...completedQuizzes, ...completedExams, ...evaluatedAssignmentScores].sort(
    (a, b) => a.timestamp - b.timestamp
  );

  const overallAverage = allScored.length
    ? Math.round(allScored.reduce((sum, x) => sum + x.percentage, 0) / allScored.length)
    : null;
  const improvementPct = computeImprovementPct(allScored);

  // Subject-wise aggregation
  const subjectMap = new Map();
  for (const item of allScored) {
    if (!subjectMap.has(item.subject)) {
      subjectMap.set(item.subject, []);
    }
    subjectMap.get(item.subject).push(item);
  }

  const subjectStats = Array.from(subjectMap.entries()).map(([subject, list]) => {
    const sorted = [...list].sort((a, b) => a.timestamp - b.timestamp);
    const pcts = sorted.map((x) => x.percentage);
    const avg = Math.round(pcts.reduce((s, v) => s + v, 0) / pcts.length);
    const trend = sorted.length >= 2 ? sorted[sorted.length - 1].percentage - sorted[0].percentage : 0;
    return {
      subject,
      average: avg,
      highest: Math.max(...pcts),
      lowest: Math.min(...pcts),
      assessmentsCount: sorted.length,
      trend
    };
  });

  const strengths = subjectStats.filter((s) => s.average >= 75).map((s) => s.subject);
  const needsImprovement = subjectStats.filter((s) => s.average < 60).map((s) => s.subject);
  const improvingSubjects = subjectStats.filter((s) => s.trend > 0).map((s) => s.subject);

  const recommendations = buildRuleBasedInsights({
    subjectStats,
    assignmentStats,
    improvementPct,
    overallAverage
  });

  return {
    student: { studentId, name: studentName, year },
    overview: {
      overallAverage,
      hasInsufficientData: overallAverage === null,
      completedQuizzes: completedQuizzes.length,
      completedExams: completedExams.length,
      submittedAssignments,
      evaluatedAssessments: allScored.length,
      improvementPct
    },
    subjectStats,
    timeline: allScored.map((x) => ({
      id: x.id,
      type: x.type,
      title: x.title,
      subject: x.subject,
      percentage: x.percentage,
      date: x.date
    })),
    quizHistory: completedQuizzes,
    examHistory: completedExams,
    assignmentStats,
    insights: {
      strengths,
      needsImprovement,
      improvingSubjects,
      recommendations
    }
  };
}

async function computeTeacherAnalytics({ user, yearFilter = "all", subjectFilter = "all" }) {
  const teacherYears = getTeacherYears(user);
  const targetYears =
    yearFilter && yearFilter !== "all"
      ? teacherYears.filter((y) => y === yearFilter)
      : teacherYears;

  const students = await Student.find({ year: { $in: targetYears } })
    .select("studentId name year dept email")
    .sort({ year: 1, studentId: 1 })
    .lean();

  const allowedSubjFn = (subj) => {
    if (!canTeacherAccessSubject(user, subj)) return false;
    if (subjectFilter && subjectFilter !== "all") return subj === subjectFilter;
    return true;
  };

  const perStudentRows = [];
  const subjectAggMap = new Map();
  const assessmentAggMap = new Map();
  const timeAggMap = new Map();

  let totalPendingAssignments = 0;
  let totalCompletedAssessments = 0;
  let improvingStudentsCount = 0;
  let supportNeededCount = 0;

  const allStudentAnalytics = await Promise.all(
    students.map((st) =>
      computeStudentAnalytics({
        studentId: st.studentId,
        studentName: st.name,
        year: st.year,
        allowedSubjects: allowedSubjFn
      })
    )
  );

  for (const sa of allStudentAnalytics) {
    const avg = sa.overview.overallAverage;
    const imp = sa.overview.improvementPct;
    totalPendingAssignments += sa.assignmentStats.pending;
    totalCompletedAssessments += sa.overview.evaluatedAssessments;
    if (imp !== null && imp > 0) improvingStudentsCount += 1;
    if (avg !== null && avg < 60) supportNeededCount += 1;

    const status =
      avg === null
        ? "Insufficient Data"
        : avg >= 80
        ? "Excelling"
        : avg >= 60
        ? "On Track"
        : "Needs Support";

    perStudentRows.push({
      studentId: sa.student.studentId,
      studentName: sa.student.name,
      year: sa.student.year,
      subjectsCount: sa.subjectStats.length,
      primarySubject: sa.subjectStats[0]?.subject || (subjectFilter !== "all" ? subjectFilter : "—"),
      averageMarks: avg,
      trend: imp,
      assignmentCompletion: sa.assignmentStats.completionPct,
      submittedAssignments: sa.assignmentStats.submitted,
      totalAssignments: sa.assignmentStats.total,
      status
    });

    for (const ss of sa.subjectStats) {
      if (!subjectAggMap.has(ss.subject)) subjectAggMap.set(ss.subject, []);
      subjectAggMap.get(ss.subject).push(ss.average);
    }

    for (const item of sa.timeline) {
      const aKey = `${item.type}: ${item.title}`;
      if (!assessmentAggMap.has(aKey)) assessmentAggMap.set(aKey, []);
      assessmentAggMap.get(aKey).push(item.percentage);

      if (item.date) {
        if (!timeAggMap.has(item.date)) timeAggMap.set(item.date, []);
        timeAggMap.get(item.date).push(item.percentage);
      }
    }
  }

  const scoredStudents = perStudentRows.filter((r) => r.averageMarks !== null);
  const classAverage = scoredStudents.length
    ? Math.round(scoredStudents.reduce((sum, r) => sum + r.averageMarks, 0) / scoredStudents.length)
    : null;

  const subjectAverages = Array.from(subjectAggMap.entries()).map(([subject, vals]) => ({
    subject,
    average: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
  }));

  const assessmentAverages = Array.from(assessmentAggMap.entries())
    .slice(0, 10)
    .map(([name, vals]) => ({
      name: name.length > 26 ? `${name.slice(0, 24)}…` : name,
      average: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
    }));

  const distribution = [
    { name: "Excelling (80%+)", value: perStudentRows.filter((r) => r.averageMarks !== null && r.averageMarks >= 80).length },
    { name: "On Track (60–79%)", value: perStudentRows.filter((r) => r.averageMarks !== null && r.averageMarks >= 60 && r.averageMarks < 80).length },
    { name: "Needs Support (<60%)", value: perStudentRows.filter((r) => r.averageMarks !== null && r.averageMarks < 60).length },
    { name: "Insufficient Data", value: perStudentRows.filter((r) => r.averageMarks === null).length }
  ].filter((d) => d.value > 0);

  const classTimeline = Array.from(timeAggMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, vals]) => ({
      date,
      average: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
    }));

  return {
    overview: {
      totalStudents: students.length,
      classAverage,
      completedAssessments: totalCompletedAssessments,
      pendingAssignments: totalPendingAssignments,
      improvingStudents: improvingStudentsCount,
      supportNeeded: supportNeededCount
    },
    students: perStudentRows,
    charts: {
      subjectAverages,
      assessmentAverages,
      distribution,
      classTimeline
    }
  };
}

module.exports = {
  parseGradePercentage,
  computeStudentAnalytics,
  computeTeacherAnalytics
};
