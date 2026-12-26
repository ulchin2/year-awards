import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { post } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Card, ErrorNote, GoldButton, Loading } from "../components/ui";

export function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && code) {
      setBusy(true);
      post<{ awardId: string }>("/api/awards/join", { code })
        .then((data) => navigate(`/awards/${data.awardId}`))
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : "Convite inválido.");
          setBusy(false);
        });
    }
  }, [loading, user, code, navigate]);

  return (
    <main className="mx-auto max-w-md px-4 py-14 text-center">
      <h1 className="gold-text text-4xl font-bold">Você foi convidado</h1>
      <div className="mt-8">
        <Card>
          {loading || busy ? <Loading /> : null}
          <ErrorNote message={error} />
          {!loading && !user ? (
            <div className="space-y-4">
              <p className="text-white/70">Entre ou crie uma conta para participar da premiação.</p>
              <div className="flex justify-center gap-3">
                <Link to={`/login?next=/join/${code}`}>
                  <GoldButton>Entrar</GoldButton>
                </Link>
                <Link to={`/register?next=/join/${code}`} className="self-center text-[#f0d98c] underline">
                  Criar conta
                </Link>
              </div>
            </div>
          ) : null}
        </Card>
      </div>
    </main>
  );
}
