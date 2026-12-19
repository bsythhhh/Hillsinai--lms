require("dotenv").config();
const { connectDB, disconnectDB } = require("./config/db");
const User = require("./models/User");
const Student = require("./models/Student");
const Attendance = require("./models/Attendance");
const StaffAttendance = require("./models/StaffAttendance");
const Assignment = require("./models/Assignment");
const ExamResult = require("./models/ExamResult");
const Fee = require("./models/Fee");
const EventUpdate = require("./models/EventUpdate");
const TeachingLog = require("./models/TeachingLog");
const LeaveReason = require("./models/LeaveReason");
const Material = require("./models/Material");
const Quiz = require("./models/Quiz");

const TODAY = new Date().toISOString().slice(0, 10);

async function seedDatabase({ force = true } = {}) {
  if (!force) {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      return { skipped: true };
    }
  } else {
    await Promise.all([
      User.deleteMany({}),
      Student.deleteMany({}),
      Attendance.deleteMany({}),
      StaffAttendance.deleteMany({}),
      Assignment.deleteMany({}),
      ExamResult.deleteMany({}),
      Fee.deleteMany({}),
      EventUpdate.deleteMany({}),
      TeachingLog.deleteMany({}),
      LeaveReason.deleteMany({}),
      Material.deleteMany({}),
      Quiz.deleteMany({})
    ]);
  }

  const users = await User.create([
    { name: "Campus Admin", email: "admin@hillsinai.com", campusId: "Hillsinai", password: "hill.DBI", role: "admin" },
    { name: "Academic Coordinator", email: "coordinator@hillsinai.com", campusId: "coordinator", password: "hill.coord", role: "coordinator" },
    { name: "Student Relation Officer", email: "sro@hillsinai.com", campusId: "s.relation", password: "hill.student", role: "sro" },
    { name: "Finance Office", email: "finance@hillsinai.com", campusId: "finance", password: "hill.finance", role: "finance" },
    { name: "Campus Media", email: "media@hillsinai.com", campusId: "hillsmedia", password: "hill.media", role: "media" },
    { name: "Dr. Abdul Kareem", email: "faculty@hillsinai.com", campusId: "faculty", password: "faculty2026", role: "faculty" },
    { name: "Anuprabha", email: "anuprabha@hillsinai.com", campusId: "STF-101", password: "hill.teach", role: "teacher", subjects: ["Discrete Mathematics"], years: ["1st Year", "2nd Year", "3rd Year"], designation: "Discrete Mathematics Faculty", phone: "+91 94470 22101" },
    { name: "Nandana", email: "nandana@hillsinai.com", campusId: "STF-102", password: "hill.teach", role: "teacher", subjects: ["Programming & Software Eng. Foundations", "OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["1st Year"], designation: "1st Year Programming & OJT Mentor", phone: "+91 94470 22102" },
    { name: "Sushina", email: "sushina@hillsinai.com", campusId: "STF-103", password: "hill.teach", role: "teacher", subjects: ["Technology, Society & Digital Ethics"], years: ["1st Year", "2nd Year", "3rd Year"], designation: "Tech, Society & Digital Ethics", phone: "+91 94470 22103" },
    { name: "Nasih", email: "nasih@hillsinai.com", campusId: "STF-104", password: "hill.teach", role: "teacher", subjects: ["OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["1st Year"], designation: "1st Year OJT Workplace Lead", phone: "+91 94470 22104" },
    { name: "Shyamjith", email: "shyamjith@hillsinai.com", campusId: "STF-105", password: "hill.teach", role: "teacher", subjects: ["OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["1st Year"], designation: "1st Year OJT Workplace Lead", phone: "+91 94470 22105" },
    { name: "Sone", email: "sone@hillsinai.com", campusId: "STF-106", password: "hill.teach", role: "teacher", subjects: ["Programming & Software Eng. Foundations", "OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["2nd Year"], designation: "2nd Year Programming & OJT Mentor", phone: "+91 94470 22106" },
    { name: "Midlaj", email: "midlaj@hillsinai.com", campusId: "STF-107", password: "hill.teach", role: "teacher", subjects: ["OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["2nd Year"], designation: "2nd Year OJT Workplace Lead", phone: "+91 94470 22107" },
    { name: "Aleena", email: "aleena@hillsinai.com", campusId: "STF-108", password: "hill.teach", role: "teacher", subjects: ["OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["2nd Year"], designation: "2nd Year OJT Workplace Lead", phone: "+91 94470 22108" },
    { name: "Rashi", email: "rashi@hillsinai.com", campusId: "STF-109", password: "hill.teach", role: "teacher", subjects: ["Programming & Software Eng. Foundations", "OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["3rd Year"], designation: "3rd Year Programming & OJT Mentor", phone: "+91 94470 22109" },
    { name: "Krishna", email: "krishna@hillsinai.com", campusId: "STF-110", password: "hill.teach", role: "teacher", subjects: ["OJT — Workplace Learning", "OJT Weekly Assessment"], years: ["3rd Year"], designation: "3rd Year OJT Workplace Lead", phone: "+91 94470 22110" },
    { name: "Sarath", email: "sarath@hillsinai.com", campusId: "STF-111", password: "hill.teach", role: "teacher", subjects: ["Communication Skills", "Professional / Employability Skill Dev."], years: ["1st Year", "2nd Year", "3rd Year"], designation: "Communication & Employability Skills", phone: "+91 94470 22111" },
    { name: "Muhammed Basith", email: "basith@hillsinai.com", campusId: "HS-2026-101", studentId: "HS-2026-101", password: "DBI@2026", role: "student", years: ["1st Year"] },
    { name: "Muhammed Salman", email: "salman@hillsinai.com", campusId: "HS-2026-102", studentId: "HS-2026-102", password: "DBI@2026", role: "student", years: ["1st Year"] },
    { name: "FathimaNoor K", email: "noor@hillsinai.com", campusId: "HS-2026-103", studentId: "HS-2026-103", password: "DBI@2026", role: "student", years: ["1st Year"] },
    { name: "Arjun Krishna", email: "arjun@hillsinai.com", campusId: "HS-2026-201", studentId: "HS-2026-201", password: "DBI@2026", role: "student", years: ["2nd Year"] },
    { name: "Zainab Mariyam", email: "zainab@hillsinai.com", campusId: "HS-2026-202", studentId: "HS-2026-202", password: "DBI@2026", role: "student", years: ["2nd Year"] },
    { name: "Nihal Rahman", email: "nihal@hillsinai.com", campusId: "HS-2026-301", studentId: "HS-2026-301", password: "DBI@2026", role: "student", years: ["3rd Year"] }
  ]);

  const students = await Student.create([
    { studentId: "HS-2026-101", name: "Muhammed Basith", dept: "Work Integrated BCA", year: "1st Year", gender: "Male", phone: "+91 98471 10201", email: "basith@hillsinai.com" },
    { studentId: "HS-2026-102", name: "Muhammed Salman", dept: "Work Integrated BCA", year: "1st Year", gender: "Male", phone: "+91 98471 10202", email: "salman@hillsinai.com" },
    { studentId: "HS-2026-103", name: "FathimaNoor K", dept: "Work Integrated BCA", year: "1st Year", gender: "Female", phone: "+91 98471 10203", email: "noor@hillsinai.com" },
    { studentId: "HS-2026-201", name: "Arjun Krishna", dept: "Work Integrated BCA", year: "2nd Year", gender: "Male", phone: "+91 98471 20201", email: "arjun@hillsinai.com" },
    { studentId: "HS-2026-202", name: "Zainab Mariyam", dept: "Work Integrated BCA", year: "2nd Year", gender: "Female", phone: "+91 98471 20202", email: "zainab@hillsinai.com" },
    { studentId: "HS-2026-301", name: "Nihal Rahman", dept: "Work Integrated BCA", year: "3rd Year", gender: "Male", phone: "+91 98471 30201", email: "nihal@hillsinai.com" }
  ]);

  await Attendance.create([
    { date: TODAY, slotId: "slot1", time: "09:00–11:00", subject: "Discrete Mathematics", faculty: "Anuprabha", studentId: "HS-2026-101", year: "1st Year", status: "Present" },
    { date: TODAY, slotId: "slot2", time: "11:15–12:45", subject: "OJT — Workplace Learning", faculty: "Nandana", studentId: "HS-2026-101", year: "1st Year", status: "Present" },
    { date: "2026-12-09", slotId: "slot2", time: "11:15–12:45", subject: "Professional / Employability Skill Dev.", faculty: "Whole Cohort", studentId: "HS-2026-101", year: "1st Year", status: "Absent" },
    { date: TODAY, slotId: "slot1", time: "09:00–11:00", subject: "Discrete Mathematics", faculty: "Anuprabha", studentId: "HS-2026-102", year: "1st Year", status: "Present" }
  ]);

  await StaffAttendance.create([
    { date: TODAY, staffId: "STF-101", status: "Present" },
    { date: TODAY, staffId: "STF-102", status: "Present" },
    { date: TODAY, staffId: "STF-103", status: "Present" },
    { date: TODAY, staffId: "STF-104", status: "On Leave" },
    { date: TODAY, staffId: "STF-105", status: "Present" }
  ]);

  await LeaveReason.create([
    {
      studentId: "HS-2026-101",
      studentName: "Muhammed Basith",
      year: "1st Year",
      date: "2026-12-09",
      slotId: "slot2",
      slotLabel: "11:15–12:45 · Professional / Employability Skill Dev.",
      subject: "Professional / Employability Skill Dev.",
      reason: "Dental clinic appointment",
      status: "Pending"
    }
  ]);

  await Assignment.create([
    {
      title: "Programming & Software Eng. Lab",
      dept: "Work Integrated BCA",
      year: "1st Year",
      subject: "Programming & Software Eng. Foundations",
      dueDate: "2026-12-20",
      teacher: "Nandana",
      description: "Build a modular console & web problem-solving project following clean software engineering principles.",
      submissions: [
        { studentId: "HS-2026-102", studentName: "Muhammed Salman", file: "se-foundations-salman.pdf", note: "Submitted project PDF & report", submittedAt: TODAY }
      ]
    },
    {
      title: "Discrete Mathematics Problem Set",
      dept: "Work Integrated BCA",
      year: "2nd Year",
      subject: "Discrete Mathematics",
      dueDate: "2026-12-22",
      teacher: "Anuprabha",
      description: "Solve set theory, relations, graph traversal, and propositional logic proofs.",
      submissions: []
    }
  ]);

  await ExamResult.create([
    { studentId: "HS-2026-101", studentName: "Muhammed Basith", dept: "Work Integrated BCA", year: "1st Year", subject: "Discrete Mathematics", internal: 28, semester: 64, published: true },
    { studentId: "HS-2026-101", studentName: "Muhammed Basith", dept: "Work Integrated BCA", year: "1st Year", subject: "Programming & Software Eng. Foundations", internal: 27, semester: 61, published: true },
    { studentId: "HS-2026-201", studentName: "Arjun Krishna", dept: "Work Integrated BCA", year: "2nd Year", subject: "Discrete Mathematics", internal: 26, semester: 58, published: true }
  ]);

  await Fee.create(
    students.map((st, idx) => ({
      receiptId: `RCP-${901 + idx}`,
      studentId: st.studentId,
      studentName: st.name,
      year: st.year,
      semester: st.year === "1st Year" ? "1st Semester" : st.year === "2nd Year" ? "3rd Semester" : "5th Semester",
      dept: st.dept,
      amount: 24500,
      paidAmount: idx % 2 === 0 ? 24500 : 0,
      date: TODAY,
      status: idx % 2 === 0 ? "Paid" : "Pending"
    }))
  );

  await EventUpdate.create([
    { type: "College Event", title: "Sama Graa – The Art of Admission & Retention", date: "2026-12-05", venue: "Knowledge City Auditorium", img: "/images/samagra.jpeg", desc: "Intensive training programme for educational leaders, principals and academic teams.", registered: ["HS-2026-101"] },
    { type: "Sports Event", title: "Hills Olimbia – Annual Track Meet", date: "2026-12-22", venue: "Campus Sports Turf", img: "/images/hills olimpia.jpeg", desc: "Inter-department athletics, football, and relay championship.", registered: [] },
    { type: "Circular", title: "Semester Internal Assessment Schedule", date: "2026-12-10", venue: "Academic Office", img: "/images/tinktang.jpeg", desc: "Internal evaluation timetable published for all BCA batches.", registered: [] }
  ]);

  await TeachingLog.create([
    { teacherId: "STF-101", teacherName: "Anuprabha", subject: "Discrete Mathematics", date: TODAY, slot: "09:00–11:00", topic: "Propositional Logic & Truth Tables", details: "Covered logical equivalences, tautologies, and solved 10 practice problems.", status: "Submitted to Admin" },
    { teacherId: "STF-102", teacherName: "Nandana", subject: "Programming & Software Eng. Foundations", date: TODAY, slot: "01:45–03:45", topic: "Modular Functions & SDLC Phases", details: "Walked through waterfall vs agile models and clean function decomposition.", status: "Reviewed by Admin" }
  ]);

  await Material.create([
    { title: "Discrete Math: Set Theory & Relations", type: "Study Material", year: "1st Year", subject: "Discrete Mathematics", teacher: "Anuprabha", teacherId: "STF-101", date: TODAY, link: "https://example.com/set-theory.pdf", fileName: "Set-Theory-Unit1.pdf", desc: "Complete unit-1 reference handbook with solved proofs and practice exercises." },
    { title: "Modular Programming & SDLC Lecture Notes", type: "Notes", year: "1st Year", subject: "Programming & Software Eng. Foundations", teacher: "Nandana", teacherId: "STF-102", date: TODAY, link: "", fileName: "SDLC-Class-Notes.pdf", desc: "Concise classroom summary notes covering SDLC phases and clean code." },
    { title: "OJT Block 3: Debugging & Git Workflow", type: "Recorded Class", year: "2nd Year", subject: "OJT — Workplace Learning", teacher: "Nasih", teacherId: "STF-104", date: TODAY, link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", fileName: "OJT-Debugging-Session.mp4", desc: "Recorded walkthrough of debugging workplace project issues." }
  ]);

  await Quiz.create([
    {
      title: "Discrete Mathematics — Logic & Sets Test",
      subject: "Discrete Mathematics",
      year: "1st Year",
      teacher: "Anuprabha",
      teacherId: "STF-101",
      durationMins: 10,
      startTime: new Date(`${TODAY}T00:00:00+05:30`).toISOString(),
      endTime: new Date("2027-12-31T23:59:59+05:30").toISOString(),
      resultsPublished: false,
      date: TODAY,
      questions: [
        { type: "mcq", q: "Which logical connective represents 'AND'?", options: ["∨ (Disjunction)", "∧ (Conjunction)", "→ (Implication)", "¬ (Negation)"], answer: 1 },
        { type: "mcq", q: "If a set A has 3 elements, how many subsets does its power set P(A) have?", options: ["3", "6", "8", "9"], answer: 2 },
        { type: "text", q: "Explain the difference between a tautology and a contradiction with one example." }
      ]
    }
  ]);

  const counts = {
    users: users.length,
    students: students.length,
    attendance: await Attendance.countDocuments(),
    assignments: await Assignment.countDocuments(),
    exams: await ExamResult.countDocuments(),
    fees: await Fee.countDocuments(),
    events: await EventUpdate.countDocuments(),
    teachingLogs: await TeachingLog.countDocuments(),
    materials: await Material.countDocuments(),
    quizzes: await Quiz.countDocuments()
  };
  return { skipped: false, counts };
}

if (require.main === module) {
  (async () => {
    await connectDB();
    const res = await seedDatabase({ force: true });
    console.log("Seed completed:", res);
    await disconnectDB();
    process.exit(0);
  })().catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
