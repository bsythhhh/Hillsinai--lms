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

export default function App() {
  return (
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
  );
}
