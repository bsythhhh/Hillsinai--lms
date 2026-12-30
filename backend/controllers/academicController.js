const Attendance = require("../models/Attendance");
const LeaveReason = require("../models/LeaveReason");
const Assignment = require("../models/Assignment");
const ExamResult = require("../models/ExamResult");
const Fee = require("../models/Fee");
const Student = require("../models/Student");
const TeachingLog = require("../models/TeachingLog");
const Substitution = require("../models/Substitution");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");
const { uploadBufferToPersistentStorage, deleteStoredMediaByUrl } = require("../utils/mediaStorage");

// ---------- ATTENDANCE ----------
const getAttendance = async (req, res, next) => {
    try {
        const { date, slotId, year, studentId } = req.query;
        const query = {};
        if (date) query.date = date;
        if (slotId) query.slotId = slotId;
        if (year && year !== "all") query.year = year;
        if (studentId) query.studentId = studentId;

        const records = await Attendance.find(query).sort({ date: -1, slotId: 1 });
        res.json({ success: true, count: records.length, data: records });
    } catch (error) {
        next(error);
    }
};

function isAttendanceClosedForDate(dateStr) {
    if (!dateStr) return false;
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (dateStr < today) return true;
    if (dateStr === today && now.getHours() >= 21) return true;
    return false;
}

const markAttendance = async (req, res, next) => {
    try {
        const { entries } = req.body; // [{ date, slotId, time, subject, faculty, studentId, year, status }]
        const closedEntry = (entries || []).find((e) => isAttendanceClosedForDate(e.date));
        if (closedEntry) {
            return res.status(400).json({
                success: false,
                message: `Attendance for ${closedEntry.date} is closed (daily cutoff is 9:00 PM). You cannot mark or edit attendance after 9:00 PM.`
            });
        }
        if (req.user.role === "teacher") {
            const first = entries[0];
            let isSubstitute = false;
            if (first) {
                const sub = await Substitution.findOne({
                    date: first.date,
                    year: first.year,
                    slotId: first.slotId,
                    substituteTeacherId: req.user.campusId
                });
                isSubstitute = Boolean(sub);
            }
            if (!isSubstitute) {
                const unauthorized = entries.find(
                    (e) => !canTeacherAccessSubject(req.user, e.subject) || !canTeacherAccessYear(req.user, e.year)
                );
                if (unauthorized) {
                    return res.status(403).json({
                        success: false,
                        message: `Not authorized to mark attendance for ${unauthorized.subject} (${unauthorized.year}).`
                    });
                }
            }
        }
        const ops = entries.map((entry) => ({
            updateOne: {
                filter: { date: entry.date, slotId: entry.slotId, studentId: entry.studentId },
                update: { $set: { ...entry, markedBy: req.user._id } },
                upsert: true
            }
        }));
        await Attendance.bulkWrite(ops);
        res.json({ success: true, message: "Attendance saved" });
    } catch (error) {
        next(error);
    }
};

const getStudentAttendanceSummary = async (req, res, next) => {
    try {
        const { studentId } = req.params;
        const records = await Attendance.find({ studentId }).sort({ date: -1, slotId: 1 });
        const present = records.filter((r) => r.status === "Present").length;
        const total = records.length;
        const overallPct = total ? Math.round((present / total) * 100) : 0;

        const subjectMap = {};
        records.forEach((r) => {
            if (!subjectMap[r.subject]) subjectMap[r.subject] = { present: 0, total: 0 };
            subjectMap[r.subject].total += 1;
            if (r.status === "Present") subjectMap[r.subject].present += 1;
        });

        const bySubject = Object.entries(subjectMap).map(([subject, s]) => ({
            subject,
            present: s.present,
            total: s.total,
            pct: s.total ? Math.round((s.present / s.total) * 100) : 0
        }));

        res.json({
            success: true,
            data: { present, absent: total - present, total, overallPct, bySubject, records }
        });
    } catch (error) {
        next(error);
    }
};

// ---------- LEAVE REASONS ----------
const getLeaveReasons = async (req, res, next) => {
    try {
        const { year, studentId } = req.query;
        const query = {};
        if (year && year !== "all") query.year = year;
        if (studentId) query.studentId = studentId;
        const leaves = await LeaveReason.find(query).sort({ createdAt: -1 });
        res.json({ success: true, data: leaves });
    } catch (error) {
        next(error);
    }
};

const submitLeaveReason = async (req, res, next) => {
    try {
        const leave = await LeaveReason.findOneAndUpdate(
            { studentId: req.body.studentId, date: req.body.date, slotId: req.body.slotId },
            { ...req.body, status: "Pending" },
            { new: true, upsert: true, runValidators: true }
        );
        res.status(201).json({ success: true, data: leave });
    } catch (error) {
        next(error);
    }
};

