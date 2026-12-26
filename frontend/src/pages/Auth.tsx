import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Card, ErrorNote, Field, GoldButton } from "../components/ui";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate(params.get("next") ?? "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <h1 className="gold-text text-center text-5xl font-bold">Year Awards</h1>
      <p className="mt-2 text-center text-white/70">A premiação do seu grupo de amigos.</p>
      <div className="mt-8">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <Field label="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label="Senha" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <ErrorNote message={error} />
            <GoldButton type="submit" disabled={busy} className="w-full">
              {busy ? "Entrando…" : "Entrar"}
            </GoldButton>
          </form>
          <p className="mt-4 text-center text-sm text-white/60">
            Ainda não tem conta?{" "}
            <Link className="text-[#f0d98c] underline" to="/register">
              Criar conta
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(name, nickname, email, password);
      navigate(params.get("next") ?? "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar a conta.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <h1 className="gold-text text-center text-5xl font-bold">Year Awards</h1>
      <p className="mt-2 text-center text-white/70">Crie sua conta para entrar na cerimônia.</p>
      <div className="mt-8">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Nome" required value={name} onChange={(e) => setName(e.target.value)} />
            <Field label="Apelido (opcional)" value={nickname} onChange={(e) => setNickname(e.target.value)} />
            <Field label="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label="Senha" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            <ErrorNote message={error} />
            <GoldButton type="submit" disabled={busy} className="w-full">
              {busy ? "Criando…" : "Criar conta"}
            </GoldButton>
          </form>
          <p className="mt-4 text-center text-sm text-white/60">
            Já tem conta?{" "}
            <Link className="text-[#f0d98c] underline" to="/login">
              Entrar
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}
