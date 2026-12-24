const Student = require("../models/Student");
const Fee = require("../models/Fee");
const User = require("../models/User");
const StaffAttendance = require("../models/StaffAttendance");
const Assignment = require("../models/Assignment");
const ExamResult = require("../models/ExamResult");
const TeachingLog = require("../models/TeachingLog");
const Attendance = require("../models/Attendance");
const LeaveReason = require("../models/LeaveReason");
const Substitution = require("../models/Substitution");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");
const { getCollegeDayStatus, getLocalTodayDate } = require("../utils/academicCalendar");

function formatNameCase(str) {
  return String(str || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

const getStudents = async (req, res, next) => {
  try {
    const { search, year, gender } = req.query;
    const query = {};
    if (year && year !== "all") query.year = year;
    if (gender && gender !== "all") query.gender = gender;
    if (search) {
      const rx = new RegExp(search.trim(), "i");
      query.$or = [{ name: rx }, { studentId: rx }, { universityId: rx }, { email: rx }];
    }

    const students = await Student.find(query).sort({ createdAt: -1 });
    res.json({ success: true, count: students.length, data: students });
  } catch (error) {
    next(error);
  }
};

const createStudent = async (req, res, next) => {
  try {
    const { studentId, universityId, dept, year, gender, phone, email } = req.body;
    const name = formatNameCase(req.body.name);
    const student = await Student.create({
      studentId,
      universityId: String(universityId || "").trim(),
      name,
      dept: dept || "Work Integrated BCA",
      year,
      gender,
      phone,
      email
    });

    await Promise.all([
      Attendance.deleteMany({ studentId: student.studentId }),
      LeaveReason.deleteMany({ studentId: student.studentId })
    ]);

    const sem = year === "1st Year" ? "1st Semester" : year === "2nd Year" ? "3rd Semester" : "5th Semester";
    await Fee.create({
      receiptId: `RCP-${Date.now().toString().slice(-6)}`,
      studentId: student.studentId,
      studentName: student.name,
      year: student.year,
      semester: sem,
      dept: student.dept,
      amount: 24500,
      date: new Date().toISOString().slice(0, 10),
      status: "Pending"
    });

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { studentId }, { campusId: studentId }]
    });
    if (existingUser) {
      existingUser.name = name;
      existingUser.email = email.toLowerCase();
      existingUser.campusId = studentId;
      existingUser.studentId = studentId;
      existingUser.role = "student";
      existingUser.years = [year];
      existingUser.phone = phone || "";
      existingUser.password = "DBI@2026";
      await existingUser.save();
    } else {
      await User.create({
        name,
        email,
        campusId: studentId,
        studentId,
        password: "DBI@2026",
        role: "student",
        years: [year],
        phone: phone || ""
      });
    }

    res.status(201).json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

const updateStudent = async (req, res, next) => {
  try {
    const prev = await Student.findById(req.params.id);
    if (!prev) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }
    const updatePayload = { ...req.body };
    if (updatePayload.name !== undefined) {
      updatePayload.name = formatNameCase(updatePayload.name);
    }
    const student = await Student.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true
    });
    await User.findOneAndUpdate(
      {
        role: "student",
        $or: [{ studentId: prev.studentId }, { campusId: prev.studentId }, { email: prev.email.toLowerCase() }]
      },
      {
        name: student.name,
        email: student.email.toLowerCase(),
        campusId: student.studentId,
        studentId: student.studentId,
        years: [student.year],
        phone: student.phone || ""
      }
    );
    res.json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

const deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }
    await Promise.all([
      User.deleteOne({
        role: "student",
        $or: [{ studentId: student.studentId }, { campusId: student.studentId }, { email: student.email.toLowerCase() }]
      }),
      Attendance.deleteMany({ studentId: student.studentId }),
      LeaveReason.deleteMany({ studentId: student.studentId })
    ]);
    res.json({ success: true, message: "Student removed" });
  } catch (error) {
    next(error);
  }
};

