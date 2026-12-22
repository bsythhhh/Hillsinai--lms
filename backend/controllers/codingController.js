const CodingProject = require("../models/CodingProject");
const CodingAssignment = require("../models/CodingAssignment");
const Student = require("../models/Student");
const { canTeacherAccessYear } = require("../utils/teacherScope");
const { canTeacherAccessCodingLab, getTeacherCodingSubjects } = require("../utils/codingScope");
const { runCodeIsolated, evaluateAgainstTestCases } = require("../utils/codeExecutor");
const { createNotification } = require("../utils/notify");

const PRACTICE_CHALLENGES = [
  {
    id: "hello-world",
    title: "Print Hello World",
    language: "python",
    difficulty: "Easy",
    description: "Write a Python program that prints 'Hello, Hillsinai!' to the console.",
    starterCode: 'print("Hello, Hillsinai!")\n',
    sampleInput: "",
    expectedOutput: "Hello, Hillsinai!",
    testCases: [{ input: "", expectedOutput: "Hello, Hillsinai!", isHidden: false }]
  },
  {
    id: "even-odd",
    title: "Check Even or Odd Number",
    language: "python",
    difficulty: "Easy",
    description: "Read an integer from input and print 'Even' if divisible by 2, otherwise print 'Odd'.",
    starterCode: 'n = int(input())\nprint("Even" if n % 2 == 0 else "Odd")\n',
    sampleInput: "7",
    expectedOutput: "Odd",
    testCases: [
      { input: "7", expectedOutput: "Odd", isHidden: false },
      { input: "12", expectedOutput: "Even", isHidden: false }
    ]
  },
  {
    id: "largest-number",
    title: "Find the Largest of Three Numbers",
    language: "python",
    difficulty: "Easy",
    description: "Read three space-separated integers and print the largest one.",
    starterCode: "nums = list(map(int, input().split()))\nprint(max(nums))\n",
    sampleInput: "14 42 29",
    expectedOutput: "42",
    testCases: [{ input: "14 42 29", expectedOutput: "42", isHidden: false }]
  },
  {
    id: "reverse-string",
    title: "Reverse a String",
    language: "javascript",
    difficulty: "Easy",
    description: "Read a word using input() and print its reversed version using console.log().",
    starterCode: 'const s = input().trim();\nconsole.log(s.split("").reverse().join(""));\n',
    sampleInput: "hillsinai",
    expectedOutput: "ianisllih",
    testCases: [{ input: "hillsinai", expectedOutput: "ianisllih", isHidden: false }]
  },
  {
    id: "simple-calculator",
    title: "Simple Calculator",
    language: "javascript",
    difficulty: "Medium",
    description: "Read two numbers and an operator (+, -, *, /) on separate lines and print the result.",
    starterCode: 'const a = Number(input());\nconst b = Number(input());\nconst op = input().trim();\nif (op === "+") console.log(a + b);\nelse if (op === "-") console.log(a - b);\nelse if (op === "*") console.log(a * b);\nelse if (op === "/") console.log(b !== 0 ? a / b : "Error");\n',
    sampleInput: "10\n5\n*",
    expectedOutput: "50",
    testCases: [{ input: "10\n5\n*", expectedOutput: "50", isHidden: false }]
  },
  {
    id: "html-registration",
    title: "HTML Registration Form",
    language: "web",
    difficulty: "Easy",
    description: "Design a clean student registration form with Name, Email, Course select, and a Submit button.",
    starterHtml: '<form class="card">\n  <h2>Student Registration</h2>\n  <input type="text" placeholder="Full Name" required />\n  <input type="email" placeholder="Email Address" required />\n  <button type="submit">Register</button>\n</form>',
    starterCss: 'body { font-family: sans-serif; padding: 20px; background: #f6f8f4; }\n.card { max-width: 340px; margin: auto; background: #fff; padding: 18px; border-radius: 12px; display: flex; flex-direction: column; gap: 10px; }\ninput, button { padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1; }\nbutton { background: #344535; color: #fff; border: none; cursor: pointer; }',
    starterJs: 'document.querySelector("form")?.addEventListener("submit", (e) => { e.preventDefault(); alert("Registered!"); });',
    sampleInput: "",
    expectedOutput: "Interactive Registration Form",
    testCases: []
  },
  {
    id: "responsive-webpage",
    title: "Responsive Campus Card Webpage",
    language: "web",
    difficulty: "Medium",
    description: "Build a responsive 2-column card layout that stacks cleanly on mobile screens.",
    starterHtml: '<div class="grid">\n  <div class="box"><h3>Module 1</h3><p>HTML & CSS</p></div>\n  <div class="box"><h3>Module 2</h3><p>JavaScript</p></div>\n</div>',
    starterCss: '.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; font-family: sans-serif; }\n.box { padding: 16px; border-radius: 12px; background: #dfe9db; color: #1b261d; }',
    starterJs: "",
    sampleInput: "",
    expectedOutput: "Responsive Grid Layout",
    testCases: []
  }
];

