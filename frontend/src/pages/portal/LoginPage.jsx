import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import "../../styles/dashboard.css";

export default function LoginPage() {
  const { isAuthenticated, user, login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.health().catch(() => {});
  }, []);

  if (isAuthenticated) {
    if (user?.role === "issuer") {
      try {
        localStorage.setItem("hillsinai_issuer_user", JSON.stringify(user));
      } catch {}
      return <Navigate to="/certificate-portal" replace />;
    }
    return <Navigate to="/portal" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!identifier.trim() || !password.trim()) {
      setError("Please enter both Campus ID and password.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const loggedUser = await login(identifier.trim(), password.trim());
      if (loggedUser?.role === "issuer") {
        localStorage.setItem("hillsinai_issuer_user", JSON.stringify(loggedUser));
        navigate("/certificate-portal", { replace: true });
      } else {
        navigate("/portal", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Invalid Campus ID or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="login-screen" aria-label="Campus Portal Login">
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
            <p className="login-tagline">Center <span>Of</span> Excellence</p>
          </div>
          <div className="login-highlights">
            <div className="lh-item">
              <i className="fa-solid fa-shield-halved" />
              <div><strong>Role-Based Access</strong><span>Dedicated portals for Admin, Coordinator, SRO, Finance, Media, Faculty &amp; Students</span></div>
            </div>
            <div className="lh-item">
              <i className="fa-solid fa-calendar-check" />
              <div><strong>Live Attendance &amp; Results</strong><span>Hourly timetable tracking, percentages &amp; published grades</span></div>
            </div>
            <div className="lh-item">
              <i className="fa-solid fa-file-pen" />
              <div><strong>Proctored Quizzes &amp; LMS</strong><span>Study materials, recorded classes, PDF quiz generator &amp; assignments</span></div>
            </div>
          </div>
        </div>

        <div className="login-card">
          <div className="login-card-head">
            <span className="portal-pill">Smart Campus Portal</span>
            <h2>Welcome Back</h2>
            <p>Sign in with your Campus ID or Student ID to access your dashboard.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label htmlFor="loginId">Campus ID</label>
              <div className="input-icon-wrap">
                <i className="fa-solid fa-id-card" />
                <input
                  id="loginId"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your Campus ID"
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="loginPassword">Password</label>
              <div className="input-icon-wrap">
                <i className="fa-solid fa-lock" />
                <input
                  id="loginPassword"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="eye-btn"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label="Toggle password visibility"
                >
                  <i className={`fa-solid fa-eye${showPass ? "-slash" : ""}`} />
                </button>
              </div>
            </div>

            {error && <div className="login-error" role="alert">{error}</div>}

            <button type="submit" className="btn-primary btn-full login-submit-btn" disabled={submitting}>
              <span>{submitting ? "Signing In..." : "Sign In to Dashboard"}</span>
              <i className="fa-solid fa-arrow-right" />
            </button>
          </form>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid #e6ece2", textAlign: "center", fontSize: 13 }}>
            <Link to="/certificate-portal/login" style={{ color: "#344535", fontWeight: 600, textDecoration: "none" }}>
              Hillsinai Certificate Issuing Portal →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
