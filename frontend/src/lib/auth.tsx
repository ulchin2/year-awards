import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, post, type User } from "./api";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, nickname: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const data = await api<{ user: User }>("/api/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const value: AuthState = {
    user,
    loading,
    refresh,
    async login(email, password) {
      const data = await post<{ user: User }>("/api/auth/login", { email, password });
      setUser(data.user);
    },
    async register(name, nickname, email, password) {
      const data = await post<{ user: User }>("/api/auth/register", {
        name,
        nickname: nickname || undefined,
        email,
        password,
      });
      setUser(data.user);
    },
    async logout() {
      await post("/api/auth/logout", {});
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fora do AuthProvider");
  return ctx;
}
