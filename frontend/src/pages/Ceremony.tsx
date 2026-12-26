import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import confetti from "canvas-confetti";
import { api, type Results } from "../lib/api";
import { Avatar, Card, Empty, ErrorNote, GhostButton, GoldButton, Loading } from "../components/ui";

export function CeremonyPage() {
  const { id } = useParams<{ id: string }>();
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    api<Results>(`/api/awards/${id}/results`)
      .then(setResults)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Erro ao carregar resultados."),
      );
  }, [id]);

  if (!results) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10">
        <ErrorNote message={error} />
        {!error ? <Loading /> : null}
      </main>
    );
  }

  const categories = results.categories;
  const allRevealed = revealed >= categories.length;

  function revealNext() {
    setRevealed((current) => Math.min(current + 1, categories.length));
    void confetti({
      particleCount: 160,
      spread: 80,
      origin: { y: 0.6 },
      colors: ["#d4af37", "#f6e27a", "#ffffff"],
    });
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-[#d4af37]">Cerimônia de premiação</p>
        <h1 className="gold-text mt-2 text-5xl font-bold">E o prêmio vai para…</h1>
        <p className="mt-3 text-white/70">
          {results.votingOpen
            ? "A votação ainda está aberta."
            : "Votação encerrada. Hora de abrir os envelopes."}
        </p>
        <div className="mt-4">
          <Link to={`/awards/${id}`} className="text-sm text-[#f0d98c] underline">
            Voltar para a premiação
          </Link>
        </div>
      </header>

      {!results.visible ? (
        <div className="mt-10">
          <Empty
            title="Resultados sob sigilo"
            hint="O administrador configurou para revelar só depois que a votação encerrar."
          />
        </div>
      ) : categories.length === 0 ? (
        <div className="mt-10">
          <Empty title="Nenhuma categoria aprovada ainda" hint="Os vencedores aparecem aqui depois das indicações e da votação." />
        </div>
      ) : (
        <>
          <div className="mt-10 space-y-6">
            {categories.slice(0, revealed).map((category) => {
              const winners = category.nominees.filter((n) => n.rank === 1);
              const podium = category.nominees.filter((n) => (n.rank ?? 99) <= 3);
              return (
                <div key={category.id} className="reveal-up">
                  <Card>
                    {category.imageUrl ? (
                      <img
                        src={category.imageUrl}
                        alt=""
                        className="mb-4 h-40 w-full rounded-2xl object-cover"
                      />
                    ) : null}
                    <p className="text-center text-xs uppercase tracking-[0.35em] text-[#d4af37]">
                      {category.name}
                    </p>
                    {category.totalVotes === 0 ? (
                      <p className="mt-4 text-center text-white/65">
                        Nenhum voto nesta categoria. O prêmio fica no cofre.
                      </p>
                    ) : (
                      <>
                        <div className="mt-5 flex flex-wrap justify-center gap-6">
                          {winners.map((winner) => (
                            <div key={winner.id} className="text-center">
                              <div className="flex justify-center">
                                <Avatar name={winner.displayName ?? "?"} photoUrl={winner.photoUrl} size={96} />
                              </div>
                              <p className="mt-2 text-4xl" aria-hidden>🏆</p>
                              <p className="gold-text text-3xl font-bold">{winner.displayName}</p>
                              <p className="text-sm text-white/65">
                                {winner.votes} votos · {winner.percent}%
                                {winner.tied ? " · empate" : ""}
                              </p>
                            </div>
                          ))}
                        </div>
                        <ul className="mx-auto mt-6 max-w-md space-y-2">
                          {podium.map((nominee) => (
                            <li
                              key={nominee.id}
                              className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-sm"
                            >
                              <span>
                                {nominee.rank}º {nominee.displayName}
                                {nominee.tied ? " (empatado)" : ""}
                              </span>
                              <span className="text-[#f0d98c]">
                                {nominee.votes} votos · {nominee.percent}%
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-3 text-center text-xs text-white/50">
                          {category.totalVotes} votos no total
                        </p>
                      </>
                    )}
                  </Card>
                </div>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            {!allRevealed ? (
              <GoldButton onClick={revealNext}>
                {revealed === 0 ? "Abrir o primeiro envelope" : "Revelar próxima categoria"}
              </GoldButton>
            ) : (
              <div className="space-y-3">
                <p className="text-xl">Fim da cerimônia. Até o ano que vem. 🏆</p>
                <GhostButton onClick={() => setRevealed(0)}>Recomeçar a revelação</GhostButton>
              </div>
            )}
            <p className="mt-3 text-sm text-white/55">
              {revealed} de {categories.length} categorias reveladas
            </p>
          </div>
        </>
      )}
    </main>
  );
}
