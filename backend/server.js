require("dotenv").config();
if (process.env.NODE_ENV !== "production" && !process.env.JWT_SECRET) {
  process.env.JWT_SECRET = "hillsinai_dev_only_jwt_secret";
}
const express = require("express");
const cors = require("cors");
const path = require("path");
const { connectDB } = require("./config/db");
const { seedDatabase } = require("./seed");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

const authRoutes = require("./routes/authRoutes");
const studentRoutes = require("./routes/studentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const academicRoutes = require("./routes/academicRoutes");
const updatesRoutes = require("./routes/updatesRoutes");
const materialRoutes = require("./routes/materialRoutes");
const quizRoutes = require("./routes/quizRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const liveClassRoutes = require("./routes/liveClassRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const holidayRoutes = require("./routes/holidayRoutes");
const meetingRoutes = require("./routes/meetingRoutes");
const aiRoutes = require("./routes/aiRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const flashcardRoutes = require("./routes/flashcardRoutes");
const moduleTestRoutes = require("./routes/moduleTestRoutes");
const codingRoutes = require("./routes/codingRoutes");
const certificateRoutes = require("./routes/certificateRoutes");
const placementRoutes = require("./routes/placementRoutes");
const idCardRoutes = require("./routes/idCardRoutes");

const app = express();

const defaultOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "http://localhost:5501",
  "http://127.0.0.1:5501"
];

const envOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

const allowedOrigins = [
  ...new Set([...defaultOrigins, ...envOrigins])
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.error("Blocked CORS origin:", origin);
    return callback(new Error("CORS origin not allowed"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
}));

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

let dbReadyPromise = Promise.resolve();

app.get("/api/health", (_req, res) => {
  res.json({ success: true, message: "Hillsinai LMS API is running" });
});

app.use("/api", async (_req, _res, next) => {
  try {
    await dbReadyPromise;
    return next();
  } catch (err) {
    return next(err);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api", studentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", academicRoutes);
app.use("/api", updatesRoutes);
app.use("/api", materialRoutes);
app.use("/api", quizRoutes);
app.use("/api", notificationRoutes);
app.use("/api", liveClassRoutes);
app.use("/api", feedbackRoutes);
app.use("/api", holidayRoutes);
app.use("/api", meetingRoutes);
app.use("/api", aiRoutes);
app.use("/api", analyticsRoutes);
app.use("/api", flashcardRoutes);
app.use("/api", moduleTestRoutes);
app.use("/api", codingRoutes);
app.use("/api", certificateRoutes);
app.use("/api", placementRoutes);
app.use("/api", idCardRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  dbReadyPromise = (async () => {
    const dbInfo = await connectDB();
    const seedRes = await seedDatabase({ force: false });
    if (!seedRes?.skipped) {
      console.log(
        dbInfo?.isInMemory ? "Auto-seeded in-memory MongoDB:" : "Auto-seeded initial MongoDB accounts:",
        seedRes
      );
    }
    return dbInfo;
  })();

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://127.0.0.1:${PORT}`);
  });
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is already in use. Stop the other Node server running on port ${PORT} and restart.`);
      process.exit(1);
    }
    throw err;
  });

  if (require.main === module) {
    const { disconnectDB } = require("./config/db");
    const shutdown = async (signal) => {
      server.close(async () => {
        await disconnectDB().catch(() => {});
        if (signal === "SIGUSR2") {
          process.kill(process.pid, "SIGUSR2");
        } else {
          process.exit(0);
        }
      });
    };
    process.once("SIGINT", () => shutdown("SIGINT"));
    process.once("SIGTERM", () => shutdown("SIGTERM"));
    process.once("SIGUSR2", () => shutdown("SIGUSR2"));
  }

  await dbReadyPromise;
  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
