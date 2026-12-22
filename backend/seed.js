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
      const existingIssuer = await User.findOne({ campusId: "hillsinai_issue" });
      if (!existingIssuer) {
        await User.create({
          name: "Hillsinai Certificate Issuer",
          email: "issuer@hillsinai.com",
          campusId: "hillsinai_issue",
          password: process.env.ISSUER_INITIAL_PASSWORD || "hill.issue",
          role: "issuer",
          mustChangePassword: false
        });
      }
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
    { name: "Hillsinai Certificate Issuer", email: "issuer@hillsinai.com", campusId: "hillsinai_issue", password: process.env.ISSUER_INITIAL_PASSWORD || "hill.issue", role: "issuer", mustChangePassword: false },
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