const approveLeaveReason = async (req, res, next) => {
    try {
        const leave = await LeaveReason.findByIdAndUpdate(req.params.id, { status: "Approved" }, { new: true });
        if (!leave) return res.status(404).json({ success: false, message: "Leave record not found" });
        res.json({ success: true, data: leave });
    } catch (error) {
        next(error);
    }
};

// ---------- ASSIGNMENTS ----------
const getAssignments = async (req, res, next) => {
    try {
        const { year } = req.query;
        const query = year && year !== "all" ? { year } : {};
        if (req.user.role === "student") {
            query.year = req.user.years?.[0] || "1st Year";
        }
        let list = await Assignment.find(query).sort({ createdAt: -1 });
        if (req.user.role === "teacher") {
            list = list.filter(
                (a) => canTeacherAccessSubject(req.user, a.subject) && canTeacherAccessYear(req.user, a.year)
            );
        }
        res.json({ success: true, data: list });
    } catch (error) {
        next(error);
    }
};

const createAssignment = async (req, res, next) => {
    try {
        if (req.user.role === "teacher") {
            if (!canTeacherAccessSubject(req.user, req.body.subject) || !canTeacherAccessYear(req.user, req.body.year)) {
                return res.status(403).json({
                    success: false,
                    message: "You can only assign tasks for your assigned subjects and years."
                });
            }
        }
        const payload = { ...req.body, teacher: req.body.teacher || req.user.name };
        if (req.file) {
            const uploaded = await uploadBufferToPersistentStorage(req.file);
            if (uploaded?.url) {
                payload.attachmentUrl = uploaded.url;
            }
            payload.attachmentName = req.file.originalname;
            payload.attachmentType = req.file.mimetype.startsWith("image/") ? "image" : "pdf";
        }
        const item = await Assignment.create(payload);
        await createNotification({
            title: `New Assignment: ${item.title}`,
            message: `${item.teacher} assigned "${item.title}" for ${item.subject} (${item.year}). Due ${item.dueDate}.`,
            category: "assignment",
            targetRoles: ["student"],
            targetYear: item.year,
            sourceId: item._id,
            expiresAt: item.dueDate,
            linkTab: "assignments",
            createdByName: req.user.name
        });
        res.status(201).json({ success: true, data: item });
    } catch (error) {
        next(error);
    }
};

const submitAssignment = async (req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });

        const studentId = req.user.studentId || req.user.campusId || req.body.studentId;
        const { studentName, file, pdfData, fileLink, note } = req.body;
        let fileUrl = "";
        let fileName = file || "";
        if (req.file) {
            const uploaded = await uploadBufferToPersistentStorage(req.file);
            if (uploaded?.url) fileUrl = uploaded.url;
            fileName = req.file.originalname || fileName || "submission.pdf";
        }
        if (!fileName) fileName = fileLink ? "Submitted Link" : "submission.pdf";

        assignment.submissions = assignment.submissions.filter((s) => s.studentId !== studentId);
        assignment.submissions.push({
            studentId,
            studentName: studentName || req.user.name,
            file: fileName,
            fileUrl,
            pdfData: pdfData || "",
            fileLink: fileLink || "",
            note: note || "",
            submittedAt: new Date().toISOString().slice(0, 10)
        });
        await assignment.save();
        res.json({ success: true, data: assignment });
    } catch (error) {
        next(error);
    }
};

const evaluateAssignmentSubmission = async (req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });

        const { studentId, grade, feedback } = req.body;
        const sub = assignment.submissions.find((s) => s.studentId === studentId);
        if (!sub) return res.status(404).json({ success: false, message: "Student submission not found" });

        sub.grade = String(grade || "").trim();
        sub.feedback = String(feedback || "").trim();
        sub.evaluatedAt = new Date().toISOString().slice(0, 10);
        await assignment.save();

        await createNotification({
            title: `Assignment Evaluated: ${assignment.title}`,
            message: `${req.user.name} evaluated your submission (${sub.grade || "Reviewed"})${sub.feedback ? `: ${sub.feedback}` : "."}`,
            category: "assignment",
            targetRoles: ["student"],
            targetStudentId: studentId,
            targetYear: assignment.year,
            sourceId: assignment._id,
            linkTab: "assignments",
            createdByName: req.user.name
        });

        res.json({ success: true, data: assignment });
    } catch (error) {
        next(error);
    }
};