const getStaff = async (req, res, next) => {
  try {
    const { search, date } = req.query;
    const query = { role: "teacher" };
    if (search) {
      const rx = new RegExp(search.trim(), "i");
      query.$or = [{ name: rx }, { campusId: rx }, { designation: rx }];
    }
    const staff = await User.find(query).select("-password").sort({ createdAt: -1 });
    const targetDate = date || getLocalTodayDate();
    const [attRecords, dayStatus] = await Promise.all([
      StaffAttendance.find({ date: targetDate }),
      getCollegeDayStatus(targetDate)
    ]);
    const attMap = Object.fromEntries(attRecords.map((r) => [r.staffId, r]));

    const data = staff.map((s) => {
      const obj = s.toObject();
      const rec = attMap[obj.campusId];
      if (dayStatus.isLeave) {
        obj.dateStatus = "On Leave";
        obj.forenoon = "On Leave";
        obj.afternoon = "On Leave";
        obj.attendanceValue = 0;
      } else if (rec) {
        obj.dateStatus = rec.status;
        obj.forenoon = rec.forenoon || (rec.status === "Present" ? "Present" : rec.status === "Half Day" ? "Present" : rec.status);
        obj.afternoon = rec.afternoon || (rec.status === "Present" ? "Present" : rec.status === "Half Day" ? "On Leave" : rec.status);
        obj.attendanceValue = typeof rec.attendanceValue === "number" ? rec.attendanceValue : rec.status === "Present" ? 1 : rec.status === "Half Day" ? 0.5 : 0;
      } else {
        const fallback = obj.staffStatus || "Present";
        obj.dateStatus = fallback;
        obj.forenoon = fallback === "Half Day" ? "Present" : fallback;
        obj.afternoon = fallback === "Half Day" ? "On Leave" : fallback;
        obj.attendanceValue = fallback === "Present" ? 1 : fallback === "Half Day" ? 0.5 : 0;
      }
      return obj;
    });
    res.json({ success: true, count: data.length, isLeaveDay: dayStatus.isLeave, leaveInfo: dayStatus, data });
  } catch (error) {
    next(error);
  }
};

const createStaff = async (req, res, next) => {
  try {
    const { email, campusId, password, subjects, years, designation, phone, staffStatus } = req.body;
    const name = formatNameCase(req.body.name);
    const teacher = await User.create({
      name,
      email,
      campusId: campusId || `STF-${Date.now().toString().slice(-4)}`,
      password: password || "teacher2026",
      role: "teacher",
      dept: "Work Integrated BCA",
      subjects: Array.isArray(subjects) ? subjects : [],
      years: Array.isArray(years) && years.length ? years : ["1st Year"],
      designation: designation || "Subject Faculty",
      phone: phone || "",
      staffStatus: staffStatus || "Present"
    });

    const safeTeacher = teacher.toObject();
    delete safeTeacher.password;
    res.status(201).json({ success: true, data: safeTeacher });
  } catch (error) {
    next(error);
  }
};

const updateStaff = async (req, res, next) => {
  try {
    const teacher = await User.findById(req.params.id);
    if (!teacher || teacher.role !== "teacher") {
      return res.status(404).json({ success: false, message: "Teacher not found" });
    }
    const { name, email, campusId, password, subjects, years, designation, phone } = req.body;
    if (name !== undefined) teacher.name = formatNameCase(name);
    if (email !== undefined) teacher.email = email.toLowerCase();
    if (campusId !== undefined) teacher.campusId = campusId;
    if (designation !== undefined) teacher.designation = designation;
    if (phone !== undefined) teacher.phone = phone;
    if (Array.isArray(subjects)) teacher.subjects = subjects;
    if (Array.isArray(years) && years.length) teacher.years = years;
    if (password && String(password).trim()) teacher.password = password;

    await teacher.save();
    const safeTeacher = teacher.toObject();
    delete safeTeacher.password;
    res.json({ success: true, data: safeTeacher });
  } catch (error) {
    next(error);
  }
};

const toggleStaffStatus = async (req, res, next) => {
  try {
    const teacher = await User.findById(req.params.id).select("-password");
    if (!teacher) {
      return res.status(404).json({ success: false, message: "Teacher not found" });
    }
    teacher.staffStatus = teacher.staffStatus === "Present" ? "On Leave" : "Present";
    await teacher.save();
    res.json({ success: true, data: teacher });
  } catch (error) {
    next(error);
  }
};

function computeSessionAttendance(entry) {
  let forenoon = entry.forenoon;
  let afternoon = entry.afternoon;

  if (!forenoon || !afternoon) {
    const s = entry.status || "Present";
    if (s === "Half Day") {
      forenoon = forenoon || "Present";
      afternoon = afternoon || "On Leave";
    } else {
      forenoon = forenoon || s;
      afternoon = afternoon || s;
    }
  }

  const fnPresent = forenoon === "Present";
  const anPresent = afternoon === "Present";

  let status = "Absent";
  let attendanceValue = 0;

  if (fnPresent && anPresent) {
    status = "Present";
    attendanceValue = 1;
  } else if (fnPresent || anPresent) {
    status = "Half Day";
    attendanceValue = 0.5;
  } else if (forenoon === "On Leave" && afternoon === "On Leave") {
    status = "On Leave";
    attendanceValue = 0;
  } else {
    status = "Absent";
    attendanceValue = 0;
  }

  return { forenoon, afternoon, status, attendanceValue };
}

