const express = require("express");
const {
  getTeacherDecks,
  createTeacherDeck,
  updateTeacherDeck,
  togglePublishDeck,
  deleteTeacherDeck,
  generateAiFlashcards,
  getPublishedStudentDecks,
  getPublishedStudentDeckById,
  saveStudentFlashcardProgress
} = require("../controllers/flashcardController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Teacher Portal — Flashcard Management & AI Flashcard Generator
router.get("/flashcards/teacher/decks", protect, authorize("teacher"), getTeacherDecks);
router.post("/flashcards/teacher/decks", protect, authorize("teacher"), createTeacherDeck);
router.put("/flashcards/teacher/decks/:id", protect, authorize("teacher"), updateTeacherDeck);
router.patch("/flashcards/teacher/decks/:id/publish", protect, authorize("teacher"), togglePublishDeck);
router.delete("/flashcards/teacher/decks/:id", protect, authorize("teacher"), deleteTeacherDeck);
router.post("/flashcards/teacher/ai-generate", protect, authorize("teacher"), generateAiFlashcards);

// Student Portal — Flashcards & Progress
router.get("/flashcards/student/decks", protect, authorize("student"), getPublishedStudentDecks);
router.get("/flashcards/student/decks/:id", protect, authorize("student"), getPublishedStudentDeckById);
router.post("/flashcards/student/decks/:id/progress", protect, authorize("student"), saveStudentFlashcardProgress);

module.exports = router;
