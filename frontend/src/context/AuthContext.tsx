import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, clearToken, getToken, setToken } from "@/src/api";

type User = {
  user_id: string;
  name: string;
  email?: string;
  age?: number;
  gender?: string;
  city?: string;
  state?: string;
  bio?: string;
  photos?: string[];
  generation?: string;
  languages?: string[];
  kreyol_fluency?: string;
  relationship_goal?: string;
  religion?: string;
  interests?: string[];
  verified?: boolean;
  profile_complete?: boolean;
};

type Ctx = {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  applyGoogleSession: (sessionId: string) => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Ctx | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const t = await getToken();
    if (!t) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const r = await api.me();
      setUser(r.user);
    } catch {
      await clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loginWithPassword = async (email: string, password: string) => {
    const r = await api.login(email, password);
    await setToken(r.token);
    setUser(r.user);
  };

  const register = async (email: string, password: string, name: string) => {
    const r = await api.register(email, password, name);
    await setToken(r.token);
    setUser(r.user);
  };

  const applyGoogleSession = async (sessionId: string) => {
    const r = await api.googleSession(sessionId);
    await setToken(r.token);
    setUser(r.user);
  };

  const updateUser = async (updates: Partial<User>) => {
    const r = await api.updateProfile(updates);
    setUser(r.user);
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    await clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, refresh, loginWithPassword, register, applyGoogleSession, updateUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
