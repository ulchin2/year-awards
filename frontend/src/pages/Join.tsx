import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { post } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Card, ErrorNote, GoldButton, Loading } from "../components/ui";
import { useTranslation } from "../i18n";

export function JoinPage() {
  const { t } = useTranslation();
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
          setError(err instanceof Error ? err.message : t("join.invalid"));
          setBusy(false);
        });
    }
  }, [loading, user, code, navigate]);

  return (
    <main className="mx-auto max-w-md px-4 py-14 text-center">
      <h1 className="gold-text text-4xl font-bold">{t("join.title")}</h1>
      <div className="mt-8">
        <Card>
          {loading || busy ? <Loading /> : null}
          <ErrorNote message={error} />
          {!loading && !user ? (
            <div className="space-y-4">
              <p className="text-white/70">{t("join.prompt")}</p>
              <div className="flex justify-center gap-3">
                <Link to={`/login?next=/join/${code}`}>
                  <GoldButton>{t("common.login")}</GoldButton>
                </Link>
                <Link to={`/register?next=/join/${code}`} className="self-center text-[#f0d98c] underline">
                  {t("common.createAccount")}
                </Link>
              </div>
            </div>
          ) : null}
        </Card>
      </div>
    </main>
  );
}
