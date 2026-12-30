import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "https://hillsinai-backend.onrender.com/api";

export function resolveMediaUrl(url) {
  if (!url) return "";
  const str = String(url).trim();
  if (!str) return "";
  if (/^(https?:|data:|blob:)/i.test(str)) return str;
  if (str.startsWith("/api/") || str.startsWith("/uploads/")) {
    if (/^https?:\/\//i.test(API_BASE)) {
      try {
        const origin = new URL(API_BASE).origin;
        return `${origin}${str}`;
      } catch {
        return str;
      }
    }
    return str;
  }
  return str;
}

export function getNotificationStreamUrl(deviceId = "") {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("hillsinai_jwt_token") || "" : "";
  if (!token) return "";
  return `${API_BASE}/notifications/stream?token=${encodeURIComponent(token)}&deviceId=${encodeURIComponent(deviceId)}`;
}

const TIMEOUT_DEFAULT = 45000;
const TIMEOUT_AUTH = 50000;
const TIMEOUT_UPLOAD = 180000;

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: TIMEOUT_DEFAULT
});

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("hillsinai_jwt_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config;
    const isGet = (config?.method || "").toLowerCase() === "get";
    const isTimeoutOrNetwork =
      error?.code === "ECONNABORTED" ||
      /timeout/i.test(error?.message || "") ||
      (!error?.response && error?.request);

    if (isGet && isTimeoutOrNetwork && config && !config._retried) {
      config._retried = true;
      return apiClient.request(config);
    }

    if (error?.response?.status === 401 && typeof onUnauthorizedCallback === "function") {
      onUnauthorizedCallback();
    }

    let message = error?.response?.data?.message || error?.message || "Request failed";
    if (error?.code === "ECONNABORTED" || /timeout/i.test(message)) {
      message = "Server is taking longer than expected (it may be waking up). Please try again in a moment.";
    } else if (!error?.response && /network error/i.test(message)) {
      message = "Unable to reach the server. Please check your internet connection and try again.";
    }
    return Promise.reject(new Error(message));
  }
);

