import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { DEMO_MODE } from "../config/demo.js";

const AuthContext = createContext(null);
const DEMO_OWNER = {
  id: "demo-owner",
  name: "Demo Owner",
  email: "demo-owner@vandiren.local",
  role: "owner",
  businessId: "demo-business",
  permissions: [],
};

function saveSession(queryClient, setUser, session) {
  queryClient.clear();
  if (session.csrfToken) api.defaults.headers.common["X-CSRF-Token"] = session.csrfToken;
  setUser(session.user);
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(DEMO_MODE ? DEMO_OWNER : null);
  const [sessionError, setSessionError] = useState("");
  const [ready, setReady] = useState(DEMO_MODE);

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    api.get("/auth/me")
      .then(({ data }) => {
        const session = data.data;
        setUser(session.user);
        setSessionError("");
        api.defaults.headers.common["X-CSRF-Token"] = session.csrfToken;
      })
      .catch((error) => {
        delete api.defaults.headers.common["X-CSRF-Token"];
        if (error.response?.status !== 401) {
          setSessionError("Your secure session could not be checked. Check your connection and try again.");
        }
      })
      .finally(() => setReady(true));
  }, []);

  const signIn = useCallback(async (values) => {
    const { data } = await api.post("/auth/login", values);
    saveSession(queryClient, setUser, data.data);
    setSessionError("");
    return data.data.user;
  }, [queryClient]);

  const register = useCallback(async (values) => {
    const { data } = await api.post("/auth/register", values);
    saveSession(queryClient, setUser, data.data);
    setSessionError("");
    return data.data.user;
  }, [queryClient]);

  const registerOwner = useCallback(async (values) => {
    const { data } = await api.post("/auth/register-owner", values);
    saveSession(queryClient, setUser, data.data);
    setSessionError("");
    return data.data.user;
  }, [queryClient]);

  const resetPassword = useCallback(async (values) => {
    await api.post("/auth/reset-password", values);
    setUser(null);
    setSessionError("");
    delete api.defaults.headers.common["X-CSRF-Token"];
    queryClient.clear();
  }, [queryClient]);

  const signOut = useCallback(async () => {
    if (DEMO_MODE) {
      queryClient.clear();
      setUser(DEMO_OWNER);
      return { serverLogoutConfirmed: true };
    }
    let serverLogoutConfirmed = true;
    try {
      await api.post("/auth/logout");
    } catch {
      serverLogoutConfirmed = false;
    }
    queryClient.clear();
    delete api.defaults.headers.common["X-CSRF-Token"];
    setUser(null);
    setSessionError("");
    return { serverLogoutConfirmed };
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, ready, sessionError, signIn, register, registerOwner, resetPassword, signOut }),
    [user, ready, sessionError, signIn, register, registerOwner, resetPassword, signOut]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
