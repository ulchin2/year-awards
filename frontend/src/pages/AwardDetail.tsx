import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  api,
  del,
  patch,
  post,
  type AwardDetail as AwardDetailData,
  type Category,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import { Avatar, Card, Empty, ErrorNote, Field, GhostButton, GoldButton, Loading, BannerImage } from "../components/ui";
import { ImageUpload } from "../components/ImageUpload";

export function AwardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<AwardDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<AwardDetailData>(`/api/awards/${id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar.");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <ErrorNote message={error} />
        {!error ? <Loading /> : null}
      </main>
    );
  }

  const { award, members, categories } = data;
  const isAdmin = award.myRole === "ADMIN";
  const isMember = Boolean(award.myRole);
  const votingOpen = award.settings?.votingOpen ?? false;
  const inviteLink = award.inviteCode
    ? `${window.location.origin}/join/${award.inviteCode}`
    : null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-[#d4af37]">
          {award.year} · {award.isPublic ? "pública" : "privada"}
          {isMember ? (votingOpen ? " · votação aberta" : " · votação fechada") : ""}
          {award.settings?.votingClosesAt
            ? ` · até ${new Date(award.settings.votingClosesAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
            : ""}
        </p>
        <h1 className="gold-text mt-2 text-5xl font-bold">{award.name}</h1>
        {award.description ? <p className="mx-auto mt-3 max-w-xl text-white/70">{award.description}</p> : null}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to={`/awards/${award.id}/ceremony`}>
            <GoldButton>Cerimônia e resultados</GoldButton>
          </Link>
          {!isMember && user ? (
            <GhostButton
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  if (!award.inviteCode) throw new Error("Peça um código de convite ao administrador.");
                  await post("/api/awards/join", { code: award.inviteCode });
                }, "Você entrou na premiação.")
              }
            >
              Participar
            </GhostButton>
          ) : null}
        </div>
      </header>

      <div className="mt-6 space-y-3">
        <ErrorNote message={error} />
        {notice ? (
          <p className="rounded-xl border border-[#d4af37]/40 bg-[#2a2410]/60 px-4 py-2 text-sm text-[#f0d98c]">{notice}</p>
        ) : null}
      </div>

      {isMember && inviteLink ? (
        <section className="mt-8">
          <Card>
            <h2 className="text-xl font-bold">Convite</h2>
            <p className="mt-2 text-sm text-white/65">
              Código: <span className="font-mono text-[#f0d98c]">{award.inviteCode}</span>
            </p>
            <p className="mt-1 break-all text-sm text-white/65">{inviteLink}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <GhostButton
                onClick={() => {
                  void navigator.clipboard.writeText(inviteLink);
                  setNotice("Link de convite copiado.");
                }}
              >
                Copiar link
              </GhostButton>
              {isAdmin ? (
                <GhostButton
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      const result = await post<{ invitation: { token: string } }>(
                        `/api/awards/${award.id}/invitations`,
                        { expiresInDays: 30 },
                      );
                      await navigator.clipboard.writeText(
                        `${window.location.origin}/join/${result.invitation.token}`,
                      );
                    }, "Convite temporário criado e link copiado (vale 30 dias).")
                  }
                >
                  Criar convite temporário
                </GhostButton>
              ) : null}
              {isAdmin ? (
                <GhostButton
                  disabled={busy}
                  onClick={() => {
                    if (
                      !window.confirm(
                        "Trocar o código de convite? Os links já compartilhados param de funcionar.",
                      )
                    ) {
                      return;
                    }
                    void act(
                      () => post(`/api/awards/${award.id}/invite-code/rotate`, {}),
                      "Código de convite trocado. Compartilhe o novo link.",
                    );
                  }}
                >
                  Trocar código de convite
                </GhostButton>
              ) : null}
            </div>
          </Card>
        </section>
      ) : null}

      {isAdmin ? (
        <AdminPanel
          awardId={award.id}
          settings={award.settings}
          isPublic={award.isPublic}
          busy={busy}
          act={act}
        />
      ) : null}

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Participantes ({members.length})</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {members.map((member) => (
            <Card key={member.memberId}>
              <div className="flex items-center gap-3">
                <Avatar name={member.nickname || member.name} photoUrl={member.photoUrl} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{member.nickname || member.name}</p>
                  <p className="text-sm text-white/60">
                    {member.role === "ADMIN" ? "Administrador" : "Participante"}
                    {member.id === user?.id ? " · você" : ""}
                    {member.canCreateCategories && member.role !== "ADMIN"
                      ? " · pode criar categorias"
                      : ""}
                  </p>
                </div>
                {isAdmin && member.role !== "ADMIN" ? (
                  <GhostButton
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () =>
                          patch(`/api/awards/${award.id}/members/${member.id}`, {
                            canCreateCategories: !member.canCreateCategories,
                          }),
                        member.canCreateCategories
                          ? "Permissão de criar categorias retirada."
                          : "Permissão de criar categorias concedida.",
                      )
                    }
                  >
                    Criar categorias: {member.canCreateCategories ? "sim" : "não"}
                  </GhostButton>
                ) : null}
                {isAdmin && member.id !== award.creatorId ? (
                  <GhostButton
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () => del(`/api/awards/${award.id}/members/${member.id}`),
                        "Participante removido.",
                      )
                    }
                  >
                    Remover
                  </GhostButton>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Categorias</h2>
        {isMember ? (
          <SuggestCategory
            awardId={award.id}
            canCreateDirectly={
              isAdmin ||
              (award.settings?.allCanCreateCategories ?? false) ||
              (members.find((m) => m.id === user?.id)?.canCreateCategories ?? false)
            }
            busy={busy}
            act={act}
          />
        ) : null}
        {categories.length === 0 ? (
          <div className="mt-4">
            <Empty
              title="Nenhuma categoria ainda"
              hint={isMember ? "Sugira a primeira: maior emocionado do ano, maior sumido do grupo…" : "Volte quando as categorias forem anunciadas."}
            />
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {categories.map((category) => (
              <CategoryCard
                key={category.id}
                awardId={award.id}
                category={category}
                members={members}
                isAdmin={isAdmin}
                isMember={isMember}
                votingOpen={votingOpen}
                allowCustom={award.settings?.allowCustomNominees ?? false}
                busy={busy}
                act={act}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

type Act = (action: () => Promise<unknown>, success: string) => Promise<void>;

function AdminPanel({
  awardId,
  settings,
  isPublic,
  busy,
  act,
}: {
  awardId: string;
  settings: AwardDetailData["award"]["settings"];
  isPublic: boolean;
  busy: boolean;
  act: Act;
}) {
  const votingOpen = settings?.votingOpen ?? true;
  const [deadline, setDeadline] = useState("");
  useEffect(() => {
    if (settings?.votingClosesAt) {
      const date = new Date(settings.votingClosesAt);
      const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
      setDeadline(local.toISOString().slice(0, 16));
    } else {
      setDeadline("");
    }
  }, [settings?.votingClosesAt]);
  function toggle(body: Record<string, boolean | string | null>, success: string) {
    void act(() => patch(`/api/awards/${awardId}/settings`, body), success);
  }
  return (
    <section className="mt-8">
      <Card>
        <h2 className="text-xl font-bold">Painel do administrador</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <GoldButton
            disabled={busy}
            onClick={() =>
              toggle(votingOpen ? { votingOpen: false } : { votingOpen: true, votingClosesAt: null }, votingOpen ? "Votação encerrada." : "Votação aberta. Que comecem os votos.")
            }
          >
            {votingOpen ? "Encerrar votação" : "Abrir votação"}
          </GoldButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { hideResultsUntilClose: !(settings?.hideResultsUntilClose ?? true) },
                "Configuração de resultados atualizada.",
              )
            }
          >
            Resultados ocultos até encerrar: {settings?.hideResultsUntilClose ? "sim" : "não"}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { allowCustomNominees: !(settings?.allowCustomNominees ?? false) },
                "Configuração de indicações atualizada.",
              )
            }
          >
            Indicações personalizadas: {settings?.allowCustomNominees ? "sim" : "não"}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { resultsReleased: !(settings?.resultsReleased ?? false) },
                settings?.resultsReleased
                  ? "Resultados ocultados de novo."
                  : "Resultados liberados pra todo mundo.",
              )
            }
          >
            Resultados liberados: {settings?.resultsReleased ? "sim" : "não"}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { allCanCreateCategories: !(settings?.allCanCreateCategories ?? false) },
                settings?.allCanCreateCategories
                  ? "Agora só quem você autorizar cria categorias direto."
                  : "Todos podem criar categorias direto.",
              )
            }
          >
            Todos podem criar categorias: {settings?.allCanCreateCategories ? "sim" : "não"}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() => toggle({ isPublic: !isPublic }, "Visibilidade atualizada.")}
          >
            Premiação pública: {isPublic ? "sim" : "não"}
          </GhostButton>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <Field
              label="Votação aberta até (opcional)"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
          <GhostButton
            disabled={busy || !deadline}
            onClick={() =>
              toggle(
                { votingOpen: true, votingClosesAt: new Date(deadline).toISOString() },
                "Prazo de votação definido.",
              )
            }
          >
            Definir prazo
          </GhostButton>
          {settings?.votingClosesAt ? (
            <GhostButton
              disabled={busy}
              onClick={() => toggle({ votingClosesAt: null }, "Prazo removido. A votação fica aberta até você encerrar.")}
            >
              Sem prazo
            </GhostButton>
          ) : null}
        </div>
      </Card>
    </section>
  );
}

