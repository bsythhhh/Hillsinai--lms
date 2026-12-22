import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import "../../styles/dashboard.css";

export default function CertificatePortalLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!username.trim() || !password.trim()) {
      setError("Please enter both username and password.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await api.issuerLogin(username.trim(), password);
      localStorage.setItem("hillsinai_jwt_token", res.token);
      localStorage.setItem("hillsinai_issuer_user", JSON.stringify(res.user));
      navigate("/certificate-portal", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Invalid issuer credentials");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="login-screen" aria-label="Certificate Issuing Portal Login">
      <div className="login-bg-pattern" aria-hidden="true" />
      <div className="login-shell">
        <div className="login-showcase">
          <Link to="/" className="back-site-link">
            <i className="fa-solid fa-arrow-left" />
            <span>Back to Campus Website</span>
          </Link>
          <div className="login-brand">
            <div className="login-logos">
              <img src="/images/logo.png" alt="Hillsinai Finishing School logo" />
              <img src="/images/dbi.png" alt="DBI Skill Park logo" />
            </div>
            <h1>HILLSINAI</h1>
            <p className="login-tagline">Certificate <span>Issuing</span> Portal</p>
          </div>
          <div className="login-highlights">
            <div className="lh-item">
              <i className="fa-solid fa-award" />
              <div><strong>Program-Wise Certificates</strong><span>Create programs and issue certificates from live LMS student records</span></div>
            </div>
            <div className="lh-item">
              <i className="fa-solid fa-shield-halved" />
              <div><strong>Coordinator Approval</strong><span>Mandatory Coordinator verification before publishing to Student Portal</span></div>
            </div>
            <div className="lh-item">
              <i className="fa-solid fa-qrcode" />
              <div><strong>QR-Verified PDFs</strong><span>Official downloadable PDFs with public verification QR codes</span></div>
            </div>
          </div>
        </div>

        <div className="login-card">
          <div className="login-card-head">
            <span className="portal-pill">Authorized Issuers Only</span>
            <h2>Certificate Issuer Sign In</h2>
            <p>Sign in with your authorized Certificate Issuing Portal credentials.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label htmlFor="issuer-username">Issuer Username</label>
              <div className="input-icon-wrap">
                <i className="fa-solid fa-user-shield" />
                <input
                  id="issuer-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter issuer username"
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="issuer-password">Password</label>
              <div className="input-icon-wrap">
                <i className="fa-solid fa-lock" />
                <input
                  id="issuer-password"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="eye-btn"
                  onClick={() => setShowPwd((p) => !p)}
                  aria-label="Toggle password visibility"
                >
                  <i className={`fa-solid fa-eye${showPwd ? "-slash" : ""}`} />
                </button>
              </div>
            </div>

            {error && <div className="login-error" role="alert">{error}</div>}

            <button type="submit" className="btn-primary btn-full login-submit-btn" disabled={submitting}>
              <span>{submitting ? "Signing In..." : "Sign In to Issuing Portal"}</span>
              <i className="fa-solid fa-arrow-right" />
            </button>
          </form>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid #e6ece2", textAlign: "center", fontSize: 13 }}>
            <Link to="/portal/login" style={{ color: "#344535", fontWeight: 600, textDecoration: "none" }}>
              ← Go to Main Campus Portal Login (Admin, Coordinator, Teacher, Student)
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
