import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, post, type AwardSummary } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Card, Empty, ErrorNote, Field, GhostButton, GoldButton, Loading, BannerImage } from "../components/ui";
import { ImageUpload } from "../components/ImageUpload";
import { useTranslation } from "../i18n";

function AwardCard({ award }: { award: AwardSummary }) {
  const { t, formatNumber } = useTranslation();
  return (
    <Link to={`/awards/${award.id}`} className="block transition hover:-translate-y-0.5">
      <Card>
        {award.imageUrl ? (
          <BannerImage src={award.imageUrl} className="mb-4 h-48 w-full rounded-2xl sm:h-56" />
        ) : (
          <div className="mb-4 flex h-36 items-center justify-center rounded-2xl bg-gradient-to-b from-[#2a2410] to-black text-6xl" aria-hidden>
            🏆
          </div>
        )}
        <p className="text-xs uppercase tracking-[0.3em] text-[#d4af37]">{award.year}</p>
        <h3 className="mt-1 text-2xl font-bold">{award.name}</h3>
        {award.description ? <p className="mt-1 line-clamp-2 text-sm text-white/65">{award.description}</p> : null}
        <p className="mt-3 text-sm text-white/60">
          {t("dashboard.participants", { count: formatNumber(award.memberCount) })} ·{" "}
          {t("dashboard.categories", { count: formatNumber(award.categoryCount) })}
          {award.votingOpen ? ` · ${t("dashboard.votingOpen")}` : ""}
          {award.myRole === "ADMIN"
            ? ` · ${t("dashboard.youAdmin")}`
            : award.myRole
              ? ` · ${t("dashboard.youParticipate")}`
              : ` · ${t("dashboard.public")}`}
        </p>
        {award.pendingCategories + award.pendingNominees > 0 ? (
          <p className="mt-2 text-sm text-[#f0d98c]">
            {t("dashboard.pending", { categories: formatNumber(award.pendingCategories), nominees: formatNumber(award.pendingNominees) })}
          </p>
        ) : null}
      </Card>
    </Link>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [awards, setAwards] = useState<AwardSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [isPublic, setIsPublic] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [votingClosesAt, setVotingClosesAt] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ awards: AwardSummary[] }>("/api/awards");
      setAwards(data.awards);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.loadError"));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ award: { id: string } }>("/api/awards", {
        name,
        description: description || undefined,
        imageUrl: imageUrl || undefined,
        votingClosesAt: votingClosesAt ? new Date(votingClosesAt).toISOString() : undefined,
        year,
        isPublic,
      });
      navigate(`/awards/${data.award.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("dashboard.createError"));
    } finally {
      setBusy(false);
    }
  }

  async function join(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ awardId: string }>("/api/awards/join", { code: joinCode.trim() });
      navigate(`/awards/${data.awardId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("dashboard.invalidCode"));
    } finally {
      setBusy(false);
    }
  }

  const mine = awards?.filter((a) => a.myRole) ?? [];
  const openVoting = awards?.filter((a) => a.votingOpen && a.myRole) ?? [];
  const publicOnes = awards?.filter((a) => !a.myRole) ?? [];

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-[#d4af37]">{t("dashboard.presenting")}</p>
        <h1 className="gold-text mt-2 text-5xl font-bold sm:text-6xl">Year Awards</h1>
        <p className="mt-3 text-white/70">
          {user
            ? t("dashboard.greeting", { name: user.nickname || user.name })
            : t("dashboard.publicIntro")}
        </p>
      </header>

      <ErrorNote message={error} />

      {user ? (
        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card>
            <h2 className="text-xl font-bold">{t("dashboard.newAward")}</h2>
            {showCreate ? (
              <form onSubmit={create} className="mt-4 space-y-3">
                <Field label={t("common.name")} required placeholder={t("dashboard.namePlaceholder")} value={name} onChange={(e) => setName(e.target.value)} />
                <Field label={t("common.descriptionOptional")} value={description} onChange={(e) => setDescription(e.target.value)} />
                <Field label={t("common.year")} type="number" required value={year} onChange={(e) => setYear(Number(e.target.value))} />
                <ImageUpload label={t("dashboard.photoOptional")} value={imageUrl} onChange={setImageUrl} maxDimension={1200} />
                <Field label={t("dashboard.votingUntilOptional")} type="datetime-local" value={votingClosesAt} onChange={(e) => setVotingClosesAt(e.target.value)} />
                <p className="-mt-1 text-sm text-white/55">{t("dashboard.votingHint")}</p>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                  {t("dashboard.publicAward")}
                </label>
                <GoldButton type="submit" disabled={busy}>{t("dashboard.createAward")}</GoldButton>
              </form>
            ) : (
              <>
                <p className="mt-2 text-sm text-white/65">{t("dashboard.createHint")}</p>
                <div className="mt-4">
                  <GoldButton onClick={() => setShowCreate(true)}>{t("dashboard.createAward")}</GoldButton>
                </div>
              </>
            )}
          </Card>
          <Card>
            <h2 className="text-xl font-bold">{t("dashboard.joinWithInvite")}</h2>
            <form onSubmit={join} className="mt-4 space-y-3">
              <Field label={t("dashboard.inviteCode")} required placeholder={t("dashboard.invitePlaceholder")} value={joinCode} onChange={(e) => setJoinCode(e.target.value)} />
              <GhostButton type="submit" disabled={busy}>{t("dashboard.joinAward")}</GhostButton>
            </form>
          </Card>
        </section>
      ) : null}

      {awards === null && !error ? <Loading /> : null}

      {openVoting.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">{t("dashboard.openVoting")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {openVoting.map((award) => <AwardCard key={award.id} award={award} />)}
          </div>
        </section>
      ) : null}

      {user ? (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">{t("dashboard.myAwards")}</h2>
          {awards !== null && mine.length === 0 ? (
            <div className="mt-4">
              <Empty title={t("dashboard.emptyTitle")} hint={t("dashboard.emptyHint")} />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {mine.map((award) => <AwardCard key={award.id} award={award} />)}
            </div>
          )}
        </section>
      ) : null}

      {publicOnes.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">{t("dashboard.publicAwards")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {publicOnes.map((award) => <AwardCard key={award.id} award={award} />)}
          </div>
        </section>
      ) : null}
    </main>
  );
}
