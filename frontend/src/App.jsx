import { Component } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Preloader from "./components/Preloader";
import PwaInstallPrompt from "./components/PwaInstallPrompt";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage";
import CoursesPage from "./pages/CoursesPage";
import GalleryPage from "./pages/GalleryPage";
import UpdatesPage from "./pages/UpdatesPage";
import LoginPage from "./pages/portal/LoginPage";
import PortalLayout from "./pages/portal/PortalLayout";
import CertificatePortalLogin from "./pages/portal/CertificatePortalLogin";
import CertificatePortalDashboard from "./pages/portal/CertificatePortalDashboard";
import VerifyCertificatePage from "./pages/VerifyCertificatePage";
import VerifyIdCardPage from "./pages/VerifyIdCardPage";

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "An unexpected error occurred." };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", background: "#f5f7f3", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ maxWidth: 460, width: "100%", background: "#fff", border: "1px solid #dce3d7", borderRadius: 18, padding: 28, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
            <h2 style={{ margin: "0 0 8px", color: "#141e14", fontSize: 20 }}>Something went wrong</h2>
            <p style={{ margin: "0 0 18px", color: "#5b705d", fontSize: 13.5 }}>{this.state.message}</p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{ padding: "10px 18px", borderRadius: 10, border: "none", background: "#1c241b", color: "#fff", fontWeight: 600, cursor: "pointer" }}
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => { window.location.href = "/portal/login"; }}
                style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #dce3d7", background: "#f5f7f3", color: "#141e14", fontWeight: 600, cursor: "pointer" }}
              >
                Return to Login
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Preloader />
          <PwaInstallPrompt />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/updates" element={<UpdatesPage />} />
            <Route path="/verify-certificate/:certificateId" element={<VerifyCertificatePage />} />
          <Route path="/verify-id-card/:cardCode" element={<VerifyIdCardPage />} />
            <Route path="/certificate-portal/login" element={<CertificatePortalLogin />} />
            <Route path="/certificate-portal" element={<CertificatePortalDashboard />} />
            <Route path="/portal/login" element={<LoginPage />} />
            <Route
              path="/portal"
              element={
                <ProtectedRoute>
                  <PortalLayout />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
