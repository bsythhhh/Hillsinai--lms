const Student = require("../models/Student");
const User = require("../models/User");
const Attendance = require("../models/Attendance");
const Assignment = require("../models/Assignment");
const Fee = require("../models/Fee");
const EventUpdate = require("../models/EventUpdate");
const TeachingLog = require("../models/TeachingLog");
const { getCollegeDayStatus, getLocalTodayDate } = require("../utils/academicCalendar");

const getDashboardOverview = async (req, res, next) => {
    try {
        const today = getLocalTodayDate();

        if (req.user.role === "student") {
            const studentYear = req.user.years?.[0] || "1st Year";
            const [activeAssignments, recentEvents, recentAssignments] = await Promise.all([
                Assignment.countDocuments({ year: studentYear }),
                EventUpdate.find().sort({ createdAt: -1 }).limit(3).lean(),
                Assignment.find({ year: studentYear }).sort({ createdAt: -1 }).limit(5).lean()
            ]);

            return res.json({
                success: true,
                data: {
                    kpis: {
                        activeAssignments,
                        studentYear
                    },
                    recentEvents,
                    recentAssignments,
                    teachingLogs: []
                }
            });
        }

        const dayStatus = await getCollegeDayStatus(today);

        const [
            totalStudents,
            totalTeachers,
            presentTeachers,
            todayAttendance,
            activeAssignments,
            pendingFeesCount,
            recentEvents,
            recentAssignments,
            teachingLogs
        ] = await Promise.all([
            Student.countDocuments(),
            User.countDocuments({ role: "teacher" }),
            User.countDocuments({ role: "teacher", staffStatus: "Present" }),
            Attendance.find({ date: today }).lean(),
            Assignment.countDocuments(),
            Fee.countDocuments({ status: "Pending" }),
            EventUpdate.find().sort({ createdAt: -1 }).limit(3).lean(),
            Assignment.find().sort({ createdAt: -1 }).limit(3).lean(),
            req.user.role === "admin" ? TeachingLog.find().sort({ createdAt: -1 }).limit(5).lean() : Promise.resolve([])
        ]);

        const presentToday = todayAttendance.filter((a) => a.status === "Present").length;
        const attendancePct = todayAttendance.length ? Math.round((presentToday / todayAttendance.length) * 100) : 0;

        res.json({
            success: true,
            data: {
                kpis: {
                    totalStudents,
                    totalTeachers,
                    presentTeachers: dayStatus.isLeave ? 0 : presentTeachers,
                    attendancePct,
                    activeAssignments,
                    pendingFeesCount
                },
                recentEvents,
                recentAssignments,
                teachingLogs
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { getDashboardOverview };
