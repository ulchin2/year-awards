import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import confetti from "canvas-confetti";
import { api, patch, type AwardDetail, type Results } from "../lib/api";
import { Avatar, Card, Empty, ErrorNote, GhostButton, GoldButton, Loading, BannerImage } from "../components/ui";
import { useTranslation } from "../i18n";

type Phase = "nominees" | "envelope" | "opening" | "revealed" | "done";

const GOLD = ["#d4af37", "#f6e27a", "#ffffff", "#b8912a"];

function celebrate(big = false) {
  const base = { colors: GOLD, disableForReducedMotion: true };
  void confetti({ ...base, particleCount: big ? 220 : 140, spread: 90, origin: { y: 0.6 } });
  window.setTimeout(() => {
    void confetti({ ...base, particleCount: 90, angle: 60, spread: 70, origin: { x: 0, y: 0.8 } });
    void confetti({ ...base, particleCount: 90, angle: 120, spread: 70, origin: { x: 1, y: 0.8 } });
  }, 250);
  if (big) {
    window.setTimeout(() => {
      void confetti({ ...base, particleCount: 260, spread: 120, startVelocity: 45, origin: { y: 0.5 } });
    }, 600);
  }
}

/** Tiny synthesized fanfare, no audio files needed. */
function fanfare() {
  try {
    const context = new AudioContext();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.value = frequency;
      const start = context.currentTime + index * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.75);
    });
  } catch {
    // sound is a bonus; never break the ceremony for it
  }
}