// Rate limiter for code execution (30 runs / minute per user)
const execRateMap = new Map();
function checkExecRateLimit(userId) {
  const key = String(userId);
  const now = Date.now();
  const entry = execRateMap.get(key) || { count: 0, resetAt: now + 60000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60000;
  }
  entry.count += 1;
  execRateMap.set(key, entry);
  return entry.count <= 30;
}

// ---------- SHARED ISOLATED CODE RUNNER ----------
async function runPlaygroundCode(req, res, next) {
  try {
    if (!checkExecRateLimit(req.user._id)) {
      return res.status(429).json({ success: false, message: "Too many code runs. Please wait a minute." });
    }
    const { language = "python", code = "", stdin = "" } = req.body || {};
    if (!["python", "javascript"].includes(language)) {
      return res.status(400).json({ success: false, message: "Server runner supports python or javascript" });
    }
    if (String(code).length > 30000) {
      return res.status(400).json({ success: false, message: "Code size limit exceeded (30 KB)" });
    }
    const result = await runCodeIsolated({ language, code, stdin });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

// ---------- STUDENT PLAYGROUND PROJECTS & CHALLENGES ----------
function getPracticeChallenges(_req, res) {
  res.json({ success: true, data: PRACTICE_CHALLENGES });
}

async function runPracticeChallenge(req, res, next) {
  try {
    if (!checkExecRateLimit(req.user._id)) {
      return res.status(429).json({ success: false, message: "Too many code runs. Please wait a minute." });
    }
    const ch = PRACTICE_CHALLENGES.find((c) => c.id === req.params.id);
    if (!ch) return res.status(404).json({ success: false, message: "Challenge not found" });
    const { code = "" } = req.body || {};
    const evalRes = await evaluateAgainstTestCases({
      language: ch.language,
      code,
      testCases: ch.testCases,
      maxMarks: 10
    });
    res.json({ success: true, data: evalRes });
  } catch (error) {
    next(error);
  }
}

async function getStudentProjects(req, res, next) {
  try {
    const projects = await CodingProject.find({ userId: req.user._id }).sort({ updatedAt: -1 }).lean();
    res.json({ success: true, count: projects.length, data: projects });
  } catch (error) {
    next(error);
  }
}

async function createStudentProject(req, res, next) {
  try {
    const { title, language = "python", htmlCode = "", cssCode = "", jsCode = "", pythonCode = "", lastOutput = "", lastError = "" } = req.body || {};
    if (!String(title || "").trim()) {
      return res.status(400).json({ success: false, message: "Project title is required" });
    }
    const project = await CodingProject.create({
      userId: req.user._id,
      studentId: req.user.studentId || req.user.campusId || "",
      title: String(title).trim().slice(0, 100),
      language: ["web", "javascript", "python"].includes(language) ? language : "python",
      htmlCode: String(htmlCode || ""),
      cssCode: String(cssCode || ""),
      jsCode: String(jsCode || ""),
      pythonCode: String(pythonCode || ""),
      lastOutput: String(lastOutput || ""),
      lastError: String(lastError || ""),
      lastRunAt: lastOutput || lastError ? new Date() : null
    });
    res.status(201).json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
}

async function updateStudentProject(req, res, next) {
  try {
    const project = await CodingProject.findOne({ _id: req.params.id, userId: req.user._id });
    if (!project) return res.status(404).json({ success: false, message: "Coding project not found" });

    const { title, language, htmlCode, cssCode, jsCode, pythonCode, lastOutput, lastError } = req.body || {};
    if (title !== undefined) project.title = String(title).trim() || project.title;
    if (["web", "javascript", "python"].includes(language)) project.language = language;
    if (htmlCode !== undefined) project.htmlCode = String(htmlCode);
    if (cssCode !== undefined) project.cssCode = String(cssCode);
    if (jsCode !== undefined) project.jsCode = String(jsCode);
    if (pythonCode !== undefined) project.pythonCode = String(pythonCode);
    if (lastOutput !== undefined) project.lastOutput = String(lastOutput);
    if (lastError !== undefined) project.lastError = String(lastError);
    if (lastOutput !== undefined || lastError !== undefined) project.lastRunAt = new Date();

    await project.save();
    res.json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
}

async function deleteStudentProject(req, res, next) {
  try {
    const deleted = await CodingProject.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) return res.status(404).json({ success: false, message: "Coding project not found" });
    res.json({ success: true, message: "Project deleted" });
  } catch (error) {
    next(error);
  }
}

// ---------- STUDENT CODING ASSIGNMENTS ----------
async function getStudentCodingAssignments(req, res, next) {
  try {
    const studentId = req.user.studentId || req.user.campusId;
    const studentYear = req.user.years?.[0] || "1st Year";
    const list = await CodingAssignment.find({ status: "published", year: studentYear })
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean();

    const safe = list.map((a) => {
      const sub = (a.submissions || []).find((s) => s.studentId === studentId) || null;
      return {
        _id: a._id,
        title: a.title,
        subject: a.subject,
        year: a.year,
        language: a.language,
        difficulty: a.difficulty,
        instructions: a.instructions,
        sampleInput: a.sampleInput,
        sampleOutput: a.sampleOutput,
        starterCode: a.starterCode,
        starterHtml: a.starterHtml,
        starterCss: a.starterCss,
        starterJs: a.starterJs,
        maxMarks: a.maxMarks,
        deadline: a.deadline,
        teacherName: a.teacherName,
        // Never expose hidden test cases
        publicTestCases: (a.testCases || []).filter((tc) => !tc.isHidden),
        totalTestCases: (a.testCases || []).length,
        mySubmission: sub
      };
    });
    res.json({ success: true, count: safe.length, data: safe });
  } catch (error) {
    next(error);
  }
}

async function submitStudentCodingAssignment(req, res, next) {
  try {
    const assignment = await CodingAssignment.findById(req.params.id);
    if (!assignment || assignment.status !== "published") {
      return res.status(404).json({ success: false, message: "Published coding assignment not found" });
    }
    const studentId = req.user.studentId || req.user.campusId;
    const studentYear = req.user.years?.[0] || "1st Year";
    if (assignment.year !== studentYear) {
      return res.status(403).json({ success: false, message: "This coding assignment is not assigned to your class." });
    }

    const { code = "", htmlCode = "", cssCode = "", jsCode = "" } = req.body || {};
    let evalResult = {
      resultStatus: "Pending Review",
      passedCount: 0,
      failedCount: 0,
      totalCases: 0,
      executionTimeMs: 0,
      stdout: "",
      stderr: "",
      autoMarks: assignment.maxMarks
    };

    if (assignment.language !== "web") {
      evalResult = await evaluateAgainstTestCases({
        language: assignment.language,
        code,
        testCases: assignment.testCases || [],
        maxMarks: assignment.maxMarks
      });
    }

    const subPayload = {
      studentId,
      studentName: req.user.name,
      language: assignment.language,
      code: String(code || ""),
      htmlCode: String(htmlCode || ""),
      cssCode: String(cssCode || ""),
      jsCode: String(jsCode || ""),
      resultStatus: evalResult.resultStatus,
      passedCount: evalResult.passedCount,
      failedCount: evalResult.failedCount,
      totalCases: evalResult.totalCases,
      executionTimeMs: evalResult.executionTimeMs,
      stdout: evalResult.stdout,
      stderr: evalResult.stderr,
      autoMarks: evalResult.autoMarks,
      submittedAt: new Date()
    };

    const idx = (assignment.submissions || []).findIndex((s) => s.studentId === studentId);
    if (idx >= 0) {
      const prevMarks = assignment.submissions[idx].marks;
      const prevFeedback = assignment.submissions[idx].feedback;
      assignment.submissions[idx] = { ...subPayload, marks: prevMarks, feedback: prevFeedback };
    } else {
      assignment.submissions.push(subPayload);
    }
    await assignment.save();

    await createNotification({
      title: `Coding Submission: ${assignment.title}`,
      message: `${req.user.name} (${studentId}) submitted ${assignment.subject} code (${subPayload.resultStatus}).`,
      category: "assignment",
      targetRoles: ["teacher"],
      targetTeacherId: assignment.teacherCampusId || "",
      targetYear: assignment.year,
      targetSubject: assignment.subject,
      sourceId: assignment._id,
      linkTab: "coding-lab",
      createdByName: req.user.name
    });

    res.json({ success: true, data: subPayload, caseResults: evalResult.caseResults || [] });
  } catch (error) {
    next(error);
  }
}

// ---------- TEACHER CODING LAB MANAGEMENT (RESTRICTED TO PSEF & OJT) ----------
function getTeacherCodingEligibility(req, res) {
  const eligibleSubjects = getTeacherCodingSubjects(req.user);
  res.json({
    success: true,
    eligible: eligibleSubjects.length > 0,
    eligibleSubjects
  });
}

async function getTeacherCodingAssignments(req, res, next) {
  try {
    const eligibleSubjects = getTeacherCodingSubjects(req.user);
    if (!eligibleSubjects.length) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Coding Lab Management is restricted to Programming & Software Eng. Foundations and OJT faculty."
      });
    }

    const { subject = "all", year = "all" } = req.query;
    if (subject !== "all" && !canTeacherAccessCodingLab(req.user, subject)) {
      return res.status(403).json({ success: false, message: "Unauthorized coding subject" });
    }

    const query = {
      teacherId: req.user._id,
      subject: subject !== "all" ? subject : { $in: eligibleSubjects }
    };
    if (year !== "all") query.year = year;

    const list = await CodingAssignment.find(query).sort({ createdAt: -1 }).lean();
    const enriched = await Promise.all(
      list.map(async (a) => {
        const totalStudents = await Student.countDocuments({ year: a.year });
        return {
          ...a,
          stats: {
            totalStudents,
            submittedCount: (a.submissions || []).length,
            acceptedCount: (a.submissions || []).filter((s) => s.resultStatus === "Accepted").length
          }
        };
      })
    );
    res.json({ success: true, count: enriched.length, data: enriched, eligibleSubjects });
  } catch (error) {
    next(error);
  }
}