const markStaffAttendance = async (req, res, next) => {
  try {
    const { date, entries } = req.body;
    const targetDate = date || getLocalTodayDate();
    const dayStatus = await getCollegeDayStatus(targetDate);
    if (dayStatus.isLeave) {
      return res.status(400).json({
        success: false,
        message: `College is on leave on ${targetDate} (${dayStatus.label}). Teacher attendance is automatically On Leave.`
      });
    }
    const normalized = entries.map((e) => ({
      staffId: e.staffId,
      ...computeSessionAttendance(e)
    }));
    const ops = normalized.map((e) => ({
      updateOne: {
        filter: { date: targetDate, staffId: e.staffId },
        update: {
          $set: {
            date: targetDate,
            staffId: e.staffId,
            forenoon: e.forenoon,
            afternoon: e.afternoon,
            status: e.status,
            attendanceValue: e.attendanceValue,
            markedBy: req.user._id
          }
        },
        upsert: true
      }
    }));
    await StaffAttendance.bulkWrite(ops);
    const today = new Date().toISOString().slice(0, 10);
    if (targetDate === today) {
      await Promise.all(
        normalized.map((e) => User.updateOne({ campusId: e.staffId }, { $set: { staffStatus: e.status } }))
      );
    }
    res.json({ success: true, message: "Staff attendance updated", data: normalized });
  } catch (error) {
    next(error);
  }
};

const getMyTeacherProfile = async (req, res, next) => {
  try {
    const teacher = await User.findById(req.user._id).select("-password");
    const staffId = teacher.campusId || "";
    const [attHistory, logs, assignments, exams, attendanceCount] = await Promise.all([
      StaffAttendance.find({ staffId }).sort({ date: -1 }),
      TeachingLog.find({ teacherId: staffId }).sort({ date: -1 }),
      Assignment.find({ subject: { $in: teacher.subjects || [] } }),
      ExamResult.find({ subject: { $in: teacher.subjects || [] } }),
      Attendance.countDocuments({ markedBy: teacher._id })
    ]);

    const presentDays = Number(
      attHistory
        .reduce((sum, a) => {
          if (typeof a.attendanceValue === "number") return sum + a.attendanceValue;
          if (a.status === "Present") return sum + 1;
          if (a.status === "Half Day") return sum + 0.5;
          return sum;
        }, 0)
        .toFixed(1)
    );
    const totalDays = attHistory.length;
    const attPct = totalDays ? Math.round((presentDays / totalDays) * 100) : 100;
    const submissionsCount = assignments.reduce((acc, a) => acc + (a.submissions?.length || 0), 0);
    const avgExamScore = exams.length
      ? Math.round(exams.reduce((acc, ex) => acc + ex.internal + ex.semester, 0) / exams.length)
      : 82;
    const reviewedLogs = logs.filter((l) => l.status === "Reviewed by Admin").length;

    res.json({
      success: true,
      data: {
        teacher,
        attendance: { present: presentDays, total: totalDays, pct: attPct, history: attHistory },
        performance: {
          assignmentsCount: assignments.length,
          submissionsCount,
          examsCount: exams.length,
          avgExamScore,
          logsCount: logs.length,
          reviewedLogs,
          classesMarked: attendanceCount
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const deleteStaff = async (req, res, next) => {
  try {
    const teacher = await User.findByIdAndDelete(req.params.id);
    if (!teacher) {
      return res.status(404).json({ success: false, message: "Teacher not found" });
    }
    res.json({ success: true, message: "Teacher removed" });
  } catch (error) {
    next(error);
  }
};

const getSubstitutions = async (req, res, next) => {
  try {
    const { date } = req.query;
    const query = date ? { date } : {};
    const list = await Substitution.find(query).sort({ date: -1, slotId: 1 });
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
};

const assignSubstitution = async (req, res, next) => {
  try {
    const {
      date,
      year,
      slotId,
      time,
      subject,
      absentTeacherId,
      absentTeacherName,
      substituteTeacherId,
      substituteTeacherName
    } = req.body;

    const sub = await Substitution.findOneAndUpdate(
      { date, year, slotId },
      {
        date,
        year,
        slotId,
        time,
        subject,
        absentTeacherId,
        absentTeacherName,
        substituteTeacherId,
        substituteTeacherName
      },
      { upsert: true, new: true, runValidators: true }
    );

    await removeNotificationsBySource(sub._id);
    await createNotification({
      title: `You have a Substitute Period (${time})`,
      message: `Substitute period assigned: ${subject} (${year}) on ${date} from ${time} (covering for ${absentTeacherName}).`,
      category: "update",
      targetRoles: ["teacher"],
      targetTeacherId: substituteTeacherId,
      sourceId: sub._id,
      expiresAt: date,
      linkTab: "substitutions",
      createdByName: req.user.name
    });

    res.status(201).json({ success: true, data: sub });
  } catch (error) {
    next(error);
  }
};

const deleteSubstitution = async (req, res, next) => {
  try {
    const item = await Substitution.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Substitution not found" });
    await removeNotificationsBySource(req.params.id);
    res.json({ success: true, message: "Substitution removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  getStaff,
  createStaff,
  updateStaff,
  toggleStaffStatus,
  markStaffAttendance,
  getMyTeacherProfile,
  deleteStaff,
  getSubstitutions,
  assignSubstitution,
  deleteSubstitution
};
