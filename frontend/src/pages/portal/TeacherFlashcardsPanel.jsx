import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Edit3, Eye, FileText, Globe, Layers, Loader2, Plus, RefreshCw, Search, Sparkles, Trash2 } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

const DIFFICULTIES = ["Easy", "Medium", "Hard", "Mixed"];
const COUNTS = [5, 10, 15, 20, 30];

export default function TeacherFlashcardsPanel({ showToast }) {
  const { user } = useAuth();
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Manual Create / Edit Deck modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDeckId, setEditingDeckId] = useState(null);
  const [savingDeck, setSavingDeck] = useState(false);
  const [deckForm, setDeckForm] = useState({
    title: "",
    subject: teacherSubjects[0] || "",
    topic: "",
    description: "",
    targetYears: [teacherYears[0] || "1st Year"],
    sourceType: "manual",
    difficulty: "Mixed",
    cards: [{ question: "", answer: "", difficulty: "Medium" }]
  });

  // AI Generator modal
  const [aiOpen, setAiOpen] = useState(false);
  const [aiForm, setAiForm] = useState({
    mode: "topic",
    subject: teacherSubjects[0] || "",
    topic: "",
    notes: "",
    difficulty: "Mixed",
    count: 5,
    title: "",
    description: "",
    targetYears: [teacherYears[0] || "1st Year"]
  });
  const [generating, setGenerating] = useState(false);
  const [regenIdx, setRegenIdx] = useState(-1);
  const [aiDraftCards, setAiDraftCards] = useState([]);
  const [aiSourceType, setAiSourceType] = useState("ai-topic");

  // Preview Flip modal
  const [previewDeck, setPreviewDeck] = useState(null);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadDecks = async () => {
    setLoading(true);
    try {
      const res = await api.getTeacherFlashcardDecks({ subject: subjectFilter, status: statusFilter });
      setDecks(res.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load flashcard decks", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDecks();
  }, [subjectFilter, statusFilter]);

  const filteredDecks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return decks;
    return decks.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.subject.toLowerCase().includes(q) ||
        d.topic.toLowerCase().includes(q)
    );
  }, [decks, search]);

  const openCreateModal = () => {
    setEditingDeckId(null);
    setDeckForm({
      title: "",
      subject: teacherSubjects[0] || "",
      topic: "",
      description: "",
      targetYears: [teacherYears[0] || "1st Year"],
      sourceType: "manual",
      difficulty: "Mixed",
      cards: [{ question: "", answer: "", difficulty: "Medium" }]
    });
    setEditorOpen(true);
  };

  const openEditModal = (deck) => {
    setEditingDeckId(deck._id);
    setDeckForm({
      title: deck.title,
      subject: deck.subject,
      topic: deck.topic,
      description: deck.description || "",
      targetYears: Array.isArray(deck.targetYears) && deck.targetYears.length ? deck.targetYears : [teacherYears[0] || "1st Year"],
      sourceType: deck.sourceType || "manual",
      difficulty: deck.difficulty || "Mixed",
      cards: (deck.cards || []).length
        ? deck.cards.map((c) => ({ question: c.question, answer: c.answer, difficulty: c.difficulty || "Medium" }))
        : [{ question: "", answer: "", difficulty: "Medium" }]
    });
    setEditorOpen(true);
  };

  const toggleYearSelection = (yr, setter) => {
    setter((prev) => {
      const exists = prev.targetYears.includes(yr);
      const next = exists ? prev.targetYears.filter((y) => y !== yr) : [...prev.targetYears, yr];
      return { ...prev, targetYears: next.length ? next : [yr] };
    });
  };

  const handleSaveManualDeck = async (publishStatus) => {
    if (savingDeck) return;
    if (!deckForm.title.trim() || !deckForm.subject.trim() || !deckForm.topic.trim()) {
      return showToast("Please fill in deck title, subject, and topic", "error");
    }
    const cleanCards = deckForm.cards.filter((c) => c.question.trim() && c.answer.trim());
    if (publishStatus === "published" && !cleanCards.length) {
      return showToast("Add at least one complete flashcard before publishing", "error");
    }

    setSavingDeck(true);
    try {
      const payload = { ...deckForm, cards: cleanCards, status: publishStatus };
      if (editingDeckId) {
        await api.updateTeacherFlashcardDeck(editingDeckId, payload);
        showToast(publishStatus === "published" ? "Deck updated & published" : "Draft saved");
      } else {
        await api.createTeacherFlashcardDeck(payload);
        showToast(publishStatus === "published" ? "Deck created & published" : "Draft deck saved");
      }
      setEditorOpen(false);
      loadDecks();
    } catch (err) {
      showToast(err.message || "Could not save flashcard deck", "error");
    } finally {
      setSavingDeck(false);
    }
  };

  const handleTogglePublish = async (deck) => {
    const nextStatus = deck.status === "published" ? "draft" : "published";
    try {
      await api.togglePublishFlashcardDeck(deck._id, nextStatus);
      showToast(nextStatus === "published" ? "Deck published for assigned classes" : "Deck moved to Drafts");
      loadDecks();
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteTeacherFlashcardDeck(deleteTarget._id);
      showToast("Flashcard deck deleted");
      setDeleteTarget(null);
      loadDecks();
    } catch (err) {
      showToast(err.message || "Failed to delete deck", "error");
    }
  };

  // AI Flashcard Generation
  const handleGenerateAi = async (e) => {
    e.preventDefault();
    if (generating) return;
    setGenerating(true);
    try {
      const res = await api.generateAiFlashcards({
        mode: aiForm.mode,
        subject: aiForm.subject,
        topic: aiForm.topic,
        notes: aiForm.notes,
        difficulty: aiForm.difficulty,
        count: aiForm.count
      });
      setAiDraftCards(res.data?.cards || []);
      setAiSourceType(res.data?.sourceType || (aiForm.mode === "notes" ? "ai-notes" : "ai-topic"));
      if (!aiForm.title.trim()) {
        setAiForm((p) => ({ ...p, title: `${p.topic} Flashcards` }));
      }
      showToast("Draft flashcards generated! Review and edit before saving.");
    } catch (err) {
      showToast(err.message || "AI flashcard generation failed", "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerateSingleCard = async (idx) => {
    if (regenIdx !== -1) return;
    setRegenIdx(idx);
    try {
      const res = await api.generateAiFlashcards({
        mode: aiForm.mode,
        subject: aiForm.subject,
        topic: aiForm.topic,
        notes: aiForm.notes,
        difficulty: aiForm.difficulty,
        count: 1
      });
      const newCard = res.data?.cards?.[0];
      if (newCard) {
        setAiDraftCards((prev) => prev.map((c, i) => (i === idx ? newCard : c)));
        showToast(`Card ${idx + 1} regenerated`);
      }
    } catch (err) {
      showToast(err.message || "Could not regenerate card", "error");
    } finally {
      setRegenIdx(-1);
    }
  };

  const handleSaveAiDeck = async (publishStatus) => {
    const cleanCards = aiDraftCards.filter((c) => c.question.trim() && c.answer.trim());
    if (!cleanCards.length) return showToast("No valid flashcards to save", "error");
    setSavingDeck(true);
    try {
      await api.createTeacherFlashcardDeck({
        title: aiForm.title.trim() || `${aiForm.topic} Flashcards`,
        subject: aiForm.subject,
        topic: aiForm.topic,
        description: aiForm.description.trim() || `AI-assisted flashcards on ${aiForm.topic}`,
        targetYears: aiForm.targetYears,
        sourceType: aiSourceType,
        difficulty: aiForm.difficulty,
        cards: cleanCards,
        status: publishStatus
      });
      showToast(publishStatus === "published" ? "Approved AI deck published!" : "AI deck saved as draft");
      setAiOpen(false);
      setAiDraftCards([]);
      loadDecks();
    } catch (err) {
      showToast(err.message || "Could not save AI deck", "error");
    } finally {
      setSavingDeck(false);
    }
  };

  const activePreviewCard = previewDeck?.cards?.[previewIdx] || null;
  const totalDecks = decks.length;
  const publishedDecks = decks.filter((d) => d.status === "published").length;
  const draftDecks = totalDecks - publishedDecks;
  const totalFlashcards = decks.reduce((sum, d) => sum + (d.cards?.length || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>Flashcard Management</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>Create flashcards manually or generate with AI, then preview and publish to your classes</p>
        </div>
        <div className="btn-group">
          <button
            type="button"
            className="btn-soft"
            onClick={openCreateModal}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Plus size={15} /> Create Manually
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setAiOpen(true)}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Sparkles size={15} /> Generate with AI
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Total Decks Created" value={totalDecks} subtext="Across your subjects" iconComponent={Layers} />
        <KpiCard label="Published Decks" value={publishedDecks} subtext="Visible to students" iconComponent={Globe} />
        <KpiCard label="Draft Decks" value={draftDecks} subtext="Private until published" iconComponent={FileText} />
        <KpiCard label="Total Flashcards" value={totalFlashcards} subtext="Study Q&A cards" iconComponent={BookOpen} />
      </div>

      <div className="card-box" style={{ padding: "14px 16px" }}>
        <div className="search-filters">
          <div className="search-box" style={{ flex: 1 }}>
            <Search size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search decks by title, subject, or topic..." />
          </div>
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} aria-label="Filter subject">
            <option value="all">All Subjects</option>
            {teacherSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter status">
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card-box"><p>Loading flashcard decks...</p></div>
      ) : filteredDecks.length ? (
        <div className="cards-grid">
          {filteredDecks.map((deck) => (
            <article key={deck._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{deck.subject}</span>
                <span className={`badge ${deck.status === "published" ? "badge-success" : "badge-warn"}`}>
                  {deck.status === "published" ? "Published" : "Draft"}
                </span>
              </div>
              <h3>{deck.title}</h3>
              <p>{deck.topic}{deck.description ? ` — ${deck.description}` : ""}</p>
              <div className="att-mini-stats" style={{ margin: "6px 0" }}>
                <span className="att-mini-pill">{(deck.cards || []).length} Cards</span>
                <span className="att-mini-pill">{(deck.targetYears || []).join(", ")}</span>
                <span className="att-mini-pill">{deck.difficulty}</span>
              </div>
              <div className="item-card-meta">
                <span>Created: {deck.createdAt ? deck.createdAt.slice(0, 10) : "—"}</span>
                <span>{deck.sourceType === "manual" ? "Manual" : "AI Assisted"}</span>
              </div>
              <div className="event-actions" style={{ flexWrap: "wrap", gap: 6 }}>
                <button
                  type="button"
                  className="btn-soft"
                  disabled={!(deck.cards || []).length}
                  onClick={() => {
                    setPreviewDeck(deck);
                    setPreviewIdx(0);
                    setFlipped(false);
                  }}
                >
                  <Eye size={14} /> Preview
                </button>
                <button type="button" className="btn-soft" onClick={() => openEditModal(deck)}>
                  <Edit3 size={14} /> Edit
                </button>
                <button type="button" className="btn-primary" onClick={() => handleTogglePublish(deck)}>
                  <Globe size={14} /> {deck.status === "published" ? "Unpublish" : "Publish"}
                </button>
                <button type="button" className="icon-btn del" onClick={() => setDeleteTarget(deck)} aria-label="Delete deck">
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card-box">
          <EmptyState
            icon={Layers}
            title="No flashcard decks yet"
            description="Create a deck manually or use the AI Flashcard Generator to build study cards from a topic or lesson notes."
            action={
              <button type="button" className="btn-primary" onClick={() => setAiOpen(true)}>
                <Sparkles size={15} /> Try AI Flashcard Generator
              </button>
            }
          />
        </div>
      )}

      {/* Manual Create / Edit Deck Modal */}
      <Modal open={editorOpen} title={editingDeckId ? "Edit Flashcard Deck" : "Create Flashcard Deck"} onClose={() => setEditorOpen(false)}>
        <div className="modal-form">
          <div>
            <label>Deck Title</label>
            <input value={deckForm.title} onChange={(e) => setDeckForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Set Theory Core Concepts" />
          </div>
          <div className="modal-form-row">
            <div>
              <label>Subject</label>
              <select value={deckForm.subject} onChange={(e) => setDeckForm((p) => ({ ...p, subject: e.target.value }))}>
                {teacherSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label>Topic</label>
              <input value={deckForm.topic} onChange={(e) => setDeckForm((p) => ({ ...p, topic: e.target.value }))} placeholder="e.g. Relations & Functions" />
            </div>
          </div>
          <div>
            <label>Description</label>
            <input value={deckForm.description} onChange={(e) => setDeckForm((p) => ({ ...p, description: e.target.value }))} placeholder="Brief overview of what this deck covers" />
          </div>
          <div>
            <label>Assign to Classes</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
              {teacherYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  className={deckForm.targetYears.includes(yr) ? "btn-primary" : "btn-soft"}
                  onClick={() => toggleYearSelection(yr, setDeckForm)}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
            <strong>Flashcards ({deckForm.cards.length})</strong>
            <button
              type="button"
              className="btn-soft"
              onClick={() => setDeckForm((p) => ({ ...p, cards: [...p.cards, { question: "", answer: "", difficulty: "Medium" }] }))}
            >
              + Add Card
            </button>
          </div>

          <div className="fc-editor-list">
            {deckForm.cards.map((c, idx) => (
              <div key={idx} className="fc-editor-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>Card #{idx + 1}</strong>
                  {deckForm.cards.length > 1 && (
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ color: "#991b1b", padding: "3px 8px" }}
                      onClick={() => setDeckForm((p) => ({ ...p, cards: p.cards.filter((_, i) => i !== idx) }))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  placeholder="Question"
                  value={c.question}
                  onChange={(e) =>
                    setDeckForm((p) => ({
                      ...p,
                      cards: p.cards.map((item, i) => (i === idx ? { ...item, question: e.target.value } : item))
                    }))
                  }
                />
                <textarea
                  rows={2}
                  placeholder="Concise Answer"
                  value={c.answer}
                  onChange={(e) =>
                    setDeckForm((p) => ({
                      ...p,
                      cards: p.cards.map((item, i) => (i === idx ? { ...item, answer: e.target.value } : item))
                    }))
                  }
                />
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn-soft" style={{ flex: 1 }} disabled={savingDeck} onClick={() => handleSaveManualDeck("draft")}>
              Save as Draft
            </button>
            <button type="button" className="btn-primary" style={{ flex: 1 }} disabled={savingDeck} onClick={() => handleSaveManualDeck("published")}>
              {savingDeck ? "Saving..." : "Publish Deck"}
            </button>
          </div>
        </div>
      </Modal>

      {/* AI Flashcard Generator Modal */}
      <Modal open={aiOpen} title="AI Flashcard Generator (Draft Review Required)" onClose={() => setAiOpen(false)}>
        <div className="modal-form">
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className={aiForm.mode === "topic" ? "btn-primary" : "btn-soft"}
              style={{ flex: 1 }}
              onClick={() => setAiForm((p) => ({ ...p, mode: "topic" }))}
            >
              Topic-Based
            </button>
            <button
              type="button"
              className={aiForm.mode === "notes" ? "btn-primary" : "btn-soft"}
              style={{ flex: 1 }}
              onClick={() => setAiForm((p) => ({ ...p, mode: "notes" }))}
            >
              Notes-Based
            </button>
          </div>

          <form className="modal-form" onSubmit={handleGenerateAi}>
            <div className="modal-form-row">
              <div>
                <label>Subject</label>
                <select value={aiForm.subject} onChange={(e) => setAiForm((p) => ({ ...p, subject: e.target.value }))}>
                  {teacherSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label>Topic</label>
                <input value={aiForm.topic} onChange={(e) => setAiForm((p) => ({ ...p, topic: e.target.value }))} placeholder="e.g. Propositional Logic" required />
              </div>
            </div>

            <div className="modal-form-row">
              <div>
                <label>Difficulty</label>
                <select value={aiForm.difficulty} onChange={(e) => setAiForm((p) => ({ ...p, difficulty: e.target.value }))}>
                  {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label>Number of Cards</label>
                <select value={aiForm.count} onChange={(e) => setAiForm((p) => ({ ...p, count: Number(e.target.value) }))}>
                  {COUNTS.map((n) => <option key={n} value={n}>{n} Cards</option>)}
                </select>
              </div>
            </div>

            {aiForm.mode === "notes" && (
              <div>
                <label>Paste Lesson Notes (AI will only use facts from your notes)</label>
                <textarea
                  rows={4}
                  value={aiForm.notes}
                  onChange={(e) => setAiForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Paste lecture notes or study material text here..."
                  required
                />
              </div>
            )}

            <button type="submit" className="btn-primary btn-full" disabled={generating}>
              {generating ? <><Loader2 size={15} className="ai-spin" /> Generating Flashcards...</> : <><Sparkles size={15} /> Generate Draft Flashcards</>}
            </button>
          </form>

          {aiDraftCards.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid rgba(52,69,53,0.14)", paddingTop: 12 }}>
              <div>
                <label>Deck Title</label>
                <input value={aiForm.title} onChange={(e) => setAiForm((p) => ({ ...p, title: e.target.value }))} />
              </div>
              <div>
                <label>Assign to Classes</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  {teacherYears.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      className={aiForm.targetYears.includes(yr) ? "btn-primary" : "btn-soft"}
                      onClick={() => toggleYearSelection(yr, setAiForm)}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>Editable Preview ({aiDraftCards.length} Cards)</strong>
                <button
                  type="button"
                  className="btn-soft"
                  onClick={() => setAiDraftCards((p) => [...p, { question: "", answer: "", difficulty: "Medium" }])}
                >
                  + Add Card
                </button>
              </div>

              <div className="fc-editor-list">
                {aiDraftCards.map((c, idx) => (
                  <div key={idx} className="fc-editor-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <strong>Card #{idx + 1} ({c.difficulty})</strong>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button type="button" className="btn-soft" disabled={regenIdx !== -1} onClick={() => handleRegenerateSingleCard(idx)} style={{ padding: "3px 8px" }}>
                          <RefreshCw size={12} /> {regenIdx === idx ? "..." : "Regenerate"}
                        </button>
                        <button type="button" className="btn-soft" style={{ color: "#991b1b", padding: "3px 8px" }} onClick={() => setAiDraftCards((p) => p.filter((_, i) => i !== idx))}>
                          Remove
                        </button>
                      </div>
                    </div>
                    <input
                      value={c.question}
                      onChange={(e) => setAiDraftCards((p) => p.map((it, i) => (i === idx ? { ...it, question: e.target.value } : it)))}
                      placeholder="Question"
                    />
                    <textarea
                      rows={2}
                      value={c.answer}
                      onChange={(e) => setAiDraftCards((p) => p.map((it, i) => (i === idx ? { ...it, answer: e.target.value } : it)))}
                      placeholder="Answer"
                    />
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn-soft" style={{ flex: 1 }} disabled={savingDeck} onClick={() => handleSaveAiDeck("draft")}>
                  Save as Draft
                </button>
                <button type="button" className="btn-primary" style={{ flex: 1 }} disabled={savingDeck} onClick={() => handleSaveAiDeck("published")}>
                  {savingDeck ? "Publishing..." : "Approve & Publish"}
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Interactive Flip-Card Preview Modal */}
      <Modal open={Boolean(previewDeck)} title={`Preview — ${previewDeck?.title || ""}`} onClose={() => setPreviewDeck(null)}>
        {activePreviewCard && (
          <div className="fc-preview-wrap">
            <div className="fc-flip-scene" onClick={() => setFlipped((f) => !f)} role="button" tabIndex={0} onKeyDown={(e) => e.key === " " && setFlipped((f) => !f)}>
              <div className={`fc-flip-card ${flipped ? "is-flipped" : ""}`}>
                <div className="fc-flip-face fc-flip-front">
                  <span className="badge badge-sage">QUESTION · {activePreviewCard.difficulty}</span>
                  <h4>{activePreviewCard.question}</h4>
                  <small>Click or tap card to reveal answer</small>
                </div>
                <div className="fc-flip-face fc-flip-back">
                  <span className="badge badge-success">ANSWER</span>
                  <p>{activePreviewCard.answer}</p>
                  <small>Click or tap to flip back</small>
                </div>
              </div>
            </div>

            <div className="fc-preview-nav">
              <button
                type="button"
                className="btn-soft"
                disabled={previewIdx === 0}
                onClick={() => {
                  setPreviewIdx((i) => Math.max(0, i - 1));
                  setFlipped(false);
                }}
              >
                <ChevronLeft size={16} /> Prev
              </button>
              <span>Card {previewIdx + 1} of {previewDeck.cards.length}</span>
              <button
                type="button"
                className="btn-soft"
                disabled={previewIdx >= previewDeck.cards.length - 1}
                onClick={() => {
                  setPreviewIdx((i) => Math.min(previewDeck.cards.length - 1, i + 1));
                  setFlipped(false);
                }}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={Boolean(deleteTarget)} title="Confirm Delete Deck" onClose={() => setDeleteTarget(null)}>
        <div className="modal-form">
          <p>Are you sure you want to delete <strong>{deleteTarget?.title}</strong>? This action cannot be undone.</p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button type="button" className="btn-soft" onClick={() => setDeleteTarget(null)}>Cancel</button>
            <button type="button" className="btn-primary" style={{ background: "#b91c1c" }} onClick={handleConfirmDelete}>Delete Deck</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