export function CeremonyPage() {
  const { t, formatNumber } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("nominees");
  const [nomineeIndex, setNomineeIndex] = useState(0);
  const [sound, setSound] = useState(true);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [released, setReleased] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<AwardDetail>(`/api/awards/${id}`)
      .then((data) => setIsAdmin(data.award.myRole === "ADMIN"))
      .catch(() => setIsAdmin(false));
    api<Results>(`/api/awards/${id}/results`)
      .then(setResults)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : t("ceremony.loadError")),
      );
  }, [id]);

  const categories = results?.categories ?? [];
  const category = categories[index];

  const openEnvelope = useCallback(() => {
    if (phase !== "envelope") return;
    setPhase("opening");
    window.setTimeout(() => {
      setPhase("revealed");
      celebrate();
      if (sound) fanfare();
    }, 900);
  }, [phase, sound]);

  const next = useCallback(() => {
    if (phase !== "revealed") return;
    if (index + 1 >= categories.length) {
      setPhase("done");
      celebrate(true);
      if (sound) fanfare();
    } else {
      setIndex(index + 1);
      setNomineeIndex(0);
      setPhase("nominees");
    }
  }, [phase, index, categories.length, sound]);

  const advance = useCallback(() => {
    if (phase === "nominees") {
      if (nomineeIndex + 1 >= (category?.nominees.length ?? 0)) setPhase("envelope");
      else setNomineeIndex(nomineeIndex + 1);
    } else if (phase === "envelope") openEnvelope();
    else if (phase === "revealed") next();
  }, [phase, nomineeIndex, category, openEnvelope, next]);

  // Presenter clickers send Space / arrows / PageDown.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ([" ", "ArrowRight", "PageDown", "Enter"].includes(event.key)) {
        event.preventDefault();
        advance();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance]);

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void stageRef.current?.requestFullscreen().catch(() => undefined);
    }
  }

  if (!results) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10">
        <ErrorNote message={error} />
        {!error ? <Loading /> : null}
      </main>
    );
  }

  const winners = category?.nominees.filter((n) => n.rank === 1) ?? [];
  const podium = category?.nominees.filter((n) => (n.rank ?? 99) <= 3) ?? [];

  return (
    <div ref={stageRef} className="relative min-h-screen overflow-hidden bg-[#0b0b10]">
      <div className="spotlight pointer-events-none absolute -top-10 left-[8%] h-[80vh] w-72" aria-hidden />
      <div
        className="spotlight pointer-events-none absolute -top-10 right-[8%] h-[80vh] w-72"
        style={{ animationDelay: "-3.5s" }}
        aria-hidden
      />
      <main className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8">
        <header className="text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-[#d4af37]">{t("ceremony.kicker")}</p>
          <h1 className="gold-text mt-2 text-5xl font-bold sm:text-6xl">{t("ceremony.title")}</h1>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
            <Link to={`/awards/${id}`} className="text-[#f0d98c] underline">
              {t("ceremony.back")}
            </Link>
            <span className="text-white/30">·</span>
            <button type="button" onClick={toggleFullscreen} className="text-[#f0d98c] underline">
              {t("ceremony.fullscreen")}
            </button>
            <span className="text-white/30">·</span>
            <button type="button" onClick={() => setSound(!sound)} className="text-[#f0d98c] underline">
              {t("ceremony.sound", { value: sound ? t("ceremony.soundOn") : t("ceremony.soundOff") })}
            </button>
          </div>
          {results.votingOpen ? (
            <p className="mt-3 text-white/70">{t("ceremony.votingStillOpen")}</p>
          ) : null}
        </header>

        {isAdmin === false ? (
          <div className="mt-16 text-center">
            <p className="text-6xl" aria-hidden>
              ✉️
            </p>
            <h2 className="mt-4 text-3xl font-bold">{t("ceremony.adminOnlyTitle")}</h2>
            <p className="mx-auto mt-3 max-w-md text-lg text-white/70">
              {t("ceremony.adminOnlyBody")}
            </p>
            <p className="mt-6">
              <Link to={`/awards/${id}`} className="text-[#f0d98c] underline">
                {t("ceremony.back")}
              </Link>
            </p>
          </div>
        ) : !results.visible ? (
          <div className="mt-10">
            <Empty
              title={t("ceremony.secretTitle")}
              hint={t("ceremony.secretHint")}
            />
          </div>
        ) : categories.length === 0 ? (
          <div className="mt-10">
            <Empty
              title={t("ceremony.noCategoriesTitle")}
              hint={t("ceremony.noCategoriesHint")}
            />
          </div>
        ) : phase === "done" ? (
          <section className="fade-in mt-10 flex-1">
            <h2 className="text-center text-3xl font-bold">{t("ceremony.allWinners")}</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => {
                const catWinners = cat.nominees.filter((n) => n.rank === 1);
                return (
                  <Card key={cat.id}>
                    {cat.imageUrl ? (
                      <BannerImage src={cat.imageUrl} className="mb-3 h-36 w-full rounded-2xl" />
                    ) : null}
                    <p className="text-center text-xs uppercase tracking-[0.3em] text-[#d4af37]">{cat.name}</p>
                    {cat.totalVotes === 0 || catWinners.length === 0 ? (
                      <p className="mt-3 text-center text-white/60">{t("ceremony.noVotes")}</p>
                    ) : (
                      catWinners.map((winner) => (
                        <div key={winner.id} className="mt-3 text-center">
                          <div className="flex justify-center">
                            <Avatar name={winner.displayName ?? "?"} photoUrl={winner.photoUrl} size={72} />
                          </div>
                          <p className="gold-text mt-2 text-2xl font-bold">{winner.displayName}</p>
                          <p className="text-sm text-white/60">
                            {t("ceremony.votesPercent", {
                              votes: formatNumber(winner.votes ?? 0),
                              percent: formatNumber(winner.percent ?? 0),
                            })}
                          </p>
                        </div>
                      ))
                    )}
                  </Card>
                );
              })}
            </div>
            <div className="mt-10 text-center">
              <p className="text-xl">{t("ceremony.end")}</p>
              {results.resultsReleased || released ? (
                <p className="mt-3 text-[#f0d98c]">{t("ceremony.released")}</p>
              ) : (
                <div className="mt-4">
                  <GoldButton
                    onClick={() => {
                      void patch(`/api/awards/${id}/settings`, { resultsReleased: true })
                        .then(() => setReleased(true))
                        .catch(() => undefined);
                    }}
                  >
                    {t("ceremony.releaseResults")}
                  </GoldButton>
                </div>
              )}
              <div className="mt-4">
                <GhostButton
                  onClick={() => {
                    setIndex(0);
                    setNomineeIndex(0);
                    setPhase("nominees");
                  }}
                >
                  {t("ceremony.restart")}
                </GhostButton>
              </div>
            </div>
          </section>
        ) : category ? (
          <section className="mt-8 flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-sm uppercase tracking-[0.35em] text-white/50">
              {t("ceremony.categoryProgress", { current: formatNumber(index + 1), total: formatNumber(categories.length) })}
            </p>
            <div className="mt-3 flex gap-1.5" aria-hidden>
              {categories.map((cat, i) => (
                <span
                  key={cat.id}
                  className={`h-1.5 w-8 rounded-full ${i <= index ? "bg-[#d4af37]" : "bg-white/15"}`}
                />
              ))}
            </div>

            {phase === "nominees" ? (
              <div key={`nominees-${category.id}-${nomineeIndex}`} className="fade-in mt-6 w-full">
                <p className="text-lg uppercase tracking-[0.35em] text-[#d4af37]">{category.name}</p>
                <h2 className="mt-2 text-4xl font-bold sm:text-5xl">{t("ceremony.nomineesAre")}</h2>
                {category.nominees.length === 0 ? (
                  <>
                    <p className="mt-10 text-2xl text-white/70">{t("ceremony.noNominees")}</p>
                    <div className="mt-10">
                      <GoldButton onClick={() => setPhase("envelope")}>{t("ceremony.goEnvelope")}</GoldButton>
                    </div>
                  </>
                ) : (
                  (() => {
                    const nominee = category.nominees[Math.min(nomineeIndex, category.nominees.length - 1)];
                    const last = nomineeIndex + 1 >= category.nominees.length;
                    return (
                      <>
                        <div className="winner-pop mt-10">
                          {nominee.photoUrl ? (
                            <img
                              src={nominee.photoUrl}
                              alt={nominee.displayName ?? ""}
                              className="glow-pulse mx-auto h-64 w-64 rounded-full border-4 border-[#d4af37] object-cover sm:h-80 sm:w-80"
                            />
                          ) : (
                            <div className="glow-pulse mx-auto flex h-64 w-64 items-center justify-center rounded-full border-4 border-[#d4af37] bg-[#1c1c28] sm:h-80 sm:w-80">
                              <Avatar name={nominee.displayName ?? "?"} photoUrl={null} size={180} />
                            </div>
                          )}
                          <p className="gold-text mt-6 text-5xl font-bold sm:text-6xl">{nominee.displayName}</p>
                          <p className="mt-3 text-lg text-white/60">
                            {t("ceremony.nomineeProgress", { current: formatNumber(nomineeIndex + 1), total: formatNumber(category.nominees.length) })}
                          </p>
                        </div>
                        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                          <GoldButton onClick={advance}>
                            {last ? t("ceremony.goEnvelope") : t("ceremony.nextNominee")}
                          </GoldButton>
                          {!last ? (
                            <GhostButton onClick={() => setPhase("envelope")}>{t("ceremony.skipNominees")}</GhostButton>
                          ) : null}
                        </div>
                        <p className="mt-4 text-sm text-white/40">{t("ceremony.advanceHint")}</p>
                      </>
                    );
                  })()
                )}
              </div>
            ) : phase === "revealed" ? (
              <div key={`revealed-${category.id}`} className="fade-in mt-6 w-full">
                {category.imageUrl ? (
                  <BannerImage
                    src={category.imageUrl}
                    className="mx-auto mb-5 h-56 w-full max-w-3xl rounded-3xl sm:h-72"
                  />
                ) : null}
                <p className="text-lg uppercase tracking-[0.35em] text-[#d4af37]">{category.name}</p>
                {category.totalVotes === 0 || winners.length === 0 ? (
                  <p className="mt-8 text-2xl text-white/70">{t("ceremony.noVotesVault")}</p>
                ) : (
                  <>
                    <div className="mt-6 flex flex-wrap items-start justify-center gap-10">
                      {winners.map((winner) => (
                        <div key={winner.id} className="winner-pop">
                          {winner.photoUrl ? (
                            <img
                              src={winner.photoUrl}
                              alt={winner.displayName ?? ""}
                              className="glow-pulse mx-auto h-56 w-56 rounded-full border-4 border-[#d4af37] object-cover sm:h-72 sm:w-72"
                            />
                          ) : (
                            <div className="glow-pulse mx-auto flex h-56 w-56 items-center justify-center rounded-full border-4 border-[#d4af37] bg-[#1c1c28] sm:h-72 sm:w-72">
                              <Avatar name={winner.displayName ?? "?"} photoUrl={null} size={160} />
                            </div>
                          )}
                          <p className="mt-4 text-5xl" aria-hidden>
                            🏆
                          </p>
                          <p className="gold-text mt-1 text-5xl font-bold sm:text-6xl">{winner.displayName}</p>
                          <p className="mt-2 text-lg text-white/70">
                            {t("ceremony.votesPercent", {
                              votes: formatNumber(winner.votes ?? 0),
                              percent: formatNumber(winner.percent ?? 0),
                            })}
                            {winner.tied ? ` · ${t("ceremony.tie")}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                    <ul className="mx-auto mt-8 max-w-md space-y-2">
                      {podium.map((nominee) => (
                        <li
                          key={nominee.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-4 py-2"
                        >
                          <span>
                            {t("ceremony.rank", { rank: formatNumber(nominee.rank ?? 0) })}{" "}
                            {nominee.displayName}
                            {nominee.tied ? ` ${t("ceremony.tied")}` : ""}
                          </span>
                          <span className="text-[#f0d98c]">
                            {t("ceremony.votesPercent", {
                              votes: formatNumber(nominee.votes ?? 0),
                              percent: formatNumber(nominee.percent ?? 0),
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <div className="mt-10">
                  <GoldButton onClick={next}>
                    {index + 1 >= categories.length ? t("ceremony.seeAllWinners") : t("ceremony.nextCategory")}
                  </GoldButton>
                </div>
              </div>
            ) : (
              <div key={`envelope-${category.id}`} className="fade-in mt-6 w-full">
                {category.imageUrl ? (
                  <BannerImage
                    src={category.imageUrl}
                    className="mx-auto mb-5 h-56 w-full max-w-3xl rounded-3xl sm:h-72"
                  />
                ) : null}
                <h2 className="text-4xl font-bold sm:text-5xl">{category.name}</h2>
                {category.description ? (
                  <p className="mx-auto mt-3 max-w-xl text-lg text-white/70">{category.description}</p>
                ) : null}

                <button
                  type="button"
                  onClick={openEnvelope}
                  disabled={phase === "opening"}
                  className="group mx-auto mt-12 block cursor-pointer"
                  aria-label={t("ceremony.openEnvelopeLabel", { name: category.name })}
                >
                  <div className={phase === "opening" ? "envelope-open" : "envelope-float"}>
                    <div className="relative h-56 w-[22rem] max-w-[90vw] overflow-hidden rounded-3xl border border-[#d4af37]/60 bg-gradient-to-br from-[#2a2410] via-[#1c1c28] to-[#14141c] shadow-[0_24px_60px_rgba(0,0,0,0.6)] transition group-hover:border-[#f6e27a] sm:h-72 sm:w-[36rem]">
                      <div
                        className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#d4af37]/35 to-transparent"
                        style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
                        aria-hidden
                      />
                      <div className="absolute left-1/2 top-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#f6e27a] bg-[#b8912a] text-5xl shadow-[0_0_30px_rgba(212,175,55,0.6)]">
                        🏆
                      </div>
                    </div>
                  </div>
                  <span className="mt-6 inline-block rounded-full bg-gradient-to-b from-[#f6e27a] to-[#b8912a] px-8 py-3 text-lg font-semibold text-black shadow-[0_0_24px_rgba(212,175,55,0.4)] transition group-hover:brightness-110">
                    {phase === "opening" ? t("ceremony.opening") : t("ceremony.openEnvelope")}
                  </span>
                </button>
                <p className="mt-4 text-sm text-white/40">{t("ceremony.projectorHint")}</p>
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
