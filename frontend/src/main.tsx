import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import "./index.css";
import { AuthProvider, useAuth } from "./lib/auth";
import { DashboardPage } from "./pages/Dashboard";
import { LoginPage, RegisterPage } from "./pages/Auth";
import { AwardDetailPage } from "./pages/AwardDetail";
import { CeremonyPage } from "./pages/Ceremony";
import { ProfilePage } from "./pages/Profile";
import { JoinPage } from "./pages/Join";

function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="border-b border-[#d4af37]/25 bg-black/50 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="gold-text text-xl font-bold">
          🏆 Year Awards
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {user ? (
            <>
              <Link to="/profile" className="text-[#f0d98c]">
                {user.nickname || user.name}
              </Link>
              <button type="button" onClick={() => void logout()} className="text-white/70 hover:text-white">
                Sair
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-[#f0d98c]">Entrar</Link>
              <Link to="/register" className="text-white/70 hover:text-white">Criar conta</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  const { pathname } = useLocation();
  // Keep the ceremony/projector screen clean.
  if (pathname.endsWith("/ceremony")) return null;
  return (
    <footer className="px-4 py-10 text-center text-xs text-white/40">
      <p>Year Awards · a premiação do seu grupo, todo ano</p>
      <p className="mt-2">
        Criado por{" "}
        <a
          href="https://github.com/ulchin2"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#f0d98c]/80 underline-offset-2 transition hover:text-[#f0d98c] hover:underline"
        >
          Marcus Silva
        </a>{" "}
        ·{" "}
        <a
          href="https://github.com/ulchin2/year-awards"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#f0d98c]/80 underline-offset-2 transition hover:text-[#f0d98c] hover:underline"
        >
          GitHub
        </a>
      </p>
    </footer>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Header />
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/join/:code" element={<JoinPage />} />
        <Route path="/awards/:id" element={<AwardDetailPage />} />
        <Route path="/awards/:id/ceremony" element={<CeremonyPage />} />
        <Route
          path="*"
          element={
            <main className="mx-auto max-w-md px-4 py-20 text-center">
              <p className="text-5xl" aria-hidden>🏆</p>
              <h1 className="mt-4 text-3xl font-bold">Página não encontrada</h1>
              <Link to="/" className="mt-4 inline-block text-[#f0d98c] underline">
                Voltar ao início
              </Link>
            </main>
          }
        />
      </Routes>
      <Footer />
    </BrowserRouter>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
);