export const api = {
  health: () => apiClient.get("/health", { timeout: TIMEOUT_AUTH }).then((r) => r.data),
  login: (identifier, password) =>
    apiClient.post("/auth/login", { identifier, password }, { timeout: TIMEOUT_AUTH }).then((r) => r.data),
  me: () => apiClient.get("/auth/me", { timeout: TIMEOUT_AUTH }).then((r) => r.data),
  getOverview: () => apiClient.get("/dashboard/overview").then((r) => r.data),

  // Students
  getStudents: (params) => apiClient.get("/students", { params }).then((r) => r.data),
  createStudent: (payload) => apiClient.post("/students", payload).then((r) => r.data),
  updateStudent: (id, payload) => apiClient.put(`/students/${id}`, payload).then((r) => r.data),
  deleteStudent: (id) => apiClient.delete(`/students/${id}`).then((r) => r.data),

  // Staff & Teacher Profile
  getStaff: (params) => apiClient.get("/staff", { params }).then((r) => r.data),
  createStaff: (payload) => apiClient.post("/staff", payload).then((r) => r.data),
  updateStaff: (id, payload) => apiClient.put(`/staff/${id}`, payload).then((r) => r.data),
  markStaffAttendance: (date, entries) =>
    apiClient.post("/staff/attendance", { date, entries }).then((r) => r.data),
  toggleStaffStatus: (id) => apiClient.patch(`/staff/${id}/status`).then((r) => r.data),
  deleteStaff: (id) => apiClient.delete(`/staff/${id}`).then((r) => r.data),
  getMyTeacherProfile: () => apiClient.get("/staff/profile/me").then((r) => r.data),
  getSubstitutions: (params) => apiClient.get("/staff/substitutions", { params }).then((r) => r.data),
  assignSubstitution: (payload) => apiClient.post("/staff/substitutions", payload).then((r) => r.data),
  deleteSubstitution: (id) => apiClient.delete(`/staff/substitutions/${id}`).then((r) => r.data),

  // Attendance & Leaves
  getAttendance: (params) => apiClient.get("/attendance", { params }).then((r) => r.data),
  getStudentAttendanceSummary: (studentId) =>
    apiClient.get(`/attendance/student/${studentId}`).then((r) => r.data),
  markAttendance: (entries) => apiClient.post("/attendance/mark", { entries }).then((r) => r.data),
  getLeaves: (params) => apiClient.get("/leaves", { params }).then((r) => r.data),
  submitLeave: (payload) => apiClient.post("/leaves", payload).then((r) => r.data),
  approveLeave: (id) => apiClient.patch(`/leaves/${id}/approve`).then((r) => r.data),

  // Assignments
  getAssignments: (params) => apiClient.get("/assignments", { params }).then((r) => r.data),
  createAssignment: (payload, onUploadProgress) =>
    apiClient
      .post(
        "/assignments",
        payload,
        payload instanceof FormData ? { timeout: TIMEOUT_UPLOAD, onUploadProgress } : undefined
      )
      .then((r) => r.data),
  submitAssignment: (id, payload, onUploadProgress) =>
    apiClient
      .post(
        `/assignments/${id}/submit`,
        payload,
        payload instanceof FormData ? { timeout: TIMEOUT_UPLOAD, onUploadProgress } : undefined
      )
      .then((r) => r.data),
  evaluateAssignmentSubmission: (id, payload) =>
    apiClient.patch(`/assignments/${id}/evaluate`, payload).then((r) => r.data),
  deleteAssignment: (id) => apiClient.delete(`/assignments/${id}`).then((r) => r.data),

  // Materials (with multer multipart upload)
  getMaterials: (params) => apiClient.get("/materials", { params }).then((r) => r.data),
  createMaterial: (formData, onUploadProgress) =>
    apiClient
      .post("/materials", formData, { timeout: TIMEOUT_UPLOAD, onUploadProgress })
      .then((r) => r.data),
  downloadMaterialBlob: (id) =>
    apiClient.get(`/materials/${id}/download`, { responseType: "blob", timeout: TIMEOUT_UPLOAD }).then((r) => r.data),
  deleteMaterial: (id) => apiClient.delete(`/materials/${id}`).then((r) => r.data),

  // Quizzes & Proctoring
  getQuizzes: (params) => apiClient.get("/quizzes", { params }).then((r) => r.data),
  createQuiz: (payload) => apiClient.post("/quizzes", payload).then((r) => r.data),
  startQuiz: (id) => apiClient.post(`/quizzes/${id}/start`).then((r) => r.data),
  flagMalpractice: (id, reason) =>
    apiClient.post(`/quizzes/${id}/malpractice`, { reason }).then((r) => r.data),
  submitQuiz: (id, payload) => apiClient.post(`/quizzes/${id}/submit`, payload).then((r) => r.data),
  getQuizResults: (id) => apiClient.get(`/quizzes/${id}/results`).then((r) => r.data),
  togglePublishQuiz: (id) => apiClient.patch(`/quizzes/${id}/publish`).then((r) => r.data),
  deleteQuiz: (id) => apiClient.delete(`/quizzes/${id}`).then((r) => r.data),

  // Exams
  getExams: (params) => apiClient.get("/exams", { params }).then((r) => r.data),
  createExam: (payload) => apiClient.post("/exams", payload).then((r) => r.data),
  updateExam: (id, payload) => apiClient.put(`/exams/${id}`, payload).then((r) => r.data),
  deleteExam: (id) => apiClient.delete(`/exams/${id}`).then((r) => r.data),

  // Fees
  getFees: () => apiClient.get("/fees").then((r) => r.data),
  createFee: (payload) => apiClient.post("/fees", payload).then((r) => r.data),
  publishSemesterFee: (payload) =>
    apiClient.post("/fees/publish-semester", payload).then((r) => r.data),
  updateFee: (id, payload) => apiClient.put(`/fees/${id}`, payload).then((r) => r.data),
  deleteFee: (id) => apiClient.delete(`/fees/${id}`).then((r) => r.data),
  getHostelStudents: () => apiClient.get("/fees/hostel-students").then((r) => r.data),
  updateStudentHostel: (studentId, payload) =>
    apiClient.patch(`/fees/hostel-students/${encodeURIComponent(studentId)}`, payload).then((r) => r.data),
  publishHostelFee: (payload) => apiClient.post("/fees/publish-hostel", payload).then((r) => r.data),

  // Teaching Logs
  getTeachingLogs: (params) => apiClient.get("/teaching-logs", { params }).then((r) => r.data),
  createTeachingLog: (payload) => apiClient.post("/teaching-logs", payload).then((r) => r.data),
  reviewTeachingLog: (id) => apiClient.patch(`/teaching-logs/${id}/review`).then((r) => r.data),
  deleteTeachingLog: (id) => apiClient.delete(`/teaching-logs/${id}`).then((r) => r.data),

  // Live Classes & Notifications
  getLiveClasses: (params) => apiClient.get("/live-classes", { params }).then((r) => r.data),
  createLiveClass: (payload) => apiClient.post("/live-classes", payload).then((r) => r.data),
  deleteLiveClass: (id) => apiClient.delete(`/live-classes/${id}`).then((r) => r.data),
  getNotifications: () => apiClient.get("/notifications").then((r) => r.data),
  getVapidPublicKey: () => apiClient.get("/notifications/vapid-public-key").then((r) => r.data),
  subscribePush: (payload) =>
    apiClient
      .post("/notifications/subscribe", payload?.subscription ? payload : { subscription: payload })
      .then((r) => r.data),
  unsubscribePush: (endpoint, deviceId = "") =>
    apiClient.post("/notifications/unsubscribe", { endpoint, deviceId }).then((r) => r.data),
  getMyDevices: () => apiClient.get("/notifications/devices").then((r) => r.data),
  removeMyDevice: (id) => apiClient.delete(`/notifications/devices/${id}`).then((r) => r.data),
  sendAnnouncement: (payload) => apiClient.post("/notifications/announce", payload).then((r) => r.data),
  sendTestPush: () => apiClient.post("/notifications/test-push").then((r) => r.data),
  markNotificationRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllNotificationsRead: () => apiClient.patch("/notifications/read-all").then((r) => r.data),

  // Doubts & Performance Reviews
  getDoubts: () => apiClient.get("/doubts").then((r) => r.data),
  createDoubt: (payload) => apiClient.post("/doubts", payload).then((r) => r.data),
  answerDoubt: (id, answer) => apiClient.patch(`/doubts/${id}/answer`, { answer }).then((r) => r.data),
  deleteDoubt: (id) => apiClient.delete(`/doubts/${id}`).then((r) => r.data),
  getPerformanceReviews: (params) => apiClient.get("/performance", { params }).then((r) => r.data),
  createPerformanceReview: (payload) => apiClient.post("/performance", payload).then((r) => r.data),
  deletePerformanceReview: (id) => apiClient.delete(`/performance/${id}`).then((r) => r.data),
  sendTeacherAlert: (payload) => apiClient.post("/notifications/alert-teacher", payload).then((r) => r.data),

  // Holidays & Academic Calendar
  getHolidays: () => apiClient.get("/holidays").then((r) => r.data),
  createHoliday: (payload) => apiClient.post("/holidays", payload).then((r) => r.data),
  deleteHoliday: (id) => apiClient.delete(`/holidays/${id}`).then((r) => r.data),

  // Meetings
  getMeetings: () => apiClient.get("/meetings").then((r) => r.data),
  createMeeting: (payload) => apiClient.post("/meetings", payload).then((r) => r.data),
  deleteMeeting: (id) => apiClient.delete(`/meetings/${id}`).then((r) => r.data),

  // Updates & Contact
  getUpdates: () => apiClient.get("/updates").then((r) => r.data),
  createUpdate: (payload, onUploadProgress) =>
    payload instanceof FormData
      ? apiClient.post("/updates", payload, { timeout: TIMEOUT_UPLOAD, onUploadProgress }).then((r) => r.data)
      : apiClient.post("/updates", payload).then((r) => r.data),
  toggleEventRegistration: (id) => apiClient.post(`/updates/${id}/register`).then((r) => r.data),
  deleteUpdate: (id) => apiClient.delete(`/updates/${id}`).then((r) => r.data),
  getGalleryPhotos: () => apiClient.get("/gallery").then((r) => r.data),
  uploadGalleryPhoto: (formData, onUploadProgress) =>
    apiClient.post("/gallery", formData, { timeout: TIMEOUT_UPLOAD, onUploadProgress }).then((r) => r.data),
  deleteGalleryPhoto: (id) => apiClient.delete(`/gallery/${id}`).then((r) => r.data),
  submitContact: (payload) => apiClient.post("/contact", payload).then((r) => r.data),

  // AI Study & Teaching Assistants
  getStudentAiChats: () => apiClient.get("/ai/student/chats").then((r) => r.data),
  createStudentAiChat: (payload) => apiClient.post("/ai/student/chats", payload).then((r) => r.data),
  getStudentAiChat: (id) => apiClient.get(`/ai/student/chats/${id}`).then((r) => r.data),
  deleteStudentAiChat: (id) => apiClient.delete(`/ai/student/chats/${id}`).then((r) => r.data),
  sendStudentAiMessage: (payload) => apiClient.post("/ai/student/chat", payload).then((r) => r.data),
  getTeacherAiChats: () => apiClient.get("/ai/teacher/chats").then((r) => r.data),
  createTeacherAiChat: (payload) => apiClient.post("/ai/teacher/chats", payload).then((r) => r.data),
  getTeacherAiChat: (id) => apiClient.get(`/ai/teacher/chats/${id}`).then((r) => r.data),
  deleteTeacherAiChat: (id) => apiClient.delete(`/ai/teacher/chats/${id}`).then((r) => r.data),
  sendTeacherAiMessage: (payload) => apiClient.post("/ai/teacher/chat", payload).then((r) => r.data),

  // Smart Student & Teacher Performance Analytics
  getStudentAnalytics: () => apiClient.get("/analytics/student/me").then((r) => r.data),
  getStudentAiInsights: () => apiClient.post("/analytics/student/ai-insights").then((r) => r.data),
  getTeacherAnalytics: (params) => apiClient.get("/analytics/teacher/overview", { params }).then((r) => r.data),
  getTeacherStudentAnalytics: (studentId) => apiClient.get(`/analytics/teacher/student/${studentId}`).then((r) => r.data),
  getTeacherAiInsights: (payload) => apiClient.post("/analytics/teacher/ai-insights", payload).then((r) => r.data),

  // Teacher Flashcard Management & AI Flashcard Generator
  getTeacherFlashcardDecks: (params) => apiClient.get("/flashcards/teacher/decks", { params }).then((r) => r.data),
  createTeacherFlashcardDeck: (payload) => apiClient.post("/flashcards/teacher/decks", payload).then((r) => r.data),
  updateTeacherFlashcardDeck: (id, payload) => apiClient.put(`/flashcards/teacher/decks/${id}`, payload).then((r) => r.data),
  togglePublishFlashcardDeck: (id, status) => apiClient.patch(`/flashcards/teacher/decks/${id}/publish`, { status }).then((r) => r.data),
  deleteTeacherFlashcardDeck: (id) => apiClient.delete(`/flashcards/teacher/decks/${id}`).then((r) => r.data),
  generateAiFlashcards: (payload) => apiClient.post("/flashcards/teacher/ai-generate", payload, { timeout: 60000 }).then((r) => r.data),
  getStudentFlashcardDecks: (params) => apiClient.get("/flashcards/student/decks", { params }).then((r) => r.data),
  getStudentFlashcardDeck: (id) => apiClient.get(`/flashcards/student/decks/${id}`).then((r) => r.data),
  saveStudentFlashcardProgress: (id, payload) => apiClient.post(`/flashcards/student/decks/${id}/progress`, payload).then((r) => r.data),

  // Module Test Management, Student Submissions & Monitoring
  getTeacherModuleTests: (params) => apiClient.get("/module-tests/teacher", { params }).then((r) => r.data),
  createModuleTest: (formData, onUploadProgress) =>
    apiClient.post("/module-tests", formData, { timeout: TIMEOUT_UPLOAD, onUploadProgress }).then((r) => r.data),
  updateModuleTest: (id, formData, onUploadProgress) =>
    apiClient.put(`/module-tests/${id}`, formData, { timeout: TIMEOUT_UPLOAD, onUploadProgress }).then((r) => r.data),
  togglePublishModuleTest: (id, status) => apiClient.patch(`/module-tests/${id}/publish`, { status }).then((r) => r.data),
  deleteModuleTest: (id) => apiClient.delete(`/module-tests/${id}`).then((r) => r.data),
  getModuleTestSubmissions: (id) => apiClient.get(`/module-tests/${id}/submissions`).then((r) => r.data),
  reviewModuleTestSubmission: (id, studentId, payload) =>
    apiClient.patch(`/module-tests/${id}/submissions/${encodeURIComponent(studentId)}/review`, payload).then((r) => r.data),
  sendModuleTestReminders: (id) => apiClient.post(`/module-tests/${id}/remind`).then((r) => r.data),
  getStudentModuleTests: (params) => apiClient.get("/module-tests/student", { params }).then((r) => r.data),
  submitStudentModuleTest: (id, formData, onUploadProgress) =>
    apiClient.post(`/module-tests/${id}/submit`, formData, { timeout: TIMEOUT_UPLOAD, onUploadProgress }).then((r) => r.data),
  getModuleTestMonitoring: (params) => apiClient.get("/module-tests/monitor", { params }).then((r) => r.data),
  getModuleTestMonitoringDetails: (id) => apiClient.get(`/module-tests/${id}/monitor-details`).then((r) => r.data),
  getModuleTestQuestionPaperBlob: (id, download = false) =>
    apiClient
      .get(`/module-tests/${id}/question-paper${download ? "?download=1" : ""}`, { responseType: "blob", timeout: TIMEOUT_UPLOAD })
      .then((r) => r.data),
  getModuleTestSubmissionBlob: (id, studentId, download = false) =>
    apiClient
      .get(`/module-tests/${id}/submissions/${encodeURIComponent(studentId)}/pdf${download ? "?download=1" : ""}`, {
        responseType: "blob",
        timeout: TIMEOUT_UPLOAD
      })
      .then((r) => r.data),

  // Coding Playground & Subject-Restricted Teacher Coding Lab
  runCodingPlayground: (payload) => apiClient.post("/coding/run", payload, { timeout: 20000 }).then((r) => r.data),
  getCodingChallenges: () => apiClient.get("/coding/student/challenges").then((r) => r.data),
  runCodingChallenge: (id, payload) => apiClient.post(`/coding/student/challenges/${id}/run`, payload, { timeout: 25000 }).then((r) => r.data),
  getCodingProjects: () => apiClient.get("/coding/student/projects").then((r) => r.data),
  createCodingProject: (payload) => apiClient.post("/coding/student/projects", payload).then((r) => r.data),
  updateCodingProject: (id, payload) => apiClient.put(`/coding/student/projects/${id}`, payload).then((r) => r.data),
  deleteCodingProject: (id) => apiClient.delete(`/coding/student/projects/${id}`).then((r) => r.data),
  getStudentCodingAssignments: () => apiClient.get("/coding/student/assignments").then((r) => r.data),
  submitStudentCodingAssignment: (id, payload) =>
    apiClient.post(`/coding/student/assignments/${id}/submit`, payload, { timeout: 30000 }).then((r) => r.data),
  getTeacherCodingAssignments: (params) => apiClient.get("/coding/teacher/assignments", { params }).then((r) => r.data),
  createTeacherCodingAssignment: (payload) => apiClient.post("/coding/teacher/assignments", payload).then((r) => r.data),
  updateTeacherCodingAssignment: (id, payload) => apiClient.put(`/coding/teacher/assignments/${id}`, payload).then((r) => r.data),
  deleteTeacherCodingAssignment: (id) => apiClient.delete(`/coding/teacher/assignments/${id}`).then((r) => r.data),
  reviewCodingSubmission: (id, studentId, payload) =>
    apiClient.patch(`/coding/teacher/assignments/${id}/submissions/${encodeURIComponent(studentId)}/review`, payload).then((r) => r.data),

  // Certificate Issuing Portal, Coordinator Approval, Student Certificates & Public QR Verification
  issuerLogin: (username, password) =>
    apiClient.post("/certificates/issuer/login", { username, password }, { timeout: TIMEOUT_AUTH }).then((r) => r.data),
  issuerChangePassword: (payload) =>
    apiClient.post("/certificates/issuer/change-password", payload).then((r) => r.data),
  issuerSearchStudents: (q = "", year = "", recipientRole = "student") =>
    apiClient.get("/certificates/issuer/students", { params: { q, year, recipientRole } }).then((r) => r.data),
  issuerListPrograms: () =>
    apiClient.get("/certificates/issuer/programs").then((r) => r.data),
  issuerCreateProgram: (payload) =>
    apiClient.post("/certificates/issuer/programs", payload).then((r) => r.data),
  issuerDeleteProgram: (id) =>
    apiClient.delete(`/certificates/issuer/programs/${id}`).then((r) => r.data),
  issuerListCertificates: (status = "all") =>
    apiClient.get("/certificates/issuer/list", { params: { status } }).then((r) => r.data),
  issuerCreateCertificate: (payload) =>
    apiClient.post("/certificates/issuer/create", payload).then((r) => r.data),
  issuerUpdateCertificate: (id, payload) =>
    apiClient.put(`/certificates/issuer/${id}`, payload).then((r) => r.data),
  issuerDeleteCertificate: (id) =>
    apiClient.delete(`/certificates/issuer/${id}`).then((r) => r.data),
  issuerSubmitCertificate: (id) =>
    apiClient.post(`/certificates/issuer/${id}/submit`).then((r) => r.data),
  issuerPublishCertificate: (id) =>
    apiClient.post(`/certificates/issuer/${id}/publish`).then((r) => r.data),
  coordinatorListCertificates: () =>
    apiClient.get("/certificates/coordinator/list").then((r) => r.data),
  coordinatorApproveCertificate: (id, autoPublish = true) =>
    apiClient.post(`/certificates/coordinator/${id}/approve`, { autoPublish }).then((r) => r.data),
  coordinatorRejectCertificate: (id, remarks) =>
    apiClient.post(`/certificates/coordinator/${id}/reject`, { remarks }).then((r) => r.data),
  coordinatorRequestCertificateChanges: (id, remarks) =>
    apiClient.post(`/certificates/coordinator/${id}/request-changes`, { remarks }).then((r) => r.data),
  coordinatorDeleteCertificate: (id) =>
    apiClient.delete(`/certificates/coordinator/${id}`).then((r) => r.data),
  adminRevokeCertificate: (id, reason = "") =>
    apiClient.post(`/certificates/admin/${id}/revoke`, { reason }).then((r) => r.data),
  studentListCertificates: () =>
    apiClient.get("/certificates/student/mine").then((r) => r.data),
  studentDeleteCertificate: (id) =>
    apiClient.delete(`/certificates/student/${id}`).then((r) => r.data),
  getCertificatePdfBlob: (id, download = false) =>
    apiClient
      .get(`/certificates/${id}/pdf${download ? "?download=1" : ""}`, { responseType: "blob", timeout: TIMEOUT_UPLOAD })
      .then((r) => r.data),
  verifyCertificatePublic: (certificateId) =>
    apiClient.get(`/certificates/verify/${encodeURIComponent(certificateId)}`).then((r) => r.data),

  // Internship & Placement (Coordinator + Student)
  coordinatorListPlacements: () =>
    apiClient.get("/placements/coordinator/opportunities").then((r) => r.data),
  coordinatorCreatePlacement: (payload) =>
    apiClient.post("/placements/coordinator/opportunities", payload).then((r) => r.data),
  coordinatorUpdatePlacement: (id, payload) =>
    apiClient.put(`/placements/coordinator/opportunities/${id}`, payload).then((r) => r.data),
  coordinatorTogglePlacementPublish: (id, status) =>
    apiClient.patch(`/placements/coordinator/opportunities/${id}/publish`, { status }).then((r) => r.data),
  coordinatorDeletePlacement: (id) =>
    apiClient.delete(`/placements/coordinator/opportunities/${id}`).then((r) => r.data),
  coordinatorListPlacementApplications: (params = {}) =>
    apiClient.get("/placements/coordinator/applications", { params }).then((r) => r.data),
  coordinatorUpdateApplicationStatus: (id, payload) =>
    apiClient.patch(`/placements/coordinator/applications/${id}/status`, payload).then((r) => r.data),
  coordinatorSharePlacementCvs: (payload) =>
    apiClient.post("/placements/coordinator/applications/share", payload).then((r) => r.data),
  coordinatorDeletePlacementApplication: (id) =>
    apiClient.delete(`/placements/coordinator/applications/${id}`).then((r) => r.data),
  coordinatorDeleteShareHistoryEntry: (id, index) =>
    apiClient.delete(`/placements/coordinator/applications/${id}/share/${index}`).then((r) => r.data),
  studentListPlacements: () =>
    apiClient.get("/placements/student/opportunities").then((r) => r.data),
  studentApplyPlacement: (id, formData) =>
    apiClient
      .post(`/placements/student/opportunities/${id}/apply`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: TIMEOUT_UPLOAD
      })
      .then((r) => r.data),
  studentListPlacementApplications: () =>
    apiClient.get("/placements/student/applications").then((r) => r.data),
  getPlacementCvBlob: (id, download = false) =>
    apiClient
      .get(`/placements/applications/${id}/cv${download ? "?download=1" : ""}`, {
        responseType: "blob",
        timeout: TIMEOUT_UPLOAD
      })
      .then((r) => r.data),

  // Student ID Card Management (SRO + Student + Public Verify)
  sroGetIdCardDashboard: (params = {}) =>
    apiClient.get("/id-cards/sro/dashboard", { params }).then((r) => r.data),
  sroUploadStudentPhoto: (studentId, formData) =>
    apiClient
      .post(`/id-cards/sro/photo/${encodeURIComponent(studentId)}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: TIMEOUT_UPLOAD
      })
      .then((r) => r.data),
  sroSaveIdCard: (payload) =>
    apiClient.post("/id-cards/sro/save", payload).then((r) => r.data),
  sroPublishIdCard: (studentId) =>
    apiClient.post(`/id-cards/sro/${encodeURIComponent(studentId)}/publish`).then((r) => r.data),
  sroUnpublishIdCard: (studentId) =>
    apiClient.post(`/id-cards/sro/${encodeURIComponent(studentId)}/unpublish`).then((r) => r.data),
  sroRevokeIdCard: (studentId, reason = "") =>
    apiClient.post(`/id-cards/sro/${encodeURIComponent(studentId)}/revoke`, { reason }).then((r) => r.data),
  sroReactivateIdCard: (studentId) =>
    apiClient.post(`/id-cards/sro/${encodeURIComponent(studentId)}/reactivate`).then((r) => r.data),
  sroBulkPublishIdCards: (studentIds, templateSettings = {}) =>
    apiClient.post("/id-cards/sro/bulk-publish", { studentIds, templateSettings }).then((r) => r.data),
  studentGetMyIdCard: () =>
    apiClient.get("/id-cards/student/mine").then((r) => r.data),
  getIdCardPdfBlob: (studentId, download = false) =>
    apiClient
      .get(`/id-cards/${encodeURIComponent(studentId)}/pdf${download ? "?download=1" : ""}`, {
        responseType: "blob",
        timeout: TIMEOUT_UPLOAD
      })
      .then((r) => r.data),
  verifyIdCardPublic: (cardCode) =>
    apiClient.get(`/id-cards/verify/${encodeURIComponent(cardCode)}`).then((r) => r.data)
};

export default apiClient;
