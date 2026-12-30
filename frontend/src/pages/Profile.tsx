import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { patch, type User } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Avatar, Card, ErrorNote, Field, GhostButton, GoldButton } from "../components/ui";
import { ImageUpload } from "../components/ImageUpload";
import { useTranslation } from "../i18n";

export function ProfilePage() {
  const { t } = useTranslation();
  const { user, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setNickname(user.nickname ?? "");
      setPhotoUrl(user.photoUrl ?? "");
    }
  }, [user]);

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-14 text-center">
        <p>{t("profile.loginRequired")}</p>
      </main>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await patch<{ user: User }>("/api/auth/me", {
        name,
        nickname: nickname || null,
        photoUrl: photoUrl || null,
      });
      await refresh();
      setNotice(t("profile.updated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("profile.saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="gold-text text-center text-4xl font-bold">{t("profile.title")}</h1>
      <div className="mt-8">
        <Card>
          <div className="flex items-center gap-4">
            <Avatar name={nickname || name || user.name} photoUrl={photoUrl || null} size={64} />
            <div>
              <p className="text-xl font-bold">{nickname || name}</p>
              <p className="text-sm text-white/60">{user.email}</p>
            </div>
          </div>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label={t("common.name")} required value={name} onChange={(e) => setName(e.target.value)} />
            <Field label={t("common.nickname")} value={nickname} onChange={(e) => setNickname(e.target.value)} />
            <ImageUpload label={t("profile.photo")} value={photoUrl} onChange={setPhotoUrl} />
            <ErrorNote message={error} />
            {notice ? <p className="text-sm text-[#f0d98c]">{notice}</p> : null}
            <GoldButton type="submit" disabled={busy} className="w-full">{t("profile.save")}</GoldButton>
          </form>
          <div className="mt-4 text-center">
            <GhostButton
              onClick={() => {
                void logout().then(() => navigate("/login"));
              }}
            >
              {t("common.logout")}
            </GhostButton>
          </div>
        </Card>
      </div>
    </main>
  );
}