const deleteAssignment = async (req, res, next) => {
    try {
        const item = await Assignment.findByIdAndDelete(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: "Assignment not found" });
        await Promise.all([
            removeNotificationsBySource(req.params.id),
            deleteStoredMediaByUrl(item.attachmentUrl),
            ...(item.submissions || []).map((s) => deleteStoredMediaByUrl(s.fileUrl))
        ]);
        res.json({ success: true, message: "Assignment removed" });
    } catch (error) {
        next(error);
    }
};

// ---------- EXAMS & RESULTS ----------
const getExams = async (req, res, next) => {
    try {
        const { year } = req.query;
        const query = year && year !== "all" ? { year } : {};
        if (req.user.role === "student") {
            query.published = true;
            query.studentId = req.user.studentId || req.user.campusId;
            if (req.user.years?.length) query.year = req.user.years[0];
        }
        let exams = await ExamResult.find(query).sort({ createdAt: -1 });
        if (req.user.role === "teacher") {
            exams = exams.filter(
                (ex) => canTeacherAccessSubject(req.user, ex.subject) && canTeacherAccessYear(req.user, ex.year)
            );
        }
        res.json({ success: true, data: exams });
    } catch (error) {
        next(error);
    }
};

const createExamResult = async (req, res, next) => {
    try {
        if (req.user.role === "teacher") {
            if (!canTeacherAccessSubject(req.user, req.body.subject) || !canTeacherAccessYear(req.user, req.body.year)) {
                return res.status(403).json({
                    success: false,
                    message: "You can only publish marks for your assigned subjects and years."
                });
            }
        }
        const result = await ExamResult.create(req.body);
        if (result.published) {
            await createNotification({
                title: `Exam Result Published: ${result.subject}`,
                message: `Your marks for ${result.subject} (${result.total}/100 · Grade ${result.grade}) have been published.`,
                category: "exam",
                targetRoles: ["student"],
                targetYear: result.year,
                targetStudentId: result.studentId,
                sourceId: result._id,
                linkTab: "exams",
                createdByName: req.user.name
            });
        }
        res.status(201).json({ success: true, data: result });
    } catch (error) {
        next(error);
    }
};

const updateExamResult = async (req, res, next) => {
    try {
        const result = await ExamResult.findById(req.params.id);
        if (!result) return res.status(404).json({ success: false, message: "Result not found" });
        Object.assign(result, req.body);
        await result.save(); // Triggers pre-save grade & total recalculation
        res.json({ success: true, data: result });
    } catch (error) {
        next(error);
    }
};

const deleteExamResult = async (req, res, next) => {
    try {
        const result = await ExamResult.findByIdAndDelete(req.params.id);
        if (!result) return res.status(404).json({ success: false, message: "Result not found" });
        await removeNotificationsBySource(req.params.id);
        res.json({ success: true, message: "Result removed" });
    } catch (error) {
        next(error);
    }
};

// ---------- FEES ----------
const getFees = async (req, res, next) => {
    try {
        const query = req.user.role === "student" ? { studentId: req.user.studentId } : {};
        const fees = await Fee.find(query).sort({ createdAt: -1 });
        res.json({ success: true, data: fees });
    } catch (error) {
        next(error);
    }
};

const createFee = async (req, res, next) => {
    try {
        const fee = await Fee.create({
            ...req.body,
            receiptId: req.body.receiptId || `RCP-${Date.now().toString().slice(-6)}`
        });
        await createNotification({
            title: `Fee Published: ${fee.semester}`,
            message: `Fee of ₹${fee.amount} for ${fee.semester} (${fee.status}) has been issued.`,
            category: "fee",
            targetRoles: ["student"],
            targetYear: fee.year,
            targetStudentId: fee.studentId,
            sourceId: fee._id,
            linkTab: "fees",
            createdByName: req.user.name
        });
        res.status(201).json({ success: true, data: fee });
    } catch (error) {
        next(error);
    }
};

const publishSemesterFee = async (req, res, next) => {
    try {
        const { semester, targetYear = "all", amount = 24500, date } = req.body;
        const studentQuery = targetYear === "all" ? {} : { year: targetYear };
        const students = await Student.find(studentQuery);
        const existing = await Fee.find({ semester });
        const existingSet = new Set(existing.map((f) => f.studentId));

        const toInsert = students
            .filter((st) => !existingSet.has(st.studentId))
            .map((st, idx) => ({
                receiptId: `RCP-${Date.now().toString().slice(-5)}-${idx}`,
                studentId: st.studentId,
                studentName: st.name,
                year: st.year,
                semester,
                dept: st.dept,
                amount: Number(amount),
                date: date || new Date().toISOString().slice(0, 10),
                status: "Pending"
            }));

        if (toInsert.length) {
            const inserted = await Fee.insertMany(toInsert);
            await Promise.all(
                inserted.map((f) =>
                    createNotification({
                        title: `${semester} Fee Published`,
                        message: `${semester} fee (₹${Number(amount)}) has been published.`,
                        category: "fee",
                        targetRoles: ["student"],
                        targetYear: f.year,
                        targetStudentId: f.studentId,
                        sourceId: f._id,
                        linkTab: "fees",
                        createdByName: req.user.name
                    })
                )
            );
        }
        res.status(201).json({
            success: true,
            count: toInsert.length,
            data: toInsert,
            message: `Published ${semester} fee to ${toInsert.length} student(s)`
        });
    } catch (error) {
        next(error);
    }
};

