import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Award, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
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
    <div className="login-screen">
      <div className="login-bg-pattern" aria-hidden="true" />
      <div className="login-shell">
        <div className="login-showcase">
          <div>
            <Link to="/" className="back-site-link">← Back to Campus Website</Link>
            <div className="login-brand" style={{ marginTop: 22 }}>
              <img src="/images/logo.png" alt="Hillsinai logo" />
              <div>
                <h1>HILLSINAI</h1>
                <span>CERTIFICATE ISSUING PORTAL</span>
              </div>
            </div>
            <p className="login-lead">
              Dedicated institutional credentialing portal for generating official Hillsinai certificates, routing Coordinator approvals, and publishing QR-verified student records.
            </p>
          </div>
          <div className="login-features">
            <div className="login-feature-item"><Award size={18} /> <span>Individual student certificate issuance from live LMS records</span></div>
            <div className="login-feature-item"><ShieldCheck size={18} /> <span>Mandatory Coordinator approval before student publication</span></div>
          </div>
        </div>

        <div className="login-card">
          <span className="portal-pill">Authorized Issuers Only</span>
          <h2>Certificate Issuer Sign In</h2>
          <p className="login-sub">Sign in with your authorized Certificate Issuing Portal credentials.</p>

          {error && <div className="form-error">{error}</div>}

          <form className="login-form" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="issuer-username">Issuer Username</label>
              <div className="input-icon-wrap">
                <User size={16} />
                <input
                  id="issuer-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter issuer username"
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="issuer-password">Password</label>
              <div className="input-icon-wrap">
                <Lock size={16} />
                <input
                  id="issuer-password"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                />
                <button type="button" className="pwd-toggle" onClick={() => setShowPwd((p) => !p)} aria-label="Toggle password">
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn-primary btn-full" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign In to Issuing Portal"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