async function createTeacherCodingAssignment(req, res, next) {
  try {
    const {
      title,
      subject,
      year,
      language = "python",
      difficulty = "Easy",
      instructions,
      sampleInput = "",
      sampleOutput = "",
      starterCode = "",
      starterHtml = "",
      starterCss = "",
      starterJs = "",
      testCases = [],
      maxMarks = 20,
      deadline,
      status = "draft"
    } = req.body || {};

    if (!canTeacherAccessCodingLab(req.user, subject) || !canTeacherAccessYear(req.user, year)) {
      return res.status(403).json({
        success: false,
        message: "You can only create coding assignments for your assigned PSEF or OJT subjects and classes."
      });
    }

    if (!String(title || "").trim() || !String(instructions || "").trim() || !deadline) {
      return res.status(400).json({ success: false, message: "Title, instructions, and deadline are required" });
    }

    const cleanCases = Array.isArray(testCases)
      ? testCases
          .filter((tc) => tc && String(tc.expectedOutput || "").trim() !== "")
          .map((tc) => ({
            input: String(tc.input || ""),
            expectedOutput: String(tc.expectedOutput || ""),
            isHidden: Boolean(tc.isHidden)
          }))
      : [];

    const safeStatus = status === "published" ? "published" : "draft";
    const doc = await CodingAssignment.create({
      title: String(title).trim(),
      subject: String(subject).trim(),
      year: String(year).trim(),
      language: ["python", "javascript", "web"].includes(language) ? language : "python",
      difficulty: ["Easy", "Medium", "Hard"].includes(difficulty) ? difficulty : "Easy",
      instructions: String(instructions).trim(),
      sampleInput: String(sampleInput || ""),
      sampleOutput: String(sampleOutput || ""),
      starterCode: String(starterCode || ""),
      starterHtml: String(starterHtml || ""),
      starterCss: String(starterCss || ""),
      starterJs: String(starterJs || ""),
      testCases: cleanCases,
      maxMarks: Number(maxMarks) || 20,
      deadline: String(deadline).trim(),
      status: safeStatus,
      teacherId: req.user._id,
      teacherCampusId: req.user.campusId || "",
      teacherName: req.user.name,
      publishedAt: safeStatus === "published" ? new Date() : null
    });

    if (safeStatus === "published") {
      await createNotification({
        title: `New Coding Challenge: ${doc.title}`,
        message: `${doc.teacherName} published a ${doc.language.toUpperCase()} coding assignment for ${doc.subject} (${doc.year}).`,
        category: "assignment",
        targetRoles: ["student"],
        targetYear: doc.year,
        sourceId: doc._id,
        linkTab: "coding-playground",
        createdByName: req.user.name
      });
    }

    res.status(201).json({ success: true, data: doc });
  } catch (error) {
    next(error);
  }
}