const updateFee = async (req, res, next) => {
    try {
        const fee = await Fee.findById(req.params.id);
        if (!fee) return res.status(404).json({ success: false, message: "Fee record not found" });

        const { semester, amount, paidAmount, addPayment, date, status } = req.body;
        if (semester !== undefined) fee.semester = semester;
        if (amount !== undefined) fee.amount = Number(amount);
        if (date !== undefined) fee.date = date;

        if (addPayment !== undefined && Number(addPayment) > 0) {
            const currentPaid = fee.paidAmount || (fee.status === "Paid" ? fee.amount : 0);
            fee.paidAmount = Math.min(fee.amount, currentPaid + Number(addPayment));
        } else if (paidAmount !== undefined) {
            fee.paidAmount = Math.min(fee.amount, Math.max(0, Number(paidAmount)));
        } else if (status === "Paid") {
            fee.paidAmount = fee.amount;
        } else if (status === "Pending") {
            fee.paidAmount = 0;
        }

        await fee.save();

        if (addPayment !== undefined && Number(addPayment) > 0) {
            const bal = Math.max(0, fee.amount - fee.paidAmount);
            await createNotification({
                title: `Fee Payment Recorded (${fee.semester})`,
                message: `Paid ₹${Number(addPayment).toLocaleString()} for ${fee.semester}. Remaining balance: ₹${bal.toLocaleString()}.`,
                category: "fee",
                targetRoles: ["student"],
                targetYear: fee.year,
                targetStudentId: fee.studentId,
                sourceId: fee._id,
                linkTab: "fees",
                createdByName: req.user.name
            });
        }

        res.json({ success: true, data: fee });
    } catch (error) {
        next(error);
    }
};

const deleteFee = async (req, res, next) => {
    try {
        const fee = await Fee.findByIdAndDelete(req.params.id);
        if (!fee) return res.status(404).json({ success: false, message: "Fee record not found" });
        await removeNotificationsBySource(fee._id);
        res.json({ success: true, message: "Fee record removed" });
    } catch (error) {
        next(error);
    }
};

// ---------- HOSTEL STUDENTS & MONTHLY HOSTEL FEES ----------
const getHostelStudents = async (req, res, next) => {
    try {
        const students = await Student.find({})
            .select("studentId name dept year phone inHostel hostelRoom")
            .sort({ year: 1, studentId: 1 })
            .lean();
        res.json({ success: true, data: students });
    } catch (error) {
        next(error);
    }
};

const updateStudentHostelStatus = async (req, res, next) => {
    try {
        const studentId = String(req.params.studentId || "").trim();
        const student = await Student.findOne({ studentId });
        if (!student) return res.status(404).json({ success: false, message: "Student not found" });

        if (req.body.inHostel !== undefined) {
            student.inHostel = Boolean(req.body.inHostel);
        }
        if (req.body.hostelRoom !== undefined) {
            student.hostelRoom = String(req.body.hostelRoom || "").trim();
        }
        await student.save();
        res.json({ success: true, data: student });
    } catch (error) {
        next(error);
    }
};

