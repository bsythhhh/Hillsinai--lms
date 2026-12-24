import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import DataTable from "../../components/DataTable";
import Modal from "../../components/Modal";
import { exportTableToPdf } from "../../utils/exportPdf";
import { formatIndianPhoneInput, getIndianPhoneError } from "../../utils/phone";

export default function StudentsPanel({ showToast }) {
  const { user } = useAuth();
  const canEdit = ["coordinator", "sro"].includes(user?.role);

  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ studentId: "", universityId: "", name: "", dept: "Work Integrated BCA", year: "1st Year", gender: "Female", phone: "+91 ", email: "" });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getStudents({ search: search || undefined, year: yearFilter });
      setStudents(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, yearFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({ studentId: `HS-2026-${101 + students.length}`, universityId: "", name: "", dept: "Work Integrated BCA", year: "1st Year", gender: "Female", phone: "+91 ", email: "" });
    setModalOpen(true);
  };

  const openEdit = (st) => {
    setEditing(st);
    setForm({ studentId: st.studentId, universityId: st.universityId || "", name: st.name, dept: st.dept, year: st.year, gender: st.gender, phone: formatIndianPhoneInput(st.phone || ""), email: st.email });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const phoneErr = getIndianPhoneError(form.phone, true);
    if (phoneErr) {
      showToast(phoneErr, "error");
      return;
    }
    try {
      if (editing) {
        await api.updateStudent(editing._id, form);
        showToast(`Updated ${form.name}`);
      } else {
        await api.createStudent(form);
        showToast(`Added student ${form.name}`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (st) => {
    try {
      await api.deleteStudent(st._id);
      showToast("Student removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const columns = [
    { key: "studentId", label: "Student ID", render: (s) => <strong style={{ whiteSpace: "nowrap" }}>{s.studentId}</strong> },
    { key: "universityId", label: "University ID", render: (s) => <span style={{ whiteSpace: "nowrap" }}>{s.universityId || "—"}</span> },
    { key: "name", label: "Name" },
    { key: "year", label: "Year", render: (s) => <span className="badge badge-sage" style={{ whiteSpace: "nowrap" }}>{s.year}</span> },
    { key: "gender", label: "Gender" },
    { key: "phone", label: "Phone", render: (s) => <span style={{ whiteSpace: "nowrap" }}>{s.phone}</span> },
    { key: "email", label: "Email" },
    {
      key: "actions",
      label: "Actions",
      render: (s) =>
        canEdit ? (
          <div className="action-btns">
            <button type="button" className="icon-btn" title="Edit" onClick={() => openEdit(s)}><i className="fa-solid fa-pen" /></button>
            <button type="button" className="icon-btn del" title="Delete" onClick={() => handleDelete(s)}><i className="fa-solid fa-trash" /></button>
          </div>
        ) : (
          <span style={{ opacity: 0.45 }}>—</span>
        )
    }
  ];

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div><h3>Student Directory</h3><p>Work Integrated BCA · Manage &amp; export student records</p></div>
        <div className="search-filters">
          <div className="search-box">
            <i className="fa-solid fa-magnifying-glass" />
            <input type="text" placeholder="Search name, ID, email..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
            <option value="all">All Years</option>
            <option value="1st Year">1st Year</option>
            <option value="2nd Year">2nd Year</option>
            <option value="3rd Year">3rd Year</option>
          </select>
          <div className="btn-group">
            <button
              type="button"
              className="btn-soft"
              onClick={() =>
                exportTableToPdf(
                  "All Student Details",
                  ["ID", "University ID", "Name", "Dept", "Year", "Gender", "Phone", "Email"],
                  students.map((s) => [s.studentId, s.universityId || "—", s.name, s.dept, s.year, s.gender, s.phone, s.email]),
                  "Hillsinai-Students.pdf"
                )
              }
            >
              <i className="fa-solid fa-file-pdf" /> PDF
            </button>
            {canEdit && (
              <button type="button" className="btn-primary" onClick={openAdd}>
                <i className="fa-solid fa-plus" /> Add Student
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? <p>Loading students...</p> : error ? <p style={{ color: "#991b1b" }}>{error}</p> : <DataTable columns={columns} rows={students} />}

      <Modal open={modalOpen} title={editing ? "Edit Student" : "Add New Student"} onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handleSave}>
          <div className="modal-form-row">
            <div><label>Student ID</label><input value={form.studentId} readOnly={Boolean(editing)} onChange={(e) => setForm((p) => ({ ...p, studentId: e.target.value }))} required /></div>
            <div><label>University ID</label><input value={form.universityId} onChange={(e) => setForm((p) => ({ ...p, universityId: e.target.value }))} placeholder="Enter University ID" required /></div>
          </div>
          <div><label>Full Name</label><input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} onBlur={(e) => setForm((p) => ({ ...p, name: e.target.value.trim().split(/\s+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ") }))} required /></div>
          <div className="modal-form-row">
            <div>
              <label>Year</label>
              <select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
              </select>
            </div>
            <div>
              <label>Gender</label>
              <select value={form.gender} onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Phone (+91 &amp; 10 digits)</label>
              <input
                type="tel"
                maxLength={14}
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: formatIndianPhoneInput(e.target.value) }))}
                placeholder="+91 9876543210"
                required
              />
            </div>
            <div><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required /></div>
          </div>
          <button type="submit" className="btn-primary btn-full">{editing ? "Save Changes" : "Add Student"}</button>
        </form>
      </Modal>
    </div>
  );
}
