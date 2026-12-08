import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import { STAFF_ROLES, type Me, type StaffRole } from "./types";

interface AuthState {
  me: Me | null;
  loading: boolean;
  setMe: (me: Me | null) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setMe((await api.get<Me>("/auth/me")).data);
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await api.post("/auth/logout");
    setMe(null);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return <AuthContext.Provider value={{ me, loading, setMe, refresh, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function isStaff(me: Me | null): boolean {
  return !!me && STAFF_ROLES.includes(me.role as StaffRole);
}

/** review: approve/reject/edit schools. manage: staff accounts and school password resets.
 *  settings: change the player cap (admins, or staff granted the permission). */
export function can(me: Me | null, action: "review" | "manage" | "settings"): boolean {
  if (!me) return false;
  if (action === "settings") return me.permissions?.includes("settings") ?? false;
  return action === "manage" ? me.role === "admin" : me.role === "admin" || me.role === "reviewer";
}

export function homeFor(me: Me | null): string {
  if (!me) return "/login";
  return isStaff(me) ? "/admin" : "/school";
}
