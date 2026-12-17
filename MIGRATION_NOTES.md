# Migration Notes (`syntax six` → `hillsinai-fullstack`)

## What Changed
- **Untouched Original**: All files in `syntax six/` (`index.html`, `dashboard.html`, `dashboard.js`, `backend/`, etc.) were left completely untouched.
- **React Frontend (`client/`)**:
  - Converted all public pages (`HomePage`, `AboutPage`, `CoursesPage`, `GalleryPage`, `UpdatesPage`) into React Router v6 routes while preserving the exact CSS (`#344535`, `#91AA86`), layouts, count-up stats, scroll reveals, orbital carousel, and preloader.
  - Replaced `localStorage` (`hillsinaiBcaPortalV11`) and `IndexedDB` (`hillsinai_media_db`) persistence in `dashboard.js` with live `axios` API calls to the Express/MongoDB backend. Only the JWT (`hillsinai_jwt_token`) and logged-in user summary (`hillsinai_user`) remain in `localStorage`.
  - Split the 3,200-line `dashboard.js` into modular React components (`OverviewPanel`, `StudentsPanel`, `StaffPanel`, `AttendancePanel`, `AssignmentsPanel`, `MaterialsPanel`, `QuizzesPanel`, `ExamsPanel`, `FeesPanel`, `EventsPanel`, `TeachingLogsPanel`, `TeacherProfilePanel`) plus shared `DataTable`, `Modal`, `Toast`, `KpiCard`, `ProtectedRoute`, `RoleRoute`, and `exportPdf`.

## What Was Added to `server/`
- **Study Materials (`Material` model + `materialController` + `uploadMiddleware`)**: Disk upload via `multer` into `/uploads` (100 MB limit) and HTTP Range-capable streaming/download endpoint (`GET /api/materials/:id/download`), replacing IndexedDB.
- **Proctored Quizzes (`Quiz` & `QuizAttempt` models + `quizController`)**: Create, list, start, live malpractice flagging (`POST /api/quizzes/:id/malpractice`), submit, teacher results + answer sheet view, and publish toggle.
- **Teacher Profile & Date-Based Staff Attendance (`StaffAttendance` model)**: `GET /api/staff/profile/me` and `POST /api/staff/attendance`.
- **Semester Fee Publishing**: Added `year` & `semester` fields to `Fee` and `POST /api/fees/publish-semester` for batch semester fee publishing without duplicates.
- **RBAC & Dev Resilience**: Added `coordinator`, `sro`, `finance`, `media` roles alongside `admin`, `teacher`, `faculty`, `student`; added `mongodb-memory-server` auto-fallback & auto-seed when `MONGO_URI` is missing/placeholder.

## Feature Checklist Verification
- [x] Role-based login & sidebar filtering (`admin`, `coordinator`, `sro`, `finance`, `media`, `teacher`, `faculty`, `student`)
- [x] Overview KPIs & recent events/assignments/teaching logs
- [x] Student directory CRUD + PDF export
- [x] Staff/teacher registration, subject/year assignment, date-based attendance & PDF export
- [x] Hourly timetable attendance, weekly timetable modal, student ring/subject bars & leave reasons
- [x] Assignments CRUD + student submission + submissions viewer
- [x] Study materials, notes & recorded video upload/streaming/download
- [x] PDF auto-generated quiz questions + proctored exam (tab/blur/back malpractice) + answer sheet review
- [x] Exams internal (0–30) & semester (0–70) marks with auto-grade & publish toggle
- [x] Fees grouped per student with previous unpaid balance, Mark Paid & Publish Semester Fee
- [x] Events/updates management & student registration
- [x] Daily teaching logs & Admin review
- [x] Teacher profile, attendance history & performance metrics
