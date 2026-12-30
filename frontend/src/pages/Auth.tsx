import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Card, ErrorNote, Field, GoldButton } from "../components/ui";
import { useTranslation } from "../i18n";

export function LoginPage() {
  const { t } = useTranslation();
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
      setError(err instanceof Error ? err.message : t("auth.loginError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <h1 className="gold-text text-center text-5xl font-bold">Year Awards</h1>
      <p className="mt-2 text-center text-white/70">{t("auth.loginTagline")}</p>
      <div className="mt-8">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <Field label={t("common.email")} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label={t("common.password")} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <ErrorNote message={error} />
            <GoldButton type="submit" disabled={busy} className="w-full">
              {busy ? t("auth.loggingIn") : t("common.login")}
            </GoldButton>
          </form>
          <p className="mt-4 text-center text-sm text-white/60">
            {t("auth.noAccount")}{" "}
            <Link className="text-[#f0d98c] underline" to="/register">
              {t("common.createAccount")}
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}

export function RegisterPage() {
  const { t } = useTranslation();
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
      setError(err instanceof Error ? err.message : t("auth.registerError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <h1 className="gold-text text-center text-5xl font-bold">Year Awards</h1>
      <p className="mt-2 text-center text-white/70">{t("auth.registerTagline")}</p>
      <div className="mt-8">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <Field label={t("common.name")} required value={name} onChange={(e) => setName(e.target.value)} />
            <Field label={t("common.nicknameOptional")} value={nickname} onChange={(e) => setNickname(e.target.value)} />
            <Field label={t("common.email")} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label={t("common.password")} type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            <ErrorNote message={error} />
            <GoldButton type="submit" disabled={busy} className="w-full">
              {busy ? t("auth.creating") : t("common.createAccount")}
            </GoldButton>
          </form>
          <p className="mt-4 text-center text-sm text-white/60">
            {t("auth.hasAccount")}{" "}
            <Link className="text-[#f0d98c] underline" to="/login">
              {t("common.login")}
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}
