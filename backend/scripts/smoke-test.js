process.env.JWT_SECRET = process.env.JWT_SECRET || "hillsinai_smoke_test_secret_dev";
process.env.NODE_ENV = process.env.NODE_ENV || "development";
process.env.PORT = process.env.SMOKE_PORT || "5055";

const http = require("http");
const { startServer } = require("../server");
const { disconnectDB } = require("../config/db");

const BASE = `http://127.0.0.1:${process.env.PORT}/api`;

async function req(method, path, { token, body, isForm } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload = body;
  if (body && !isForm) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

(async () => {
  let server;
  const results = [];
  const check = (name, expected, actual) => {
    const ok = Array.isArray(expected) ? expected.includes(actual) : expected === actual;
    results.push({ test: name, expected: String(expected), actual, result: ok ? "PASS" : "FAIL" });
    if (!ok) console.error(`FAIL [${name}]: expected ${expected}, got ${actual}`);
  };

  try {
    server = await startServer();

    // 1. Health check
    const health = await req("GET", "/health");
    check("GET /api/health", 200, health.status);

    // 2. Unauthenticated 401 checks
    const unauthStudents = await req("GET", "/students");
    check("Unauthenticated GET /students -> 401", 401, unauthStudents.status);
    const unauthOverview = await req("GET", "/dashboard/overview");
    check("Unauthenticated GET /dashboard/overview -> 401", 401, unauthOverview.status);

    // 3. Login all 4 core roles
    const loginAdmin = await req("POST", "/auth/login", { body: { identifier: "Hillsinai", password: "hill.DBI" } });
    check("Login admin -> 200", 200, loginAdmin.status);
    const adminToken = loginAdmin.json?.token;

    const loginTeacher = await req("POST", "/auth/login", { body: { identifier: "STF-101", password: "hill.teach" } });
    check("Login teacher (STF-101) -> 200", 200, loginTeacher.status);
    const teacherToken = loginTeacher.json?.token;

    const loginFaculty = await req("POST", "/auth/login", { body: { identifier: "faculty@hillsinai.com", password: "faculty2026" } });
    check("Login faculty -> 200", 200, loginFaculty.status);
    const facultyToken = loginFaculty.json?.token;

    const loginStudent = await req("POST", "/auth/login", { body: { identifier: "HS-2026-101", password: "DBI@2026" } });
    check("Login student (HS-2026-101) -> 200", 200, loginStudent.status);
    const studentToken = loginStudent.json?.token;

    // 4. Validation error 400 check
    const badLogin = await req("POST", "/auth/login", { body: { identifier: "" } });
    check("Validation error POST /auth/login -> 400", 400, badLogin.status);

    const badExam = await req("POST", "/exams", {
      token: teacherToken,
      body: { studentId: "HS-2026-101", subject: "Discrete Mathematics", internal: 99, semester: 60 }
    });
    check("Validation error POST /exams (internal > 30) -> 400", 400, badExam.status);

    // 5. Forbidden 403 checks
    const studentCreateStudent = await req("POST", "/students", {
      token: studentToken,
      body: { studentId: "HS-X", name: "X", year: "1st Year", gender: "Male", email: "x@hillsinai.com" }
    });
    check("Forbidden student POST /students -> 403", 403, studentCreateStudent.status);

    const teacherCreateFee = await req("POST", "/fees", {
      token: teacherToken,
      body: { studentId: "HS-2026-101", studentName: "Amina Farhana", amount: 1000, date: "2026-12-12" }
    });
    check("Forbidden teacher POST /fees -> 403", 403, teacherCreateFee.status);

    const facultyDeleteStaff = await req("DELETE", "/staff/000000000000000000000000", { token: facultyToken });
    check("Forbidden faculty DELETE /staff -> 403", 403, facultyDeleteStaff.status);

    // 6. Allowed 2xx checks across roles
    const ov = await req("GET", "/dashboard/overview", { token: adminToken });
    check("Admin GET /dashboard/overview -> 200", 200, ov.status);

    const createStu = await req("POST", "/students", {
      token: adminToken,
      body: { studentId: "HS-2026-999", name: "Smoke Test Student", year: "1st Year", gender: "Female", phone: "9999999999", email: "smoke@hillsinai.com" }
    });
    check("Admin POST /students -> 201", 201, createStu.status);
    const createdStuId = createStu.json?.data?._id;
    const delStu = await req("DELETE", `/students/${createdStuId}`, { token: adminToken });
    check("Admin DELETE /students/:id -> 200", 200, delStu.status);

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const markAtt = await req("POST", "/attendance/mark", {
      token: teacherToken,
      body: {
        entries: [{
          date: tomorrow,
          slotId: "slot1",
          time: "09:00-11:00",
          subject: "Discrete Mathematics",
          faculty: "Anuprabha",
          studentId: "HS-2026-101",
          year: "1st Year",
          status: "Present"
        }]
      }
    });
    check("Teacher POST /attendance/mark -> 200", 200, markAtt.status);

    const closedAtt = await req("POST", "/attendance/mark", {
      token: teacherToken,
      body: {
        entries: [{
          date: "2026-12-12",
          slotId: "slot1",
          time: "09:00-11:00",
          subject: "Discrete Mathematics",
          faculty: "Anuprabha",
          studentId: "HS-2026-101",
          year: "1st Year",
          status: "Present"
        }]
      }
    });
    check("Closed date POST /attendance/mark -> 400", 400, closedAtt.status);

    const tProfile = await req("GET", "/staff/profile/me", { token: teacherToken });
    check("Teacher GET /staff/profile/me -> 200", 200, tProfile.status);

    const feesGet = await req("GET", "/fees", { token: facultyToken });
    check("Faculty GET /fees -> 200", 200, feesGet.status);

    const quizzesGet = await req("GET", "/quizzes", { token: studentToken });
    check("Student GET /quizzes -> 200", 200, quizzesGet.status);
    const qId = quizzesGet.json?.data?.[0]?._id;
    if (qId) {
      const startQ = await req("POST", `/quizzes/${qId}/start`, { token: studentToken });
      check("Student POST /quizzes/:id/start -> 200", 200, startQ.status);
      const malQ = await req("POST", `/quizzes/${qId}/malpractice`, { token: studentToken, body: { reason: "Smoke test tab switch" } });
      check("Student POST /quizzes/:id/malpractice -> 200", 200, malQ.status);
      const subQ = await req("POST", `/quizzes/${qId}/submit`, {
        token: studentToken,
        body: { answers: [{ selectedIndex: 1 }, { selectedIndex: 2 }, { textAnswer: "Test" }], forcedExit: false }
      });
      check("Student POST /quizzes/:id/submit -> 200", 200, subQ.status);
    }

    const matsGet = await req("GET", "/materials", { token: studentToken });
    check("Student GET /materials -> 200", 200, matsGet.status);

    const contactPost = await req("POST", "/contact", {
      body: { name: "Test Visitor", email: "visitor@example.com", subject: "Admissions Inquiry", message: "Hello Hillsinai" }
    });
    check("Public POST /contact -> 201", 201, contactPost.status);

    const updatesGet = await req("GET", "/updates");
    check("Public GET /updates -> 200", 200, updatesGet.status);

    console.table(results);
    const failed = results.filter((r) => r.result === "FAIL");
    if (failed.length) process.exitCode = 1;
  } finally {
    if (server) server.close();
    await disconnectDB();
  }
})();
