require("dotenv").config();
const { connectDB, disconnectDB } = require("../config/db");
const Assignment = require("../models/Assignment");
const ExamResult = require("../models/ExamResult");
const Material = require("../models/Material");
const TeachingLog = require("../models/TeachingLog");
const Quiz = require("../models/Quiz");

/**
 * Removes ONLY the exact sample/dummy records originally inserted by seed.js.
 * Does NOT touch users, students, or any real records created by staff/admin.
 */
async function runCleanup() {
  await connectDB();

  const deletedAssignments = await Assignment.deleteMany({
    title: { $in: ["Programming & Software Eng. Lab", "Discrete Mathematics Problem Set"] }
  });

  const deletedMaterials = await Material.deleteMany({
    title: {
      $in: [
        "Discrete Math: Set Theory & Relations",
        "Modular Programming & SDLC Lecture Notes",
        "OJT Block 3: Debugging & Git Workflow"
      ]
    }
  });

  const deletedQuizzes = await Quiz.deleteMany({
    title: "Discrete Mathematics — Logic & Sets Test"
  });

  const deletedLogs = await TeachingLog.deleteMany({
    topic: { $in: ["Propositional Logic & Truth Tables", "Modular Functions & SDLC Phases"] }
  });

  const deletedExams = await ExamResult.deleteMany({
    studentId: { $in: ["HS-2026-101", "HS-2026-201"] },
    subject: { $in: ["Discrete Mathematics", "Programming & Software Eng. Foundations"] },
    internal: { $in: [26, 27, 28] },
    semester: { $in: [58, 61, 64] }
  });

  console.log("Dummy data cleanup complete:", {
    assignments: deletedAssignments.deletedCount,
    materials: deletedMaterials.deletedCount,
    quizzes: deletedQuizzes.deletedCount,
    teachingLogs: deletedLogs.deletedCount,
    exams: deletedExams.deletedCount
  });

  await disconnectDB();
}

runCleanup()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Cleanup failed:", err);
    process.exit(1);
  });
