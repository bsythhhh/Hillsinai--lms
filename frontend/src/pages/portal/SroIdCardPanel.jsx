import React, { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  ImagePlus,
  Layers,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users
} from "lucide-react";
import QRCode from "qrcode";
import { api, resolveMediaUrl } from "../../services/api";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import StudentIdCardPreview from "../../components/StudentIdCardPreview";

const STATUS_BADGE = {
  "Not Created": "badge-sage",
  Draft: "badge-warn",
  Published: "badge-success",
  Unpublished: "badge-warn",
  Revoked: "badge-danger"
};

const COLOR_PRESETS = [
  { name: "Hillsinai Forest", primaryColor: "#1C241B", accentColor: "#91AA86", bgColor: "#FFFFFF", textColor: "#141E14" },
  { name: "Sage & Charcoal", primaryColor: "#344535", accentColor: "#759268", bgColor: "#F9FBF7", textColor: "#141E14" },
  { name: "Classic Royal", primaryColor: "#1B261D", accentColor: "#C8A951", bgColor: "#FFFDF7", textColor: "#141E14" }
];

export default function SroIdCardPanel({ showToast }) {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({
    totalStudents: 0,
    created: 0,
    published: 0,
    pending: 0,
    draft: 0,
    unpublished: 0
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState("All");
  const [filterYear, setFilterYear] = useState("All");
  const [filterAcademicYear, setFilterAcademicYear] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");

  // Bulk Selection & Publishing
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkModal, setBulkModal] = useState(false);
  const [bulkSettings, setBulkSettings] = useState({
    academicYear: "2026-2027",
    issueDate: new Date().toISOString().slice(0, 10),
    expiryDate: `${new Date().getFullYear() + 1}-05-31`
  });
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkResults, setBulkResults] = useState([]);

  // Designer / Editor state
  const [activeRow, setActiveRow] = useState(null);
  const [previewSide, setPreviewSide] = useState("front");
  const [previewQr, setPreviewQr] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cardForm, setCardForm] = useState(null);

  // Quick Preview Modal
  const [quickPreviewCard, setQuickPreviewCard] = useState(null);
  const [quickPreviewSide, setQuickPreviewSide] = useState("front");

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.sroGetIdCardDashboard();
      setRows(res.data || []);
      setStats(res.stats || {});
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to load ID card dashboard", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const st = r.student;
      const card = r.card;
      if (filterDept !== "All" && (card?.dept || st.dept) !== filterDept) return false;
      if (filterYear !== "All" && (card?.year || st.year) !== filterYear) return false;
      if (filterAcademicYear !== "All" && (card?.academicYear || "2026-2027") !== filterAcademicYear) return false;
      if (filterStatus !== "All" && r.cardStatus !== filterStatus) return false;
      if (q) {
        const hay = `${st.name} ${st.studentId} ${st.dept} ${card?.idCardNumber || ""} ${card?.cardCode || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, filterDept, filterYear, filterAcademicYear, filterStatus]);

  const openDesigner = async (row) => {
    const st = row.student;
    const c = row.card;
    const nextForm = {
      studentId: st.studentId,
      studentName: c?.studentName || st.name,
      registerNumber: c?.registerNumber || st.studentId,
      idCardNumber: c?.idCardNumber || `HS-${st.studentId}`,
      dept: c?.dept || st.dept || "Work Integrated BCA",
      course: c?.course || st.dept || "Work Integrated BCA",
      year: c?.year || st.year || "1st Year",
      academicYear: c?.academicYear || "2026-2027",
      bloodGroup: c?.bloodGroup || st.bloodGroup || "",
      photoUrl: c?.photoUrl || st.photoUrl || "",
      photoPosition: c?.photoPosition || { zoom: 1, offsetX: 0, offsetY: 0 },
      institutionName: c?.institutionName || "HILLSINAI FINISHING SCHOOL & SMART CAMPUS",
      institutionAddress: c?.institutionAddress || "Markaz Knowledge City, Kozhikode, Kerala 673580",
      institutionContact: c?.institutionContact || "+91 7025494000 · info@hillsinai.com",
      authorizedSignatory: c?.authorizedSignatory || "Student Relation Officer",
      instructions:
        c?.instructions ||
        "This card must be carried on campus at all times. Non-transferable. If found, please return to Hillsinai Administration.",
      issueDate: c?.issueDate || new Date().toISOString().slice(0, 10),
      expiryDate: c?.expiryDate || `${new Date().getFullYear() + 1}-05-31`,
      design: c?.design || COLOR_PRESETS[0],
      cardCode: c?.cardCode || "PREVIEW",
      status: c?.status || "Not Created",
      qrDataUrl: c?.qrDataUrl || ""
    };
    setActiveRow(row);
    setCardForm(nextForm);
    setPreviewSide("front");
    if (!nextForm.qrDataUrl) {
      const qr = await QRCode.toDataURL(`https://hillsinai-lms.vercel.app/verify-id-card/${nextForm.cardCode}`, { width: 160, margin: 1 }).catch(() => "");
      setPreviewQr(qr);
    } else {
      setPreviewQr(nextForm.qrDataUrl);
    }
  };

  // Client-side square/portrait crop & resize before permanent upload
  const cropAndUploadPhoto = async (file) => {
    if (!file || !cardForm) return;
    if (!file.type.startsWith("image/")) {
      return showToast("Please select a valid image file (JPG, PNG, WEBP)", "error");
    }
    setUploadingPhoto(true);
    try {
      const bitmap = await createImageBitmap(file);
      const targetW = 420;
      const targetH = 500;
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");

      const srcRatio = bitmap.width / bitmap.height;
      const dstRatio = targetW / targetH;
      let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;
      if (srcRatio > dstRatio) {
        sw = bitmap.height * dstRatio;
        sx = (bitmap.width - sw) / 2;
      } else {
        sh = bitmap.width / dstRatio;
        sy = (bitmap.height - sh) / 2;
      }
      ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, targetW, targetH);

      const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.92));
      const fd = new FormData();
      fd.append("photo", blob, `${cardForm.studentId}-photo.jpg`);
      const res = await api.sroUploadStudentPhoto(cardForm.studentId, fd);

      setCardForm((prev) => ({
        ...prev,
        photoUrl: res.photoUrl,
        photoPosition: { zoom: 1, offsetX: 0, offsetY: 0 }
      }));
      showToast("Student photograph uploaded and saved!");
      loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Photo upload failed", "error");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveDraft = async () => {
    if (saving || !cardForm) return;
    setSaving(true);
    try {
      const res = await api.sroSaveIdCard(cardForm);
      const saved = res.data;
      setCardForm((p) => ({ ...p, ...saved }));
      showToast("ID card saved as draft");
      loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to save ID card", "error");
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (saving || !cardForm) return;
    if (!cardForm.photoUrl) {
      return showToast("Photo Not Uploaded. Please upload the student's real photograph before publishing.", "error");
    }
    setSaving(true);
    try {
      await api.sroSaveIdCard(cardForm);
      const res = await api.sroPublishIdCard(cardForm.studentId);
      const published = res.data;
      setCardForm((p) => ({ ...p, ...published }));
      showToast(`Published ID card for ${cardForm.studentName}!`);
      loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Publish failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async (studentId) => {
    try {
      await api.sroUnpublishIdCard(studentId);
      if (cardForm?.studentId === studentId) {
        setCardForm((p) => ({ ...p, status: "Unpublished" }));
      }
      showToast("ID card unpublished");
      loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to unpublish", "error");
    }
  };

  const handleRevoke = async (studentId) => {
    const reason = window.prompt("Enter reason for revoking this ID card:", "Lost / Replaced card");
    if (reason === null) return;
    try {
      await api.sroRevokeIdCard(studentId, reason);
      if (cardForm?.studentId === studentId) {
        setCardForm((p) => ({ ...p, status: "Revoked" }));
      }
      showToast("ID card revoked");
      loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Revoke failed", "error");
    }
  };

  const handleReactivate = async (studentId) => {
    try {
      await api.sroReactivateIdCard(studentId);
      if (cardForm?.studentId === studentId) {
        setCardForm((p) => ({ ...p, status: "Published" }));
      }
      showToast("ID card reactivated & published");
      loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Reactivate failed", "error");
    }
  };

  const handleDownloadPdf = async (studentId, cardCode = "ID-Card") => {
    try {
      const raw = await api.getIdCardPdfBlob(studentId, true);
      const blob = raw.type === "application/pdf" ? raw : new Blob([raw], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${cardCode || studentId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      showToast(err?.response?.data?.message || "Save the card first before downloading PDF", "error");
    }
  };

  const handleBulkPublish = async (e) => {
    e.preventDefault();
    if (bulkRunning || selectedIds.length === 0) return;
    setBulkRunning(true);
    setBulkResults([]);
    try {
      const res = await api.sroBulkPublishIdCards(selectedIds, bulkSettings);
      setBulkResults(res.results || []);
      const okCount = (res.results || []).filter((r) => r.success).length;
      showToast(`Bulk publishing complete: ${okCount}/${selectedIds.length} published.`);
      loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Bulk publish failed", "error");
    } finally {
      setBulkRunning(false);
    }
  };

  if (activeRow && cardForm) {
    const isPublished = cardForm.status === "Published";
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="card-box">
          <div className="card-box-head" style={{ marginBottom: 0 }}>
            <div>
              <h3>ID Card Designer — {cardForm.studentName} ({cardForm.studentId})</h3>
              <p>Upload/crop student photograph, customize card details &amp; colours, preview Front/Back, and publish.</p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn-soft" onClick={() => { setActiveRow(null); setCardForm(null); }}>
                ← Back to Students
              </button>
              <button type="button" className="btn-soft" disabled={saving} onClick={handleSaveDraft}>
                Save Draft
              </button>
              {cardForm.cardCode && cardForm.cardCode !== "PREVIEW" && (
                <button type="button" className="btn-soft" onClick={() => handleDownloadPdf(cardForm.studentId, cardForm.cardCode)}>
                  <Download size={14} /> Download PDF
                </button>
              )}
              {isPublished ? (
                <>
                  <button type="button" className="btn-primary" disabled={saving} onClick={handlePublish}>
                    <RefreshCw size={14} /> Republish Updated Card
                  </button>
                  <button type="button" className="btn-soft" onClick={() => handleUnpublish(cardForm.studentId)}>
                    Unpublish
                  </button>
                </>
              ) : (
                <button type="button" className="btn-primary" disabled={saving} onClick={handlePublish}>
                  <Send size={14} /> {saving ? "Publishing..." : "Publish ID Card"}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overview-grid">
          {/* Left: Form & Photo Manager */}
          <div className="card-box" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ padding: 14, borderRadius: 12, background: "#f5f7f3", border: "1px solid #dfe6dc" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div>
                  <strong style={{ fontSize: 13.5, color: "#141e14" }}>Student Photograph (Required)</strong>
                  <div style={{ fontSize: 12, color: cardForm.photoUrl ? "#065f46" : "#b91c1c" }}>
                    {cardForm.photoUrl ? "Real photograph saved in cloud storage" : "Photo Not Uploaded — upload required before publishing"}
                  </div>
                </div>
                <label className="btn-primary" style={{ cursor: "pointer", margin: 0 }}>
                  <ImagePlus size={14} />
                  <span>{uploadingPhoto ? "Uploading..." : cardForm.photoUrl ? "Replace Photo" : "Upload Photo"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: "none" }}
                    onChange={(e) => cropAndUploadPhoto(e.target.files?.[0])}
                  />
                </label>
              </div>

              {cardForm.photoUrl && (
                <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600 }}>Zoom ({cardForm.photoPosition?.zoom || 1}x)</label>
                    <input
                      type="range"
                      min="1"
                      max="1.8"
                      step="0.05"
                      value={cardForm.photoPosition?.zoom || 1}
                      onChange={(e) =>
                        setCardForm((p) => ({
                          ...p,
                          photoPosition: { ...p.photoPosition, zoom: Number(e.target.value) }
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600 }}>Horizontal ({cardForm.photoPosition?.offsetX || 0}px)</label>
                    <input
                      type="range"
                      min="-25"
                      max="25"
                      step="1"
                      value={cardForm.photoPosition?.offsetX || 0}
                      onChange={(e) =>
                        setCardForm((p) => ({
                          ...p,
                          photoPosition: { ...p.photoPosition, offsetX: Number(e.target.value) }
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600 }}>Vertical ({cardForm.photoPosition?.offsetY || 0}px)</label>
                    <input
                      type="range"
                      min="-25"
                      max="25"
                      step="1"
                      value={cardForm.photoPosition?.offsetY || 0}
                      onChange={(e) =>
                        setCardForm((p) => ({
                          ...p,
                          photoPosition: { ...p.photoPosition, offsetY: Number(e.target.value) }
                        }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="modal-form">
              <div className="modal-form-row">
                <div>
                  <label>Student Full Name</label>
                  <input value={cardForm.studentName} onChange={(e) => setCardForm((p) => ({ ...p, studentName: e.target.value }))} />
                </div>
                <div>
                  <label>Register Number</label>
                  <input value={cardForm.registerNumber} onChange={(e) => setCardForm((p) => ({ ...p, registerNumber: e.target.value }))} />
                </div>
              </div>
              <div className="modal-form-row">
                <div>
                  <label>Student ID Number</label>
                  <input value={cardForm.idCardNumber} onChange={(e) => setCardForm((p) => ({ ...p, idCardNumber: e.target.value }))} />
                </div>
                <div>
                  <label>Blood Group (If Authorized)</label>
                  <input value={cardForm.bloodGroup} onChange={(e) => setCardForm((p) => ({ ...p, bloodGroup: e.target.value }))} placeholder="e.g. O+ (optional)" />
                </div>
              </div>
              <div className="modal-form-row">
                <div>
                  <label>Department</label>
                  <input value={cardForm.dept} onChange={(e) => setCardForm((p) => ({ ...p, dept: e.target.value }))} />
                </div>
                <div>
                  <label>Course</label>
                  <input value={cardForm.course} onChange={(e) => setCardForm((p) => ({ ...p, course: e.target.value }))} />
                </div>
              </div>
              <div className="modal-form-row">
                <div>
                  <label>Class / Year</label>
                  <select value={cardForm.year} onChange={(e) => setCardForm((p) => ({ ...p, year: e.target.value }))}>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                  </select>
                </div>
                <div>
                  <label>Academic Year</label>
                  <input value={cardForm.academicYear} onChange={(e) => setCardForm((p) => ({ ...p, academicYear: e.target.value }))} />
                </div>
              </div>
              <div className="modal-form-row">
                <div>
                  <label>Card Issue Date</label>
                  <input type="date" value={cardForm.issueDate} onChange={(e) => setCardForm((p) => ({ ...p, issueDate: e.target.value }))} />
                </div>
                <div>
                  <label>Card Expiry Date</label>
                  <input type="date" value={cardForm.expiryDate} onChange={(e) => setCardForm((p) => ({ ...p, expiryDate: e.target.value }))} />
                </div>
              </div>
              <div className="modal-form-row">
                <div>
                  <label>Institution Name</label>
                  <input value={cardForm.institutionName} onChange={(e) => setCardForm((p) => ({ ...p, institutionName: e.target.value }))} />
                </div>
                <div>
                  <label>Authorized Signature Name</label>
                  <input value={cardForm.authorizedSignatory} onChange={(e) => setCardForm((p) => ({ ...p, authorizedSignatory: e.target.value }))} />
                </div>
              </div>
              <div className="modal-form-row">
                <div>
                  <label>Institution Address</label>
                  <input value={cardForm.institutionAddress} onChange={(e) => setCardForm((p) => ({ ...p, institutionAddress: e.target.value }))} />
                </div>
                <div>
                  <label>Institution Contact Details</label>
                  <input value={cardForm.institutionContact} onChange={(e) => setCardForm((p) => ({ ...p, institutionContact: e.target.value }))} />
                </div>
              </div>
              <div>
                <label>Back Side Instructions</label>
                <textarea rows={2} value={cardForm.instructions} onChange={(e) => setCardForm((p) => ({ ...p, instructions: e.target.value }))} />
              </div>

              <div>
                <label>Card Colour Theme</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      className="btn-soft"
                      onClick={() => setCardForm((p) => ({ ...p, design: { ...preset } }))}
                    >
                      <span style={{ width: 12, height: 12, borderRadius: "50%", background: preset.primaryColor, display: "inline-block" }} />
                      {preset.name}
                    </button>
                  ))}
                  <input
                    type="color"
                    title="Primary Color"
                    value={cardForm.design?.primaryColor || "#1C241B"}
                    onChange={(e) => setCardForm((p) => ({ ...p, design: { ...p.design, primaryColor: e.target.value } }))}
                    style={{ width: 38, height: 34, padding: 2 }}
                  />
                  <input
                    type="color"
                    title="Accent Color"
                    value={cardForm.design?.accentColor || "#91AA86"}
                    onChange={(e) => setCardForm((p) => ({ ...p, design: { ...p.design, accentColor: e.target.value } }))}
                    style={{ width: 38, height: 34, padding: 2 }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Front & Back Preview */}
          <div className="card-box" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <h3 style={{ margin: 0 }}>Live Card Preview</h3>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className={previewSide === "front" ? "btn-primary" : "btn-soft"} onClick={() => setPreviewSide("front")}>
                  Front Side
                </button>
                <button type="button" className={previewSide === "back" ? "btn-primary" : "btn-soft"} onClick={() => setPreviewSide("back")}>
                  Back Side
                </button>
              </div>
            </div>
            <StudentIdCardPreview card={cardForm} side={previewSide} qrDataUrl={previewQr} />
            <div style={{ textAlign: "center", fontSize: 12, color: "#5b705d" }}>
              Status: <strong>{cardForm.status}</strong> · Standard Printable CR80 ID Card Layout
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <CreditCard size={20} color="#344535" />
              Student ID Card Management
            </h3>
            <p>Upload real student photographs, design personalized front &amp; back ID cards, and publish individually or in bulk.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {selectedIds.length > 0 && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => { setBulkResults([]); setBulkModal(true); }}
              >
                <Layers size={14} /> <span>Bulk Publish ({selectedIds.length})</span>
              </button>
            )}
            <button type="button" className="btn-soft" onClick={loadDashboard} disabled={loading}>
              <RefreshCw size={14} /> <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Total Students" value={stats.totalStudents} subtext="Registered in LMS" iconComponent={Users} />
        <KpiCard label="ID Cards Created" value={stats.created} subtext={`${stats.draft} Draft · ${stats.unpublished} Unpublished`} iconComponent={CreditCard} />
        <KpiCard label="Published ID Cards" value={stats.published} subtext="Live in Student Portal" iconComponent={CheckCircle2} />
        <KpiCard label="Pending ID Cards" value={stats.pending} subtext="Awaiting creation or publish" iconComponent={FileCheck2} />
      </div>

      <div className="card-box">
        <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1.6fr) repeat(4, minmax(120px, 1fr))", gap: 10, marginBottom: 16 }}>
          <div className="search-box" style={{ width: "100%", maxWidth: "100%" }}>
            <Search size={14} />
            <input style={{ width: "100%" }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student name or register no..." />
          </div>
          <select value={filterDept} onChange={(e) => setFilterDept(e.target.value)} style={{ height: 38, borderRadius: 10, border: "1px solid #d5ddd1", padding: "0 10px" }}>
            <option value="All">All Departments</option>
            <option value="Work Integrated BCA">Work Integrated BCA</option>
          </select>
          <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)} style={{ height: 38, borderRadius: 10, border: "1px solid #d5ddd1", padding: "0 10px" }}>
            <option value="All">All Years</option>
            <option value="1st Year">1st Year</option>
            <option value="2nd Year">2nd Year</option>
            <option value="3rd Year">3rd Year</option>
          </select>
          <select value={filterAcademicYear} onChange={(e) => setFilterAcademicYear(e.target.value)} style={{ height: 38, borderRadius: 10, border: "1px solid #d5ddd1", padding: "0 10px" }}>
            <option value="All">All Academic Years</option>
            <option value="2026-2027">2026-2027</option>
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={{ height: 38, borderRadius: 10, border: "1px solid #d5ddd1", padding: "0 10px" }}>
            <option value="All">All Statuses</option>
            <option value="Not Created">Not Created</option>
            <option value="Draft">Draft</option>
            <option value="Published">Published</option>
            <option value="Unpublished">Unpublished</option>
            <option value="Revoked">Revoked</option>
          </select>
        </div>

        {loading ? (
          <p>Loading student ID cards...</p>
        ) : filteredRows.length === 0 ? (
          <EmptyState iconComponent={CreditCard} title="No Students Match Filters" description="Adjust your search or filters to view LMS students." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filteredRows.length && filteredRows.length > 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? filteredRows.map((r) => r.student.studentId) : [])
                      }
                    />
                  </th>
                  <th>Photo</th>
                  <th>Student</th>
                  <th>Dept &amp; Course</th>
                  <th>Year &amp; AY</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const st = row.student;
                  const card = row.card;
                  const photo = resolveMediaUrl(row.effectivePhotoUrl);
                  return (
                    <tr key={st.studentId}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(st.studentId)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, st.studentId] : prev.filter((id) => id !== st.studentId)
                            )
                          }
                        />
                      </td>
                      <td>
                        {photo ? (
                          <img src={photo} alt={st.name} style={{ width: 42, height: 48, objectFit: "cover", borderRadius: 8, border: "1px solid #d5ddd1" }} />
                        ) : (
                          <span className="badge badge-danger" style={{ whiteSpace: "nowrap" }}>Photo Not Uploaded</span>
                        )}
                      </td>
                      <td>
                        <strong>{st.name}</strong>
                        <div><small>{st.studentId}</small></div>
                      </td>
                      <td>
                        <div>{card?.dept || st.dept}</div>
                        <small>{card?.course || st.dept}</small>
                      </td>
                      <td>
                        <div>{card?.year || st.year}</div>
                        <small>{card?.academicYear || "2026-2027"}</small>
                      </td>
                      <td>
                        <span className={`badge ${STATUS_BADGE[row.cardStatus] || "badge-sage"}`}>{row.cardStatus}</span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" className="btn-primary" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => openDesigner(row)}>
                            <Edit3 size={13} /> Design / Edit
                          </button>
                          {card && (
                            <>
                              <button
                                type="button"
                                className="btn-soft"
                                style={{ padding: "6px 10px", fontSize: 12 }}
                                onClick={() => { setQuickPreviewCard(card); setQuickPreviewSide("front"); }}
                              >
                                <Eye size={13} /> Preview
                              </button>
                              <button
                                type="button"
                                className="btn-soft"
                                style={{ padding: "6px 10px", fontSize: 12 }}
                                onClick={() => handleDownloadPdf(st.studentId, card.cardCode)}
                              >
                                <Download size={13} /> PDF
                              </button>
                              {card.status === "Published" ? (
                                <button type="button" className="btn-danger" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => handleRevoke(st.studentId)}>
                                  <ShieldAlert size={13} /> Revoke
                                </button>
                              ) : card.status === "Revoked" ? (
                                <button type="button" className="btn-soft" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => handleReactivate(st.studentId)}>
                                  <ShieldCheck size={13} /> Reactivate
                                </button>
                              ) : null}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(quickPreviewCard)} title={quickPreviewCard ? `${quickPreviewCard.studentName} (${quickPreviewCard.cardCode})` : "ID Card Preview"} onClose={() => setQuickPreviewCard(null)}>
        {quickPreviewCard && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className={quickPreviewSide === "front" ? "btn-primary" : "btn-soft"} onClick={() => setQuickPreviewSide("front")}>Front Side</button>
              <button type="button" className={quickPreviewSide === "back" ? "btn-primary" : "btn-soft"} onClick={() => setQuickPreviewSide("back")}>Back Side</button>
            </div>
            <StudentIdCardPreview card={quickPreviewCard} side={quickPreviewSide} />
          </div>
        )}
      </Modal>

      <Modal open={bulkModal} title={`Bulk Publish Personalized ID Cards (${selectedIds.length} students)`} onClose={() => setBulkModal(false)}>
        <form className="modal-form" onSubmit={handleBulkPublish}>
          <p style={{ fontSize: 13, color: "#5b705d" }}>
            Generates and publishes a separate personalized ID card for each selected student using their own real photograph and database record. Students without a photograph are safely skipped.
          </p>
          <div className="modal-form-row">
            <div>
              <label>Academic Year</label>
              <input value={bulkSettings.academicYear} onChange={(e) => setBulkSettings((p) => ({ ...p, academicYear: e.target.value }))} />
            </div>
            <div>
              <label>Issue Date</label>
              <input type="date" value={bulkSettings.issueDate} onChange={(e) => setBulkSettings((p) => ({ ...p, issueDate: e.target.value }))} />
            </div>
          </div>
          <div>
            <label>Expiry Date</label>
            <input type="date" value={bulkSettings.expiryDate} onChange={(e) => setBulkSettings((p) => ({ ...p, expiryDate: e.target.value }))} />
          </div>

          {bulkResults.length > 0 && (
            <div style={{ maxHeight: 180, overflowY: "auto", border: "1px solid #dfe6dc", borderRadius: 10, padding: 10, fontSize: 12.5 }}>
              {bulkResults.map((r) => (
                <div key={r.studentId} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderBottom: "1px dashed #eef2ec" }}>
                  <span><strong>{r.name}</strong> ({r.studentId})</span>
                  <span style={{ color: r.success ? "#065f46" : "#b91c1c", fontWeight: 600 }}>{r.message}</span>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-soft" onClick={() => setBulkModal(false)}>Close</button>
            <button type="submit" className="btn-primary" disabled={bulkRunning}>
              <Upload size={14} /> <span>{bulkRunning ? "Publishing..." : "Publish Selected Cards"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
