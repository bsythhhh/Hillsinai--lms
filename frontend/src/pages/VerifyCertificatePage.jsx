import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { CheckCircle2, XCircle, AlertTriangle, Award } from "lucide-react";
import { api } from "../services/api";
import "../styles/dashboard.css";

export default function VerifyCertificatePage() {
  const { certificateId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.verifyCertificatePublic(certificateId);
        setData({ ...(res?.data || {}), verificationStatus: res?.verificationStatus || "Invalid" });
      } catch (err) {
        setError(err?.response?.data?.message || "Certificate verification failed.");
      } finally {
        setLoading(false);
      }
    })();
  }, [certificateId]);

  const status = data?.verificationStatus || "Invalid";
  const isVerified = status === "Verified";
  const isRevoked = status === "Revoked";

  return (
    <div style={{ minHeight: "100vh", background: "#f5f7f3", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div className="card-box" style={{ width: "100%", maxWidth: 520, padding: 28, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 14, borderBottom: "1px solid #e6ece2" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: "#1c241b", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Award size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#141e14" }}>HILLSINAI</div>
              <div style={{ fontSize: 12, color: "#5b705d" }}>Certificate Verification</div>
            </div>
          </div>
          <Link to="/" className="btn-soft" style={{ padding: "6px 12px", fontSize: 12.5 }}>Home</Link>
        </div>

        {loading ? (
          <div style={{ padding: "28px 0", textAlign: "center", color: "#5b705d", fontSize: 13.5 }}>Verifying certificate...</div>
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
                border: `1px solid ${isVerified ? "#a7f3d0" : isRevoked ? "#fecaca" : "#fde68a"}`,
                background: isVerified ? "#ecfdf5" : isRevoked ? "#fef2f2" : "#fffbeb",
                color: isVerified ? "#065f46" : isRevoked ? "#991b1b" : "#92400e",
                display: "flex",
                alignItems: "center",
                gap: 12
              }}
            >
              {isVerified ? <CheckCircle2 size={22} /> : isRevoked ? <XCircle size={22} /> : <AlertTriangle size={22} />}
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Status: {status}</div>
                <div style={{ fontSize: 12 }}>
                  {isVerified
                    ? "This certificate is authentic and officially published by Hillsinai."
                    : isRevoked
                    ? "This certificate has been revoked and is no longer valid."
                    : "This certificate is not currently published or valid."}
                </div>
              </div>
            </div>

            {data?.certificateId && (
              <div style={{ background: "#fafbf9", border: "1px solid #e6ece2", borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Certificate ID</span>
                  <strong style={{ fontFamily: "monospace", color: "#141e14" }}>{data.certificateId}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Recipient</span>
                  <strong style={{ color: "#141e14" }}>{data.studentName}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Title</span>
                  <strong style={{ color: "#141e14", textAlign: "right" }}>{data.title}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Type</span>
                  <span>{data.certificateType}</span>
                </div>
                {data.courseName && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ color: "#5b705d" }}>Programme</span>
                    <span style={{ textAlign: "right" }}>{data.courseName}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ color: "#5b705d" }}>Issue Date</span>
                  <span>{data.issueDate ? new Date(data.issueDate).toLocaleDateString() : "—"}</span>
                </div>
                {data.validUntil && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ color: "#5b705d" }}>Valid Until</span>
                    <span>{new Date(data.validUntil).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
