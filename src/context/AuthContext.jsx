import { createContext, useContext, useState } from "react";
import client from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [role, setRole] = useState(() => localStorage.getItem("role"));

  async function login(email, password) {
    const res = await client.post("/auth/login", { email, password });
    const { access_token, role: userRole } = res.data;
    localStorage.setItem("token", access_token);
    localStorage.setItem("role", userRole);
    setToken(access_token);
    setRole(userRole);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    setToken(null);
    setRole(null);
  }

  const value = {
    token,
    role,
    isAuthenticated: !!token,
    isAdmin: role === "admin",
    isMainUser: role === "main_user",
    isSourceOwner: role === "source_owner",
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
