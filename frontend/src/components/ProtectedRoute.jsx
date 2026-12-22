import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) {
    return <div style={{ padding: 40, textAlign: "center" }}>Restoring session...</div>;
  }
  if (!isAuthenticated) {
    return <Navigate to="/portal/login" replace />;
  }
  if (user?.role === "issuer") {
    try {
      localStorage.setItem("hillsinai_issuer_user", JSON.stringify(user));
    } catch {}
    return <Navigate to="/certificate-portal" replace />;
  }
  return children;
}
