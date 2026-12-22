import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, Eye, FileText, Upload } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import StudentSubjectPicker from "../../components/StudentSubjectPicker";

const STATUS_BADGE = {
  Submitted: "badge-success",
  "Not Submitted": "badge-danger",
  "Late Submitted": "badge-warn",
  Reviewed: "badge-info",
  "Marks Published": "badge-info"
};

export default function StudentModuleTestsPanel({ showToast }) {
  const { user } = useAuth();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState("");

  // Upload Answer Sheet Modal
  const [submitTarget, setSubmitTarget] = useState(null);
  const [answerFile, setAnswerFile] = useState(null);
  const [answerPreviewUrl, setAnswerPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  // In-app PDF Viewer
  const [pdfViewer, setPdfViewer] = useState({ open: false, title: "", url: "" });

  const loadTests = async () => {
    setLoading(true);
    try {
      const res = await api.getStudentModuleTests({ subject: "all" });
      setTests(res.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load module tests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTests();
  }, []);

  const visibleTests = useMemo(() => {
    if (!selectedSubject) return tests;
    return tests.filter((t) => t.subject === selectedSubject);
  }, [tests, selectedSubject]);

  const handleQuestionPaper = async (t, download = false) => {
    try {
      const rawBlob = await api.getModuleTestQuestionPaperBlob(t._id, download);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      const url = URL.createObjectURL(pdfBlob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = t.questionPaperName || `${t.title}-QuestionPaper.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setPdfViewer({ open: true, title: `${t.title} — Question Paper`, url, fileName: t.questionPaperName || `${t.title}.pdf` });
      }
    } catch (err) {
      showToast(err.message || "Could not open question paper", "error");
    }
  };

  const handleMyAnswerPdf = async (t, download = false) => {
    try {
      const myId = user.studentId || user.campusId;
      const rawBlob = await api.getModuleTestSubmissionBlob(t._id, myId, download);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      const url = URL.createObjectURL(pdfBlob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = t.mySubmission?.answerPdfName || "my-answer-sheet.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setPdfViewer({ open: true, title: `${t.title} — My Submitted Answer PDF`, url, fileName: t.mySubmission?.answerPdfName || "my-answer-sheet.pdf" });
      }
    } catch (err) {
      showToast(err.message || "Could not open your submitted PDF", "error");
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (uploading || !submitTarget) return;
    if (!answerFile) {
      return showToast("Please choose your completed answer-sheet PDF first.", "error");
    }
    setUploading(true);
    setUploadPct(0);
    try {
      const fd = new FormData();
      fd.append("answerPdf", answerFile);
      const res = await api.submitStudentModuleTest(submitTarget._id, fd, (evt) => {
        if (evt.total) setUploadPct(Math.round((evt.loaded * 100) / evt.total));
      });
      showToast(res.message || "Answer paper submitted successfully!");
      setSubmitTarget(null);
      setAnswerFile(null);
      if (answerPreviewUrl) URL.revokeObjectURL(answerPreviewUrl);
      setAnswerPreviewUrl("");
      loadTests();
    } catch (err) {
      showToast(err.message || "Submission failed", "error");
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {loading ? (
        <div className="card-box"><p>Loading published module tests...</p></div>
      ) : !selectedSubject ? (
        <StudentSubjectPicker
          title="Module Tests — Select Subject"
          subtitle="Click a subject to view question papers and submit your answer-sheet PDFs"
          items={tests}
          singularLabel="Module Test"
          pluralLabel="Module Tests"
          onSelectSubject={(subj) => setSelectedSubject(subj)}
        />
      ) : (
        <>
          <div className="card-box-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 style={{ fontSize: 20, color: "#1b261d" }}>{selectedSubject} — Module Tests</h2>
              <p style={{ fontSize: 13, color: "#5b705d" }}>Download theoretical question papers and submit your completed answer-sheet PDFs</p>
            </div>
            <button type="button" className="btn-soft" onClick={() => setSelectedSubject("")} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ArrowLeft size={14} /> All Subjects
            </button>
          </div>

          {visibleTests.length ? (
            <div className="cards-grid">
              {visibleTests.map((t) => {
            const st = t.myStatus || "Not Submitted";
            const canSubmit = st === "Not Submitted" || t.allowResubmission;
            return (
              <article key={t._id} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">{t.subject}</span>
                  <span className={`badge ${STATUS_BADGE[st] || "badge-danger"}`}>{st}</span>
                </div>
                <h3>{t.title}</h3>
                <p>{t.instructions || "Read the question paper carefully and upload your completed answer PDF."}</p>
                <div className="att-mini-stats" style={{ margin: "6px 0" }}>
                  <span className="att-mini-pill">Teacher: {t.teacherName}</span>
                  <span className="att-mini-pill">Test: {t.testDate}</span>
                  <span className="att-mini-pill">Deadline: {t.deadline}</span>
                  <span className="att-mini-pill">Total Marks: {t.totalMarks}</span>
                </div>

                {t.mySubmission && (
                  <div style={{ padding: "8px 10px", borderRadius: 10, background: "#f6f8f4", border: "1px solid rgba(52,69,53,0.12)", fontSize: 12.5, marginBottom: 8 }}>
                    <div><strong>Submitted File:</strong> {t.mySubmission.answerPdfName}</div>
                    {t.mySubmission.marks !== null && t.mySubmission.marks !== undefined && (
                      <div><strong>Marks:</strong> {t.mySubmission.marks} / {t.totalMarks}</div>
                    )}
                    {t.mySubmission.feedback && <div><strong>Feedback:</strong> {t.mySubmission.feedback}</div>}
                  </div>
                )}

                <div className="event-actions" style={{ flexWrap: "wrap", gap: 6 }}>
                  {t.hasQuestionPaper && (
                    <>
                      <button type="button" className="btn-soft" onClick={() => handleQuestionPaper(t, false)}>
                        <Eye size={14} /> View Question Paper
                      </button>
                      <button type="button" className="btn-soft" onClick={() => handleQuestionPaper(t, true)}>
                        <Download size={14} /> Download Paper
                      </button>
                    </>
                  )}
                  {t.mySubmission && (
                    <button type="button" className="btn-soft" onClick={() => handleMyAnswerPdf(t, false)}>
                      <Eye size={14} /> My Answer PDF
                    </button>
                  )}
                  {canSubmit && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setSubmitTarget(t);
                        setAnswerFile(null);
                        if (answerPreviewUrl) URL.revokeObjectURL(answerPreviewUrl);
                        setAnswerPreviewUrl("");
                      }}
                    >
                      <Upload size={14} /> {st === "Not Submitted" ? "Upload Answer PDF" : "Resubmit Answer PDF"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card-box">
          <EmptyState icon={FileText} title={`No module tests for ${selectedSubject}`} description="Published theoretical module tests for this subject will appear here." />
        </div>
      )}
        </>
      )}

      {/* Submit Answer PDF Modal */}
      <Modal
        open={Boolean(submitTarget)}
        title={`Submit Answer Sheet — ${submitTarget?.title || ""}`}
        onClose={() => setSubmitTarget(null)}
      >
        <form className="modal-form" onSubmit={handleUploadSubmit}>
          <div style={{ padding: 10, borderRadius: 10, background: "#fef3c7", color: "#92400e", fontSize: 12.5 }}>
            Upload your <strong>completed answer paper (.pdf)</strong> — do not re-upload the blank question paper.
          </div>
          <div>
            <label>Select Completed Answer Sheet (PDF only)</label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setAnswerFile(f);
                if (answerPreviewUrl) URL.revokeObjectURL(answerPreviewUrl);
                setAnswerPreviewUrl(f ? URL.createObjectURL(f) : "");
              }}
              required
            />
          </div>
          {answerFile && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <span className="badge badge-sage">{answerFile.name} ({Math.round(answerFile.size / 1024)} KB)</span>
              {answerPreviewUrl && (
                <button
                  type="button"
                  className="btn-soft"
                  onClick={() => setPdfViewer({ open: true, title: `Preview Answer — ${answerFile.name}`, url: answerPreviewUrl })}
                >
                  <Eye size={14} /> Preview Before Submit
                </button>
              )}
            </div>
          )}
          {uploading && uploadPct > 0 && (
            <div className="bar-track"><div className="bar-fill" style={{ width: `${uploadPct}%` }} /></div>
          )}
          <button type="submit" className="btn-primary btn-full" disabled={uploading}>
            {uploading ? `Uploading (${uploadPct}%)...` : "Submit Answer Paper"}
          </button>
        </form>
      </Modal>

      {/* Protected In-App PDF Viewer Modal */}
      <Modal
        open={pdfViewer.open}
        title={pdfViewer.title}
        onClose={() => {
          if (pdfViewer.url && pdfViewer.url !== answerPreviewUrl) URL.revokeObjectURL(pdfViewer.url);
          setPdfViewer({ open: false, title: "", url: "" });
        }}
      >
        {pdfViewer.url && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <a href={pdfViewer.url} target="_blank" rel="noreferrer" className="btn-soft">
                <Eye size={14} /> Open in New Tab
              </a>
              <a href={pdfViewer.url} download={pdfViewer.fileName || "document.pdf"} className="btn-primary">
                <Download size={14} /> Download PDF
              </a>
            </div>
            <iframe
              src={pdfViewer.url}
              title={pdfViewer.title}
              style={{ width: "100%", height: "66vh", border: "1px solid rgba(52,69,53,0.16)", borderRadius: 12 }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
