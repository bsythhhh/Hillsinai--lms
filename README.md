# Hillsinai Finishing School & Smart Campus Portal (`hillsinai-fullstack`)

Full-stack React + Vite + Node.js + Express + MongoDB application converted from the original `syntax six` project.

## Folder Structure

```text
hillsinai-fullstack/
├── client/                  # React + Vite frontend (React Router v6 + Axios)
│   ├── public/images/       # Campus & programme images
│   ├── public/gimg/         # Orbital gallery photos
│   └── src/
│       ├── components/      # Preloader, ProtectedRoute, RoleRoute, Modal, Toast, DataTable, KpiCard
│       ├── context/         # AuthContext (JWT + 401 auto-logout)
│       ├── pages/           # HomePage, AboutPage, CoursesPage, GalleryPage, UpdatesPage
│       │   └── portal/      # LoginPage, PortalLayout & 12 Dashboard Panels
│       ├── services/        # Axios API client with JWT interceptor
│       ├── styles/          # Existing CSS preserved (home, about, course, gallery, dashboard)
│       └── utils/           # jsPDF table export utility
├── server/                  # Node.js + Express + Mongoose REST API
│   ├── config/db.js         # MongoDB connection with mongodb-memory-server dev fallback
│   ├── controllers/         # Auth, Student/Staff, Dashboard, Academic, Updates, Materials, Quizzes
│   ├── middleware/          # JWT protect/authorize, error handler, multer disk upload
│   ├── models/              # User, Student, Attendance, StaffAttendance, Assignment, ExamResult, Fee, LeaveReason, TeachingLog, EventUpdate, ContactMessage, Material, Quiz, QuizAttempt
│   ├── routes/              # REST API routes under /api
│   ├── scripts/smoke-test.js
│   ├── seed.js              # Idempotent database seeder
│   └── server.js
└── package.json             # Root scripts: dev, seed, build, smoke-test
```

## Setup & Running Locally

1. **Install dependencies** (from `hillsinai-fullstack/`):
   ```powershell
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
2. **Environment variables**:
   - Copy `server/.env.example` to `server/.env` (optional in development — if `MONGO_URI` is missing or a placeholder, `server.js` automatically falls back to `mongodb-memory-server` and auto-seeds sample data).
   - Copy `client/.env.example` to `client/.env` (optional — defaults to `/api` via Vite proxy).
3. **Seed the database**:
   ```powershell
   npm run seed
   ```
4. **Run both backend (`:5000`) and frontend (`:5173`)**:
   ```powershell
   npm run dev
   ```
5. **Run API smoke tests**:
   ```powershell
   npm run smoke-test
   ```

## Seeded Login Credentials

| Role | Identifier (Campus ID / Email) | Password |
| :--- | :--- | :--- |
| Admin | `Hillsinai` / `admin@hillsinai.com` | `hill.DBI` |
| Coordinator | `coordinator` / `coordinator@hillsinai.com` | `hill.coord` |
| SRO | `s.relation` / `sro@hillsinai.com` | `hill.student` |
| Finance | `finance` / `finance@hillsinai.com` | `hill.finance` |
| Media | `hillsmedia` / `media@hillsinai.com` | `hill.media` |
| Teacher (Anuprabha) | `STF-101` / `anuprabha@hillsinai.com` | `hill.teach` |
| Teacher (Nandana) | `STF-102` / `nandana@hillsinai.com` | `hill.teach` |
| Teacher (Sushina) | `STF-103` / `sushina@hillsinai.com` | `hill.teach` |
| Teacher (Nasih) | `STF-104` / `nasih@hillsinai.com` | `hill.teach` |
| Teacher (Shyamjith) | `STF-105` / `shyamjith@hillsinai.com` | `hill.teach` |
| Student (`HS-2026-101`..`301`) | `HS-2026-101` / `amina@hillsinai.com` | `DBI@2026` |

## API Endpoints (`/api`)

- **Health & Auth**: `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`
- **Dashboard**: `GET /api/dashboard/overview`
- **Students & Staff**: `GET/POST /api/students`, `PUT/DELETE /api/students/:id`, `GET/POST /api/staff`, `POST /api/staff/attendance`, `GET /api/staff/profile/me`, `PATCH /api/staff/:id/status`, `DELETE /api/staff/:id`
- **Attendance & Leaves**: `GET /api/attendance`, `GET /api/attendance/student/:studentId`, `POST /api/attendance/mark`, `GET/POST /api/leaves`, `PATCH /api/leaves/:id/approve`
- **Assignments**: `GET/POST /api/assignments`, `POST /api/assignments/:id/submit`, `DELETE /api/assignments/:id`
- **Study Materials**: `GET/POST /api/materials` (`multer` upload), `GET /api/materials/:id/download` (streaming + range support), `DELETE /api/materials/:id`
- **Quizzes & Proctoring**: `GET/POST /api/quizzes`, `POST /api/quizzes/:id/start`, `POST /api/quizzes/:id/malpractice`, `POST /api/quizzes/:id/submit`, `GET /api/quizzes/:id/results`, `PATCH /api/quizzes/:id/publish`, `DELETE /api/quizzes/:id`
- **Exams, Fees, Logs**: `GET/POST /api/exams`, `PUT/DELETE /api/exams/:id`, `GET/POST /api/fees`, `POST /api/fees/publish-semester`, `PUT/DELETE /api/fees/:id`, `GET/POST /api/teaching-logs`, `PATCH /api/teaching-logs/:id/review`, `DELETE /api/teaching-logs/:id`
- **Public Updates & Contact**: `GET/POST /api/updates`, `POST /api/updates/:id/register`, `DELETE /api/updates/:id`, `POST /api/contact`, `GET /api/contact`
