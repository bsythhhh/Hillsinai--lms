import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";

const BCA_SEMESTERS = ["1st Semester", "2nd Semester", "3rd Semester", "4th Semester", "5th Semester", "6th Semester"];
const TODAY = new Date().toISOString().slice(0, 10);

export default function FeesPanel({ showToast }) {
  const { user } = useAuth();
  const canManage = ["finance", "faculty"].includes(user?.role);

  const [fees, setFees] = useState([]);
  const [yearFilter, setYearFilter] = useState("all");
  const [semFilter, setSemFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [publishOpen, setPublishOpen] = useState(false);
  const [editFee, setEditFee] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [pubForm, setPubForm] = useState({ semester: "1st Semester", targetYear: "all", amount: 24500, date: TODAY });

  const getPaid = (f) => (f.paidAmount !== undefined ? Number(f.paidAmount) : f.status === "Paid" ? Number(f.amount) : 0);
  const getBalance = (f) => Math.max(0, Number(f.amount || 0) - getPaid(f));

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getFees();
      setFees(res.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = fees.filter((f) => {
    if (yearFilter !== "all" && (f.year || "1st Year") !== yearFilter) return false;
    if (semFilter !== "all" && (f.semester || "1st Semester") !== semFilter) return false;
    return true;
  });

  const byStudent = Array.from(
    filtered.reduce((map, f) => {
      if (!map.has(f.studentId)) map.set(f.studentId, []);
      map.get(f.studentId).push(f);
      return map;
    }, new Map()).entries()
  );

  const paidSum = filtered.reduce((a, b) => a + getPaid(b), 0);
  const pendingSum = filtered.reduce((a, b) => a + getBalance(b), 0);

  const openPaymentModal = (studentFees) => {
    const unpaid = studentFees
      .filter((x) => getBalance(x) > 0)
      .sort((a, b) => (a.semester || "").localeCompare(b.semester || ""));
    if (!unpaid.length) return;
    const target = unpaid[0];
    setPayModal({
      studentName: target.studentName,
      studentId: target.studentId,
      options: unpaid,
      feeId: target._id,
      amountGiven: getBalance(target),
      date: TODAY
    });
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    try {
      await api.updateFee(payModal.feeId, {
        addPayment: Number(payModal.amountGiven),
        date: payModal.date
      });
      showToast(`Recorded ₹${Number(payModal.amountGiven).toLocaleString()} payment for ${payModal.studentName}`);
      setPayModal(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handlePublishSemester = async (e) => {
    e.preventDefault();
    try {
      const res = await api.publishSemesterFee(pubForm);
      showToast(res.message || "Semester fee published");
      setPublishOpen(false);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await api.updateFee(editFee._id, {
        semester: editFee.semester,
        amount: Number(editFee.amount),
        paidAmount: Number(editFee.paidAmount ?? (editFee.status === "Paid" ? editFee.amount : 0)),
        date: editFee.date,
        status: editFee.status
      });
      showToast(`Updated fee for ${editFee.studentName}`);
      setEditFee(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteFee(id);
      showToast("Fee record removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="kpi-grid">
        <KpiCard label="Total Collected" value={`₹${paidSum.toLocaleString()}`} icon="fa-circle-check" />
        <KpiCard label="Pending Dues" value={`₹${pendingSum.toLocaleString()}`} icon="fa-hourglass-half" />
        <KpiCard label="Total Records" value={filtered.length} icon="fa-receipt" />
      </div>

      <div className="card-box">
        <div className="card-box-head">
          <div><h3>Semester Fee Ledger</h3><p>Grouped per student with previous unpaid balance tracking</p></div>
          <div className="search-filters">
            {user?.role !== "student" && (
              <>
                <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                  <option value="all">All Years</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                </select>
                <select value={semFilter} onChange={(e) => setSemFilter(e.target.value)}>
                  <option value="all">All Semesters</option>
                  {BCA_SEMESTERS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </>
            )}
            {canManage && <button type="button" className="btn-primary" onClick={() => setPublishOpen(true)}>+ Publish Semester Fee</button>}
          </div>
        </div>

        {loading ? <p>Loading fee records...</p> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Student</th><th>Year</th><th>Semester Breakdown</th><th>Previous Balance</th><th>Total Due</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {byStudent.length ? byStudent.map(([sid, list]) => {
                  const sorted = [...list].sort((a, b) => (a.semester || "").localeCompare(b.semester || ""));
                  const latest = sorted[sorted.length - 1];
                  const prevUnpaid = sorted.slice(0, -1).reduce((a, b) => a + getBalance(b), 0);
                  const totalDue = sorted.reduce((a, b) => a + getBalance(b), 0);
                  const totalPaidStudent = sorted.reduce((a, b) => a + getPaid(b), 0);
                  const allPaid = totalDue === 0;
                  const overallStatus = allPaid ? "Paid" : totalPaidStudent > 0 ? "Partial" : "Pending";
                  return (
                    <tr key={sid}>
                      <td><strong>{latest.studentName}</strong><br /><small>{sid}</small></td>
                      <td><span className="badge badge-sage">{latest.year || "1st Year"}</span></td>
                      <td>
                        {sorted.map((x) => {
                          const paid = getPaid(x);
                          const bal = getBalance(x);
                          return (
                            <div key={x._id} style={{ margin: "2px 0" }}>
                              <span className={`badge ${bal === 0 ? "badge-success" : "badge-warn"}`}>
                                {x.semester}: {bal === 0 ? `Paid (₹${x.amount.toLocaleString()})` : paid > 0 ? `Paid ₹${paid.toLocaleString()} · Bal ₹${bal.toLocaleString()}` : `Pending (₹${x.amount.toLocaleString()})`}
                              </span>
                            </div>
                          );
                        })}
                      </td>
                      <td>₹{prevUnpaid.toLocaleString()}</td>
                      <td><strong>₹{totalDue.toLocaleString()}</strong></td>
                      <td><span className={`badge ${allPaid ? "badge-success" : "badge-warn"}`}>{overallStatus}</span></td>
                      <td>
                        {canManage ? (
                          <div className="action-btns">
                            {!allPaid && <button type="button" className="btn-soft" onClick={() => openPaymentModal(sorted)}>Record Payment</button>}
                            <button type="button" className="icon-btn" onClick={() => setEditFee({ ...latest, paidAmount: getPaid(latest) })}><i className="fa-solid fa-pen" /></button>
                            <button type="button" className="icon-btn del" onClick={() => handleDelete(latest._id)}><i className="fa-solid fa-trash" /></button>
                          </div>
                        ) : "—"}
                      </td>
                    </tr>
                  );
                }) : <tr><td colSpan={7}>No fee records found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={publishOpen} title="Publish Semester Fee to Students" onClose={() => setPublishOpen(false)}>
        <form className="modal-form" onSubmit={handlePublishSemester}>
          <div className="modal-form-row">
            <div><label>Semester</label><select value={pubForm.semester} onChange={(e) => setPubForm((p) => ({ ...p, semester: e.target.value }))}>{BCA_SEMESTERS.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label>Target Year</label><select value={pubForm.targetYear} onChange={(e) => setPubForm((p) => ({ ...p, targetYear: e.target.value }))}><option value="all">All Years</option><option>1st Year</option><option>2nd Year</option><option>3rd Year</option></select></div>
          </div>
          <div className="modal-form-row">
            <div><label>Amount (₹)</label><input type="number" min={100} value={pubForm.amount} onChange={(e) => setPubForm((p) => ({ ...p, amount: e.target.value }))} required /></div>
            <div><label>Due Date</label><input type="date" value={pubForm.date} onChange={(e) => setPubForm((p) => ({ ...p, date: e.target.value }))} required /></div>
          </div>
          <button type="submit" className="btn-primary btn-full">Publish to Selected Students</button>
        </form>
      </Modal>

      <Modal open={Boolean(payModal)} title={`Record Payment — ${payModal?.studentName || ""}`} onClose={() => setPayModal(null)}>
        {payModal && (() => {
          const selected = payModal.options.find((o) => o._id === payModal.feeId) || payModal.options[0];
          const bal = selected ? getBalance(selected) : 0;
          const paidSoFar = selected ? getPaid(selected) : 0;
          return (
            <form className="modal-form" onSubmit={handleRecordPayment}>
              <div>
                <label>Semester</label>
                <select
                  value={payModal.feeId}
                  onChange={(e) => {
                    const nextFee = payModal.options.find((o) => o._id === e.target.value);
                    setPayModal((p) => ({ ...p, feeId: e.target.value, amountGiven: nextFee ? getBalance(nextFee) : 0 }));
                  }}
                >
                  {payModal.options.map((o) => (
                    <option key={o._id} value={o._id}>
                      {o.semester} (Balance ₹{getBalance(o).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ padding: "8px 10px", borderRadius: 10, background: "var(--cream)", fontSize: 12.5, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                <span>Total: <strong>₹{selected?.amount?.toLocaleString()}</strong></span>
                <span>Paid: <strong>₹{paidSoFar.toLocaleString()}</strong></span>
                <span>Balance: <strong>₹{bal.toLocaleString()}</strong></span>
              </div>
              <div className="modal-form-row">
                <div>
                  <label>Amount Given Now (₹)</label>
                  <input
                    type="number"
                    min={1}
                    max={bal}
                    value={payModal.amountGiven}
                    onChange={(e) => setPayModal((p) => ({ ...p, amountGiven: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label>Payment Date</label>
                  <input type="date" value={payModal.date} onChange={(e) => setPayModal((p) => ({ ...p, date: e.target.value }))} required />
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-soft" style={{ flex: 1 }} onClick={() => setPayModal((p) => ({ ...p, amountGiven: Math.ceil(bal / 2) }))}>
                  Half (₹{Math.ceil(bal / 2).toLocaleString()})
                </button>
                <button type="button" className="btn-soft" style={{ flex: 1 }} onClick={() => setPayModal((p) => ({ ...p, amountGiven: bal }))}>
                  Full Balance (₹{bal.toLocaleString()})
                </button>
              </div>
              <button type="submit" className="btn-primary btn-full">Save Payment</button>
            </form>
          );
        })()}
      </Modal>

      <Modal open={Boolean(editFee)} title={`Edit Fee — ${editFee?.studentName || ""}`} onClose={() => setEditFee(null)}>
        {editFee && (
          <form className="modal-form" onSubmit={handleSaveEdit}>
            <div className="modal-form-row">
              <div><label>Semester</label><select value={editFee.semester} onChange={(e) => setEditFee((p) => ({ ...p, semester: e.target.value }))}>{BCA_SEMESTERS.map((s) => <option key={s}>{s}</option>)}</select></div>
              <div><label>Status</label><select value={editFee.status} onChange={(e) => setEditFee((p) => ({ ...p, status: e.target.value }))}><option>Pending</option><option>Partial</option><option>Paid</option></select></div>
            </div>
            <div className="modal-form-row">
              <div><label>Total Amount (₹)</label><input type="number" min={100} value={editFee.amount} onChange={(e) => setEditFee((p) => ({ ...p, amount: e.target.value }))} required /></div>
              <div><label>Paid Amount (₹)</label><input type="number" min={0} max={editFee.amount} value={editFee.paidAmount ?? 0} onChange={(e) => setEditFee((p) => ({ ...p, paidAmount: e.target.value }))} required /></div>
            </div>
            <div><label>Date</label><input type="date" value={editFee.date} onChange={(e) => setEditFee((p) => ({ ...p, date: e.target.value }))} required /></div>
            <button type="submit" className="btn-primary btn-full">Save Changes</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
