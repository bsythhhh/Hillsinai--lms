import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Layers, RotateCcw, Search, Shuffle } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

export default function StudentFlashcardsPanel({ showToast }) {
  const { user } = useAuth();
  const studentYear = user?.years?.[0] || "1st Year";

  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Study Modal state
  const [studyDeck, setStudyDeck] = useState(null);
  const [studyCards, setStudyCards] = useState([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [statusMap, setStatusMap] = useState({});
  const [completedView, setCompletedView] = useState(false);
  const [savingProg, setSavingProg] = useState(false);

  const loadDecks = async () => {
    setLoading(true);
    try {
      const res = await api.getStudentFlashcardDecks({ subject: subjectFilter });
      setDecks(res.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load flashcards", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDecks();
  }, [subjectFilter]);

  const subjects = useMemo(() => Array.from(new Set(decks.map((d) => d.subject).filter(Boolean))), [decks]);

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

  const openDeckToStudy = (deck, onlyDifficult = false) => {
    const initialMap = {};
    for (const item of deck.myProgress?.cardStatuses || []) {
      initialMap[String(item.cardId)] = item.status;
    }
    const baseCards = deck.cards || [];
    const targetCards = onlyDifficult
      ? baseCards.filter((c) => initialMap[String(c._id)] === "practice")
      : baseCards;

    if (!targetCards.length) {
      return showToast(onlyDifficult ? "No cards marked 'Need Practice' in this deck!" : "This deck has no cards yet");
    }

    setStudyDeck(deck);
    setStudyCards(targetCards);
    setStatusMap(initialMap);
    setCardIdx(0);
    setFlipped(false);
    setCompletedView(false);
  };

  const handleShuffle = () => {
    if (studyCards.length <= 1) return;
    const copy = [...studyCards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setStudyCards(copy);
    setCardIdx(0);
    setFlipped(false);
    showToast("Cards shuffled");
  };

  const handleMarkCard = async (status) => {
    const activeCard = studyCards[cardIdx];
    if (!activeCard || !studyDeck || savingProg) return;

    const cid = String(activeCard._id);
    const nextMap = { ...statusMap, [cid]: status };
    setStatusMap(nextMap);
    setSavingProg(true);

    try {
      const res = await api.saveStudentFlashcardProgress(studyDeck._id, { cardId: cid, status });
      setDecks((prev) =>
        prev.map((d) => (d._id === studyDeck._id ? { ...d, myProgress: res.data } : d))
      );
      setStudyDeck((prev) => (prev ? { ...prev, myProgress: res.data } : prev));
    } catch (err) {
      showToast(err.message || "Could not save progress", "error");
    } finally {
      setSavingProg(false);
    }

    if (cardIdx < studyCards.length - 1) {
      setCardIdx((i) => i + 1);
      setFlipped(false);
    } else {
      setCompletedView(true);
    }
  };

  const activeCard = studyCards[cardIdx] || null;
  const knownTotal = Object.values(statusMap).filter((v) => v === "known").length;
  const practiceTotal = Object.values(statusMap).filter((v) => v === "practice").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>Flashcards ({studentYear})</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>Interactive subject &amp; topic flashcards published by your faculty</p>
        </div>
        <div className="search-filters">
          <div className="search-box">
            <Search size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search decks or topics..." />
          </div>
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} aria-label="Filter subject">
            <option value="all">All Subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card-box"><p>Loading published flashcard decks...</p></div>
      ) : filteredDecks.length ? (
        <div className="cards-grid">
          {filteredDecks.map((deck) => {
            const prog = deck.myProgress || { knownCount: 0, practiceCount: 0, totalCards: deck.cards?.length || 0, progressPct: 0 };
            return (
              <article key={deck._id} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">{deck.subject}</span>
                  <span className="badge badge-info">{prog.totalCards} Cards</span>
                </div>
                <h3>{deck.title}</h3>
                <p>{deck.topic}{deck.description ? ` — ${deck.description}` : ""}</p>
                <div className="item-card-meta">
                  <span>By {deck.teacherName}</span>
                  <span>Published: {(deck.publishedAt || deck.createdAt || "").slice(0, 10)}</span>
                </div>
                <div style={{ margin: "8px 0" }}>
                  <div className="bar-row-head">
                    <span>Mastery Progress</span>
                    <span>{prog.knownCount}/{prog.totalCards} Known ({prog.progressPct}%)</span>
                  </div>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${prog.progressPct}%` }} /></div>
                </div>
                <div className="event-actions" style={{ flexWrap: "wrap", gap: 8 }}>
                  <button type="button" className="btn-primary" onClick={() => openDeckToStudy(deck, false)}>
                    <Layers size={14} /> Study Deck
                  </button>
                  {prog.practiceCount > 0 && (
                    <button type="button" className="btn-soft" onClick={() => openDeckToStudy(deck, true)}>
                      <RotateCcw size={14} /> Review Difficult ({prog.practiceCount})
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card-box">
          <EmptyState
            icon={Layers}
            title="No published flashcards yet"
            description={`Published flashcard decks assigned to ${studentYear} will appear here.`}
          />
        </div>
      )}

      {/* Interactive Study Player Modal */}
      <Modal
        open={Boolean(studyDeck)}
        title={`${studyDeck?.title || ""} — ${studyDeck?.subject || ""}`}
        onClose={() => setStudyDeck(null)}
      >
        {studyDeck && (
          <div className="fc-preview-wrap">
            {completedView ? (
              <div style={{ textAlign: "center", padding: "18px 10px", display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
                <CheckCircle2 size={38} color="#344535" />
                <h3>Deck Session Complete!</h3>
                <p style={{ fontSize: 13.5, color: "#5b705d" }}>
                  Your learning progress has been saved to your account.
                </p>
                <div className="att-mini-stats">
                  <span className="badge badge-success">I Know: {knownTotal}</span>
                  <span className="badge badge-warn">Need Practice: {practiceTotal}</span>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                  {practiceTotal > 0 && (
                    <button type="button" className="btn-primary" onClick={() => openDeckToStudy(studyDeck, true)}>
                      <RotateCcw size={14} /> Review Difficult Cards ({practiceTotal})
                    </button>
                  )}
                  <button type="button" className="btn-soft" onClick={() => openDeckToStudy(studyDeck, false)}>
                    Study Full Deck Again
                  </button>
                </div>
              </div>
            ) : activeCard ? (
              <>
                <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="badge badge-sage">Card {cardIdx + 1} of {studyCards.length}</span>
                  <button type="button" className="btn-soft" onClick={handleShuffle} style={{ padding: "5px 10px", fontSize: 12 }}>
                    <Shuffle size={13} /> Shuffle
                  </button>
                </div>

                <div className="bar-track" style={{ width: "100%" }}>
                  <div className="bar-fill" style={{ width: `${Math.round(((cardIdx + 1) / studyCards.length) * 100)}%` }} />
                </div>

                <div
                  className="fc-flip-scene"
                  onClick={() => setFlipped((f) => !f)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === " " && setFlipped((f) => !f)}
                >
                  <div className={`fc-flip-card ${flipped ? "is-flipped" : ""}`}>
                    <div className="fc-flip-face fc-flip-front">
                      <span className="badge badge-sage">QUESTION · {activeCard.difficulty || "Medium"}</span>
                      <h4>{activeCard.question}</h4>
                      <small>Tap card to flip and see answer</small>
                    </div>
                    <div className="fc-flip-face fc-flip-back">
                      <span className="badge badge-success">ANSWER</span>
                      <p>{activeCard.answer}</p>
                      <small>Mark your confidence below</small>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, width: "100%", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ flex: 1, borderColor: "#d97706", color: "#92400e" }}
                    disabled={savingProg}
                    onClick={() => handleMarkCard("practice")}
                  >
                    Need Practice
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ flex: 1 }}
                    disabled={savingProg}
                    onClick={() => handleMarkCard("known")}
                  >
                    I Know
                  </button>
                </div>

                <div className="fc-preview-nav">
                  <button
                    type="button"
                    className="btn-soft"
                    disabled={cardIdx === 0}
                    onClick={() => {
                      setCardIdx((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                  >
                    <ChevronLeft size={16} /> Previous
                  </button>
                  <span style={{ fontSize: 12, color: "#5b705d" }}>
                    Known: {knownTotal} · Practice: {practiceTotal}
                  </span>
                  <button
                    type="button"
                    className="btn-soft"
                    disabled={cardIdx >= studyCards.length - 1}
                    onClick={() => {
                      setCardIdx((i) => Math.min(studyCards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                  >
                    Next <ChevronRight size={16} />
                  </button>
                </div>
              </>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );
}
