import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, CreditCard, XCircle } from "lucide-react";
import { api } from "../services/api";
import "../styles/dashboard.css";

export default function VerifyIdCardPage() {
  const { cardCode } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.verifyIdCardPublic(cardCode);
        setData({ ...(res?.data || {}), verificationStatus: res?.verificationStatus || "Invalid" });
      } catch (err) {
        setError(err?.response?.data?.message || "Student ID Card verification failed.");
      } finally {
        setLoading(false);
      }
    })();
  }, [cardCode]);

  const status = data?.verificationStatus || "Invalid";
  const isActive = status === "Active";
  const isRevoked = status === "Revoked";

  return (
    <div style={{ minHeight: "100vh", background: "#f5f7f3", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div className="card-box" style={{ width: "100%", maxWidth: 520, padding: 28, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 14, borderBottom: "1px solid #e6ece2" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: "#1c241b", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <CreditCard size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#141e14" }}>HILLSINAI</div>
              <div style={{ fontSize: 12, color: "#5b705d" }}>Student ID Card Verification</div>
            </div>
          </div>
          <Link to="/" className="btn-soft" style={{ padding: "6px 12px", fontSize: 12.5 }}>Home</Link>
        </div>

        {loading ? (
          <div style={{ padding: "28px 0", textAlign: "center", color: "#5b705d", fontSize: 13.5 }}>Verifying Student ID Card...</div>
        ) : error ? (
          <div style={{ padding: 14, borderRadius: 12, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: 13.5, display: "flex", alignItems: "center", gap: 10 }}>
            <XCircle size={18} />
            <span>{error}</span>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                border: `1px solid ${isActive ? "#a7f3d0" : isRevoked ? "#fecaca" : "#fde68a"}`,
                background: isActive ? "#ecfdf5" : isRevoked ? "#fef2f2" : "#fffbeb",
                color: isActive ? "#065f46" : isRevoked ? "#991b1b" : "#92400e",
                display: "flex",
                alignItems: "center",
                gap: 12
              }}
            >
              {isActive ? <CheckCircle2 size={22} /> : isRevoked ? <XCircle size={22} /> : <AlertTriangle size={22} />}
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Status: {status}</div>
                <div style={{ fontSize: 12 }}>
                  {isActive
                    ? "This Hillsinai Student ID Card is active and valid."
                    : isRevoked
                    ? "This Student ID Card has been revoked by administration."
                    : status === "Expired"
                    ? "This Student ID Card has passed its expiry date."
                    : "This Student ID Card is not currently published."}
                </div>
              </div>
            </div>

            {data?.cardCode && (
              <div style={{ background: "#fafbf9", border: "1px solid #e6ece2", borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Institution</span>
                  <strong style={{ color: "#141e14", textAlign: "right" }}>{data.institutionName}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Student Name</span>
                  <strong style={{ color: "#141e14" }}>{data.studentName}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Register Number</span>
                  <strong style={{ fontFamily: "monospace", color: "#141e14" }}>{data.registerNumber}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Department</span>
                  <span>{data.dept}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Academic Year</span>
                  <span>{data.academicYear} ({data.year})</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Issue Date</span>
                  <span>{data.issueDate}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Expiry Date</span>
                  <span>{data.expiryDate}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