async function updateTeacherCodingAssignment(req, res, next) {
  try {
    const doc = await CodingAssignment.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: "Coding assignment not found" });
    if (String(doc.teacherId) !== String(req.user._id) || !canTeacherAccessCodingLab(req.user, doc.subject)) {
      return res.status(403).json({ success: false, message: "Unauthorized access to this coding assignment" });
    }

    const { title, language, difficulty, instructions, sampleInput, sampleOutput, starterCode, starterHtml, starterCss, starterJs, testCases, maxMarks, deadline, status } = req.body || {};
    if (title !== undefined) doc.title = String(title).trim() || doc.title;
    if (["python", "javascript", "web"].includes(language)) doc.language = language;
    if (["Easy", "Medium", "Hard"].includes(difficulty)) doc.difficulty = difficulty;
    if (instructions !== undefined) doc.instructions = String(instructions).trim() || doc.instructions;
    if (sampleInput !== undefined) doc.sampleInput = String(sampleInput);
    if (sampleOutput !== undefined) doc.sampleOutput = String(sampleOutput);
    if (starterCode !== undefined) doc.starterCode = String(starterCode);
    if (starterHtml !== undefined) doc.starterHtml = String(starterHtml);
    if (starterCss !== undefined) doc.starterCss = String(starterCss);
    if (starterJs !== undefined) doc.starterJs = String(starterJs);
    if (maxMarks !== undefined) doc.maxMarks = Number(maxMarks) || doc.maxMarks;
    if (deadline !== undefined) doc.deadline = String(deadline).trim() || doc.deadline;
    if (Array.isArray(testCases)) {
      doc.testCases = testCases
        .filter((tc) => tc && String(tc.expectedOutput || "").trim() !== "")
        .map((tc) => ({
          input: String(tc.input || ""),
          expectedOutput: String(tc.expectedOutput || ""),
          isHidden: Boolean(tc.isHidden)
        }));
    }

    const wasDraft = doc.status !== "published";
    if (status === "published" || status === "draft") {
      doc.status = status;
      doc.publishedAt = status === "published" ? doc.publishedAt || new Date() : null;
    }

    await doc.save();

    if (wasDraft && doc.status === "published") {
      await createNotification({
        title: `New Coding Challenge: ${doc.title}`,
        message: `${doc.teacherName} published a ${doc.language.toUpperCase()} coding assignment for ${doc.subject} (${doc.year}).`,
        category: "assignment",
        targetRoles: ["student"],
        targetYear: doc.year,
        sourceId: doc._id,
        linkTab: "coding-playground",
        createdByName: req.user.name
      });
    }

    res.json({ success: true, data: doc });
  } catch (error) {
    next(error);
  }
}

