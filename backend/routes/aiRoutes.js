const express = require("express");
const {
  listChats,
  createChat,
  getChatById,
  deleteChat,
  sendStudentMessage,
  sendTeacherMessage
} = require("../controllers/aiController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Student Portal — AI Study Assistant
router.get("/ai/student/chats", protect, authorize("student"), listChats);
router.post("/ai/student/chats", protect, authorize("student"), createChat);
router.get("/ai/student/chats/:id", protect, authorize("student"), getChatById);
router.delete("/ai/student/chats/:id", protect, authorize("student"), deleteChat);
router.post("/ai/student/chat", protect, authorize("student"), sendStudentMessage);

// Teacher Portal — AI Teaching Assistant
router.get("/ai/teacher/chats", protect, authorize("teacher"), listChats);
router.post("/ai/teacher/chats", protect, authorize("teacher"), createChat);
router.get("/ai/teacher/chats/:id", protect, authorize("teacher"), getChatById);
router.delete("/ai/teacher/chats/:id", protect, authorize("teacher"), deleteChat);
router.post("/ai/teacher/chat", protect, authorize("teacher"), sendTeacherMessage);

module.exports = router;