function formatMonthLabel(monthStr) {
    const parts = String(monthStr || "").split("-");
    if (parts.length !== 2) return monthStr;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    if (Number.isNaN(d.getTime())) return monthStr;
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

const publishHostelFee = async (req, res, next) => {
    try {
        const { month, targetYear = "all", amount = 6000, date } = req.body || {};
        const cleanMonth = String(month || "").trim();
        if (!cleanMonth) {
            return res.status(400).json({ success: false, message: "Month is required" });
        }

        const studentQuery = { inHostel: true };
        if (targetYear && targetYear !== "all") {
            studentQuery.year = targetYear;
        }
        const hostelStudents = await Student.find(studentQuery).lean();
        if (!hostelStudents.length) {
            return res.status(400).json({
                success: false,
                message: "No hostel students found for the selected filter. Add students to the hostel first."
            });
        }

        const existing = await Fee.find({ feeType: "Hostel", month: cleanMonth }).lean();
        const existingSet = new Set(existing.map((f) => f.studentId));
        const label = `Hostel (${formatMonthLabel(cleanMonth)})`;

        const toInsert = hostelStudents
            .filter((st) => !existingSet.has(st.studentId))
            .map((st, idx) => ({
                receiptId: `HST-${Date.now().toString().slice(-5)}-${idx}`,
                studentId: st.studentId,
                studentName: st.name,
                year: st.year,
                feeType: "Hostel",
                month: cleanMonth,
                semester: label,
                dept: st.dept,
                amount: Number(amount),
                date: date || new Date().toISOString().slice(0, 10),
                status: "Pending"
            }));

        if (toInsert.length) {
            const inserted = await Fee.insertMany(toInsert);
            await Promise.all(
                inserted.map((f) =>
                    createNotification({
                        title: `${label} Fee Published`,
                        message: `Monthly hostel fee (₹${Number(amount).toLocaleString()}) has been published.`,
                        category: "fee",
                        targetRoles: ["student"],
                        targetYear: f.year,
                        targetStudentId: f.studentId,
                        sourceId: f._id,
                        linkTab: "fees",
                        createdByName: req.user.name
                    })
                )
            );
        }

        res.status(201).json({
            success: true,
            count: toInsert.length,
            data: toInsert,
            message: toInsert.length
                ? `Published ${label} fee to ${toInsert.length} hostel student(s)`
                : `Hostel fee for ${formatMonthLabel(cleanMonth)} was already published to all hostel students.`
        });
    } catch (error) {
        next(error);
    }
};

// ---------- DAILY TEACHING LOGS ----------
const getTeachingLogs = async (req, res, next) => {
    try {
        const { date, teacherId, subject, year } = req.query;
        const query = {};
        if (date) query.date = date;
        if (subject && subject !== "all") query.subject = subject;
        if (year && year !== "all") query.year = year;
        if (teacherId && teacherId !== "all") query.teacherId = teacherId;
        if (req.user.role === "teacher") query.teacherId = req.user.campusId || String(req.user._id);

        const logs = await TeachingLog.find(query).sort({ createdAt: -1 });
        res.json({ success: true, data: logs });
    } catch (error) {
        next(error);
    }
};

const createTeachingLog = async (req, res, next) => {
    try {
        const log = await TeachingLog.create({
            ...req.body,
            year: req.body.year || "1st Year",
            teacherId: req.user.campusId || String(req.user._id),
            teacherName: req.user.name,
            status: "Submitted to Admin"
        });

        await createNotification({
            title: `Daily Teaching Log (${log.subject})`,
            message: `${req.user.name} submitted daily log for ${log.year} · ${log.subject} (${log.date}): ${log.topic}`,
            category: "update",
            targetRoles: ["coordinator", "admin"],
            targetYear: log.year || "all",
            targetSubject: log.subject,
            sourceId: log._id,
            linkTab: "teaching-log",
            createdByName: req.user.name
        });

        res.status(201).json({ success: true, data: log });
    } catch (error) {
        next(error);
    }
};

const reviewTeachingLog = async (req, res, next) => {
    try {
        const nextStatus = req.user.role === "coordinator" ? "Reviewed by Coordinator" : "Reviewed by Admin";
        const log = await TeachingLog.findByIdAndUpdate(req.params.id, { status: nextStatus }, { new: true });
        if (!log) return res.status(404).json({ success: false, message: "Teaching log not found" });
        res.json({ success: true, data: log });
    } catch (error) {
        next(error);
    }
};

const deleteTeachingLog = async (req, res, next) => {
    try {
        const log = await TeachingLog.findByIdAndDelete(req.params.id);
        if (!log) return res.status(404).json({ success: false, message: "Teaching log not found" });
        res.json({ success: true, message: "Teaching log removed" });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getAttendance,
    markAttendance,
    getStudentAttendanceSummary,
    getLeaveReasons,
    submitLeaveReason,
    approveLeaveReason,
    getAssignments,
    createAssignment,
    submitAssignment,
    evaluateAssignmentSubmission,
    deleteAssignment,
    getExams,
    createExamResult,
    updateExamResult,
    deleteExamResult,
    getFees,
    createFee,
    publishSemesterFee,
    updateFee,
    deleteFee,
    getHostelStudents,
    updateStudentHostelStatus,
    publishHostelFee,
    getTeachingLogs,
    createTeachingLog,
    reviewTeachingLog,
    deleteTeachingLog
};
