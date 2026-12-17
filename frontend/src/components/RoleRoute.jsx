import { useAuth } from "../context/AuthContext";

export default function RoleRoute({ roles, children, fallback = null }) {
  const { user } = useAuth();
  if (!user) return fallback;
  if (roles && !roles.includes(user.role)) {
    return (
      fallback || (
        <div className="panel">
          <h3>Access Restricted</h3>
          <p>Your role ({user.role}) does not have permission to view this section.</p>
        </div>
      )
    );
  }
  return children;
}
