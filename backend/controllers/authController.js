const jwt = require("jsonwebtoken");
const User = require("../models/User");

function formatNameCase(str) {
    return String(str || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
}

const signToken = (id) =>
    jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || "7d"
    });

const registerUser = async (req, res, next) => {
    try {
        const { name, email, campusId, password, role, dept, subjects, years, designation, phone, studentId } = req.body;
        const existing = await User.findOne({ email: email.toLowerCase() });
        if (existing) {
            return res.status(409).json({ success: false, message: "An account with this email already exists" });
        }

        const user = await User.create({
            name: formatNameCase(name),
            email,
            campusId: campusId || email,
            password,
            role: role || "student",
            dept: dept || "Work Integrated BCA",
            subjects: Array.isArray(subjects) ? subjects : [],
            years: Array.isArray(years) && years.length ? years : ["1st Year"],
            designation: designation || "",
            phone: phone || "",
            studentId: studentId || ""
        });

        const token = signToken(user._id);
        res.status(201).json({
            success: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                campusId: user.campusId,
                role: user.role,
                dept: user.dept,
                subjects: user.subjects,
                years: user.years,
                studentId: user.studentId
            }
        });
    } catch (error) {
        next(error);
    }
};

const escapeRegex = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const loginUser = async (req, res, next) => {
    try {
        const { identifier, password } = req.body;
        const lookup = identifier.trim().toLowerCase();
        const exactPattern = new RegExp(`^${escapeRegex(lookup)}$`, "i");

        const user = await User.findOne({
            $or: [{ email: lookup }, { campusId: exactPattern }, { studentId: exactPattern }]
        }).select("+password");

        if (!user || !(await user.matchPassword(password))) {
            return res.status(401).json({ success: false, message: "Invalid Campus ID/email or password" });
        }

        const token = signToken(user._id);
        res.json({
            success: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                campusId: user.campusId,
                role: user.role,
                dept: user.dept,
                subjects: user.subjects,
                years: user.years,
                studentId: user.studentId
            }
        });
    } catch (error) {
        next(error);
    }
};

const getMe = async (req, res) => {
    res.json({ success: true, user: req.user });
};

module.exports = { registerUser, loginUser, getMe };
