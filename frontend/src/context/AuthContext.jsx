import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setUnauthorizedHandler } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("hillsinai_user") || "null");
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem("hillsinai_jwt_token") || "");
  const [loading, setLoading] = useState(Boolean(token));

  const logout = useCallback(() => {
    localStorage.removeItem("hillsinai_jwt_token");
    localStorage.removeItem("hillsinai_user");
    setToken("");
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let mounted = true;
    api
      .me()
      .then((res) => {
        if (mounted && res?.user) {
          setUser(res.user);
          localStorage.setItem("hillsinai_user", JSON.stringify(res.user));
        }
      })
      .catch(() => {
        if (mounted) logout();
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [token, logout]);

  const login = async (identifier, password) => {
    const res = await api.login(identifier, password);
    localStorage.setItem("hillsinai_jwt_token", res.token);
    localStorage.setItem("hillsinai_user", JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated: Boolean(token && user), login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