function SuggestCategory({
  awardId,
  canCreateDirectly,
  busy,
  act,
}: {
  awardId: string;
  canCreateDirectly: boolean;
  busy: boolean;
  act: Act;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [limit, setLimit] = useState(5);
  const [open, setOpen] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    await act(
      () =>
        post(`/api/awards/${awardId}/categories`, {
          name,
          description: description || undefined,
          imageUrl: imageUrl.trim() || undefined,
          nomineeLimit: limit,
        }),
      canCreateDirectly ? "Categoria criada." : "Categoria sugerida. Aguardando aprovação do administrador.",
    );
    setName("");
    setDescription("");
    setImageUrl("");
    setOpen(false);
  }

  if (!open) {
    return (
      <div className="mt-4">
        <GhostButton onClick={() => setOpen(true)}>
          {canCreateDirectly ? "Nova categoria" : "Sugerir categoria"}
        </GhostButton>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="mt-4">
      <Card>
        <div className="space-y-3">
          <Field label="Nome da categoria" required placeholder="Ex.: Maior emocionado do ano 🥹" value={name} onChange={(e) => setName(e.target.value)} />
          <Field label="Descrição (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <ImageUpload label="Foto da categoria (opcional)" value={imageUrl} onChange={setImageUrl} maxDimension={1200} />
          <Field label="Limite de indicados" type="number" min={2} max={20} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
          <div className="flex gap-2">
            <GoldButton type="submit" disabled={busy}>{canCreateDirectly ? "Criar" : "Enviar sugestão"}</GoldButton>
            <GhostButton type="button" onClick={() => setOpen(false)}>Cancelar</GhostButton>
          </div>
        </div>
      </Card>
    </form>
  );
}

function CategoryCard({
  awardId,
  category,
  members,
  isAdmin,
  isMember,
  votingOpen,
  allowCustom,
  busy,
  act,
}: {
  awardId: string;
  category: Category;
  members: AwardDetailData["members"];
  isAdmin: boolean;
  isMember: boolean;
  votingOpen: boolean;
  allowCustom: boolean;
  busy: boolean;
  act: Act;
}) {
  const [memberId, setMemberId] = useState("");
  const [customName, setCustomName] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [editing, setEditing] = useState(false);
  const [editingNomineeId, setEditingNomineeId] = useState<string | null>(null);
  const [nomineePhoto, setNomineePhoto] = useState("");
  const [editName, setEditName] = useState(category.name);
  const [editDescription, setEditDescription] = useState(category.description ?? "");
  const [editImageUrl, setEditImageUrl] = useState(category.imageUrl ?? "");
  const [editLimit, setEditLimit] = useState(category.nomineeLimit);

  function openEdit() {
    setEditName(category.name);
    setEditDescription(category.description ?? "");
    setEditImageUrl(category.imageUrl ?? "");
    setEditLimit(category.nomineeLimit);
    setEditing(true);
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    await act(
      () =>
        patch(`/api/awards/${awardId}/categories/${category.id}`, {
          name: editName.trim(),
          description: editDescription.trim(),
          imageUrl: editImageUrl,
          nomineeLimit: editLimit,
        }),
      "Categoria atualizada.",
    );
    setEditing(false);
  }
  const votedNames = members
    .filter((m) => category.votedMemberIds.includes(m.id))
    .map((m) => m.nickname || m.name);

  async function nominate(event: FormEvent) {
    event.preventDefault();
    await act(
      () =>
        post(`/api/awards/${awardId}/categories/${category.id}/nominees`, {
          ...(customName.trim() ? { customName: customName.trim() } : { userId: memberId }),
          ...(photoUrl.trim() ? { photoUrl: photoUrl.trim() } : {}),
        }),
      "Indicação registrada.",
    );
    setMemberId("");
    setCustomName("");
    setPhotoUrl("");
  }

  return (
    <Card>
      {category.imageUrl ? (
        <BannerImage src={category.imageUrl} className="mb-4 h-56 w-full rounded-2xl sm:h-80" />
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-2xl font-bold">{category.name}</h3>
          {category.description ? <p className="mt-1 text-sm text-white/65">{category.description}</p> : null}
          <p className="mt-2 text-xs uppercase tracking-widest text-[#d4af37]">
            {!category.approved
              ? "aguardando aprovação"
              : category.status === "OPEN"
                ? "indicações abertas"
                : "indicações encerradas"}
            {` · ${category.nominees.length}/${category.nomineeLimit} indicados`}
            {` · ${category.voteCount} votos`}
          </p>
          {category.createdByName ? (
            <p className="mt-1 text-sm text-white/55">
              Sugerida por <span className="text-[#f0d98c]">{category.createdByName}</span>
              {!category.approved ? " · aguardando sua aprovação" : ""}
            </p>
          ) : null}
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap gap-2">
            <GhostButton disabled={busy} onClick={openEdit}>
              Editar
            </GhostButton>
            {!category.approved ? (
              <GoldButton
                disabled={busy}
                onClick={() =>
                  void act(
                    () => patch(`/api/awards/${awardId}/categories/${category.id}`, { approved: true }),
                    "Categoria aprovada.",
                  )
                }
              >
                Aprovar
              </GoldButton>
            ) : null}
            <GhostButton
              disabled={busy}
              onClick={() =>
                void act(
                  () =>
                    patch(`/api/awards/${awardId}/categories/${category.id}`, {
                      status: category.status === "OPEN" ? "CLOSED" : "OPEN",
                    }),
                  category.status === "OPEN" ? "Indicações encerradas." : "Indicações reabertas.",
                )
              }
            >
              {category.status === "OPEN" ? "Encerrar indicações" : "Reabrir indicações"}
            </GhostButton>
            <GhostButton
              disabled={busy}
              onClick={() =>
                void act(
                  () => del(`/api/awards/${awardId}/categories/${category.id}`),
                  "Categoria excluída.",
                )
              }
            >
              Excluir
            </GhostButton>
          </div>
        ) : null}
      </div>

      {editing ? (
        <form onSubmit={saveEdit} className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
          <Field label="Nome da categoria" required value={editName} onChange={(e) => setEditName(e.target.value)} />
          <Field label="Descrição (opcional)" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
          <ImageUpload label="Foto da categoria (opcional)" value={editImageUrl} onChange={setEditImageUrl} maxDimension={1200} />
          <Field label="Limite de indicados" type="number" min={2} max={20} value={editLimit} onChange={(e) => setEditLimit(Number(e.target.value))} />
          <div className="flex gap-2">
            <GoldButton type="submit" disabled={busy || !editName.trim()}>Salvar</GoldButton>
            <GhostButton type="button" onClick={() => setEditing(false)}>Cancelar</GhostButton>
          </div>
        </form>
      ) : null}

      {category.nominees.length === 0 ? (
        <p className="mt-4 text-sm text-white/60">Nenhum indicado ainda.</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {category.nominees.map((nominee) => (
            <li key={nominee.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="flex items-center gap-3">
                <Avatar name={nominee.displayName ?? "?"} photoUrl={nominee.photoUrl} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{nominee.displayName}</p>
                  <p className="text-xs text-white/55">
                    indicado por {nominee.nominatedBy.name}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {isMember && nominee.approved && votingOpen ? (
                  category.myVoteNomineeId === nominee.id ? (
                    <GoldButton disabled>Seu voto ✓</GoldButton>
                  ) : (
                    <GoldButton
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () =>
                            post(`/api/awards/${awardId}/categories/${category.id}/vote`, {
                              nomineeId: nominee.id,
                            }),
                          category.iVoted
                            ? "Voto mudado. Segredo guardado."
                            : "Voto registrado. Segredo guardado.",
                        )
                      }
                    >
                      {category.iVoted ? "Mudar voto pra este" : "Votar"}
                    </GoldButton>
                  )
                ) : null}
                {isAdmin ? (
                  <GhostButton
                    disabled={busy}
                    onClick={() => {
                      setEditingNomineeId(editingNomineeId === nominee.id ? null : nominee.id);
                      setNomineePhoto(nominee.photoUrl ?? "");
                    }}
                  >
                    Editar foto
                  </GhostButton>
                ) : null}
                {isAdmin ? (
                  <GhostButton
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(`Remover a indicação de ${nominee.displayName ?? "indicado"}?`)) return;
                      void act(
                        () => patch(`/api/awards/${awardId}/nominees/${nominee.id}`, { approved: false }),
                        "Indicação removida.",
                      );
                    }}
                  >
                    Remover
                  </GhostButton>
                ) : null}
              </div>
              {isAdmin && editingNomineeId === nominee.id ? (
                <div className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-black/30 p-3">
                  <ImageUpload
                    label={`Foto de ${nominee.displayName ?? "indicado"} (vale pra todas as categorias)`}
                    value={nomineePhoto}
                    onChange={setNomineePhoto}
                  />
                  <div className="flex gap-2">
                    <GoldButton
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () =>
                            patch(`/api/awards/${awardId}/nominees/${nominee.id}`, {
                              photoUrl: nomineePhoto,
                            }),
                          "Foto atualizada em todas as categorias.",
                        ).then(() => setEditingNomineeId(null))
                      }
                    >
                      Salvar foto
                    </GoldButton>
                    <GhostButton disabled={busy} onClick={() => setEditingNomineeId(null)}>
                      Cancelar
                    </GhostButton>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {isMember && category.approved && !votingOpen && category.nominees.length > 0 ? (
        <p className="mt-4 rounded-xl border border-[#d4af37]/30 bg-[#2a2410]/50 px-4 py-3 text-sm text-[#f0d98c]">
          A votação está fechada, por isso não há botão de votar aqui.
          {isAdmin
            ? " Abra em \u201cPainel do administrador\u201d, no topo desta página."
            : " O administrador abre quando as indicações terminarem."}
        </p>
      ) : null}

      {isMember && category.approved && category.status === "OPEN" ? (
        <form onSubmit={nominate} className="mt-4 flex flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5"
            aria-label="Indicar membro do grupo"
          >
            <option value="">Indicar membro do grupo…</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.nickname || member.name}
              </option>
            ))}
          </select>
          {allowCustom ? (
            <input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="ou nome personalizado"
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 placeholder:text-white/30"
            />
          ) : null}
          <GhostButton type="submit" disabled={busy || (!memberId && !customName.trim())}>
            Indicar
          </GhostButton>
          </div>
          <ImageUpload label="Foto do indicado (opcional)" value={photoUrl} onChange={setPhotoUrl} />
        </form>
      ) : null}

      {votingOpen || category.voteCount > 0 ? (
        <p className="mt-4 text-sm text-white/60">
          {category.iVoted ? "Você já votou nesta categoria. " : ""}
          {votedNames.length > 0
            ? `Já votaram: ${votedNames.join(", ")} (${votedNames.length}/${members.length}).`
            : "Ninguém votou ainda nesta categoria."}
        </p>
      ) : null}
    </Card>
  );
}