async function deleteTeacherCodingAssignment(req, res, next) {
  try {
    const doc = await CodingAssignment.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: "Coding assignment not found" });
    if (String(doc.teacherId) !== String(req.user._id) || !canTeacherAccessCodingLab(req.user, doc.subject)) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }
    await doc.deleteOne();
    res.json({ success: true, message: "Coding assignment deleted" });
  } catch (error) {
    next(error);
  }
}

async function reviewCodingSubmission(req, res, next) {
  try {
    const doc = await CodingAssignment.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: "Coding assignment not found" });
    if (String(doc.teacherId) !== String(req.user._id) || !canTeacherAccessCodingLab(req.user, doc.subject)) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const sub = (doc.submissions || []).find((s) => s.studentId === req.params.studentId);
    if (!sub) return res.status(404).json({ success: false, message: "Submission not found" });

    const { marks, feedback = "", resultStatus } = req.body || {};
    const allowedVerdicts = ["Correct Code", "Wrong Code", "Accepted", "Wrong Answer"];
    if (resultStatus && allowedVerdicts.includes(resultStatus)) {
      sub.resultStatus = resultStatus;
    }
    if (marks !== undefined && marks !== null && marks !== "") {
      const num = Number(marks);
      if (Number.isNaN(num) || num < 0 || num > doc.maxMarks) {
        return res.status(400).json({ success: false, message: `Marks must be between 0 and ${doc.maxMarks}` });
      }
      sub.marks = num;
    } else if (resultStatus === "Correct Code") {
      sub.marks = doc.maxMarks;
    } else if (resultStatus === "Wrong Code") {
      sub.marks = 0;
    }
    sub.feedback = String(feedback || "").trim();
    sub.reviewedAt = new Date();
    await doc.save();

    res.json({ success: true, data: sub });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  runPlaygroundCode,
  getPracticeChallenges,
  runPracticeChallenge,
  getStudentProjects,
  createStudentProject,
  updateStudentProject,
  deleteStudentProject,
  getStudentCodingAssignments,
  submitStudentCodingAssignment,
  getTeacherCodingEligibility,
  getTeacherCodingAssignments,
  createTeacherCodingAssignment,
  updateTeacherCodingAssignment,
  deleteTeacherCodingAssignment,
  reviewCodingSubmission
};
