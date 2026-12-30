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
import { useTranslation } from "../i18n";

export function AwardDetailPage() {
  const { t, formatNumber, formatDateTime } = useTranslation();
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
      setError(err instanceof Error ? err.message : t("common.loadError"));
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
      setError(err instanceof Error ? err.message : t("common.genericError"));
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
          {award.year} · {award.isPublic ? t("award.public") : t("award.private")}
          {isMember ? (votingOpen ? ` · ${t("award.votingOpen")}` : ` · ${t("award.votingClosed")}`) : ""}
          {award.settings?.votingClosesAt
            ? ` · ${t("award.until", { date: formatDateTime(new Date(award.settings.votingClosesAt)) })}`
            : ""}
        </p>
        <h1 className="gold-text mt-2 text-5xl font-bold">{award.name}</h1>
        {award.description ? <p className="mx-auto mt-3 max-w-xl text-white/70">{award.description}</p> : null}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to={`/awards/${award.id}/ceremony`}>
            <GoldButton>{t("award.ceremonyResults")}</GoldButton>
          </Link>
          {!isMember && user ? (
            <GhostButton
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  if (!award.inviteCode) throw new Error(t("award.askInvite"));
                  await post("/api/awards/join", { code: award.inviteCode });
                }, t("award.joined"))
              }
            >
              {t("award.participate")}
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
            <h2 className="text-xl font-bold">{t("award.invite")}</h2>
            <p className="mt-2 text-sm text-white/65">
              {t("award.code")} <span className="font-mono text-[#f0d98c]">{award.inviteCode}</span>
            </p>
            <p className="mt-1 break-all text-sm text-white/65">{inviteLink}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <GhostButton
                onClick={() => {
                  void navigator.clipboard.writeText(inviteLink);
                  setNotice(t("award.inviteCopied"));
                }}
              >
                {t("award.copyLink")}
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
                    }, t("award.tempInviteCreated"))
                  }
                >
                  {t("award.createTempInvite")}
                </GhostButton>
              ) : null}
              {isAdmin ? (
                <GhostButton
                  disabled={busy}
                  onClick={() => {
                    if (
                      !window.confirm(
                        t("award.rotateConfirm"),
                      )
                    ) {
                      return;
                    }
                    void act(
                      () => post(`/api/awards/${award.id}/invite-code/rotate`, {}),
                      t("award.rotated"),
                    );
                  }}
                >
                  {t("award.rotateCode")}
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
        <h2 className="text-2xl font-bold">{t("award.participants", { count: formatNumber(members.length) })}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {members.map((member) => (
            <Card key={member.memberId}>
              <div className="flex items-center gap-3">
                <Avatar name={member.nickname || member.name} photoUrl={member.photoUrl} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{member.nickname || member.name}</p>
                  <p className="text-sm text-white/60">
                    {member.role === "ADMIN" ? t("award.admin") : t("award.participant")}
                    {member.id === user?.id ? ` · ${t("award.you")}` : ""}
                    {member.canCreateCategories && member.role !== "ADMIN"
                      ? ` · ${t("award.canCreateCategories")}`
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
                          ? t("award.permissionRevoked")
                          : t("award.permissionGranted"),
                      )
                    }
                  >
                    {t("award.createCategoriesPermission", { value: member.canCreateCategories ? t("common.yes") : t("common.no") })}
                  </GhostButton>
                ) : null}
                {isAdmin && member.id !== award.creatorId ? (
                  <GhostButton
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () => del(`/api/awards/${award.id}/members/${member.id}`),
                        t("award.participantRemoved"),
                      )
                    }
                  >
                    {t("common.remove")}
                  </GhostButton>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">{t("award.categories")}</h2>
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
              title={t("award.noCategories")}
              hint={isMember ? t("award.noCategoriesMemberHint") : t("award.noCategoriesVisitorHint")}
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
  const { t } = useTranslation();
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
        <h2 className="text-xl font-bold">{t("admin.title")}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <GoldButton
            disabled={busy}
            onClick={() =>
              toggle(votingOpen ? { votingOpen: false } : { votingOpen: true, votingClosesAt: null }, votingOpen ? t("admin.votingClosedNotice") : t("admin.votingOpenedNotice"))
            }
          >
            {votingOpen ? t("admin.closeVoting") : t("admin.openVoting")}
          </GoldButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { hideResultsUntilClose: !(settings?.hideResultsUntilClose ?? true) },
                t("admin.resultsSettingsUpdated"),
              )
            }
          >
            {t("admin.hideResults", { value: settings?.hideResultsUntilClose ? t("common.yes") : t("common.no") })}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { allowCustomNominees: !(settings?.allowCustomNominees ?? false) },
                t("admin.nomineesSettingsUpdated"),
              )
            }
          >
            {t("admin.customNominees", { value: settings?.allowCustomNominees ? t("common.yes") : t("common.no") })}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { resultsReleased: !(settings?.resultsReleased ?? false) },
                settings?.resultsReleased
                  ? t("admin.resultsHiddenAgain")
                  : t("admin.resultsReleasedNotice"),
              )
            }
          >
            {t("admin.resultsReleased", { value: settings?.resultsReleased ? t("common.yes") : t("common.no") })}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() =>
              toggle(
                { allCanCreateCategories: !(settings?.allCanCreateCategories ?? false) },
                settings?.allCanCreateCategories
                  ? t("admin.onlyAuthorizedCreate")
                  : t("admin.everyoneCanCreate"),
              )
            }
          >
            {t("admin.everyoneCanCreateLabel", { value: settings?.allCanCreateCategories ? t("common.yes") : t("common.no") })}
          </GhostButton>
          <GhostButton
            disabled={busy}
            onClick={() => toggle({ isPublic: !isPublic }, t("admin.visibilityUpdated"))}
          >
            {t("admin.publicAward", { value: isPublic ? t("common.yes") : t("common.no") })}
          </GhostButton>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <Field
              label={t("admin.votingUntilOptional")}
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
                t("admin.deadlineSet"),
              )
            }
          >
            {t("admin.setDeadline")}
          </GhostButton>
          {settings?.votingClosesAt ? (
            <GhostButton
              disabled={busy}
              onClick={() => toggle({ votingClosesAt: null }, t("admin.deadlineRemoved"))}
            >
              {t("admin.noDeadline")}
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
  const { t } = useTranslation();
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
      canCreateDirectly ? t("category.created") : t("category.suggested"),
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
          {canCreateDirectly ? t("category.new") : t("category.suggest")}
        </GhostButton>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="mt-4">
      <Card>
        <div className="space-y-3">
          <Field label={t("category.name")} required placeholder={t("category.namePlaceholder")} value={name} onChange={(e) => setName(e.target.value)} />
          <Field label={t("common.descriptionOptional")} value={description} onChange={(e) => setDescription(e.target.value)} />
          <ImageUpload label={t("category.photoOptional")} value={imageUrl} onChange={setImageUrl} maxDimension={1200} />
          <Field label={t("category.nomineeLimit")} type="number" min={2} max={20} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
          <div className="flex gap-2">
            <GoldButton type="submit" disabled={busy}>{canCreateDirectly ? t("category.create") : t("category.sendSuggestion")}</GoldButton>
            <GhostButton type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</GhostButton>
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
  const { t, formatNumber } = useTranslation();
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
      t("category.updated"),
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
      t("category.nominationRegistered"),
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
              ? t("category.awaitingApproval")
              : category.status === "OPEN"
                ? t("category.nominationsOpen")
                : t("category.nominationsClosed")}
            {` · ${t("category.nomineesCount", { count: formatNumber(category.nominees.length), limit: formatNumber(category.nomineeLimit) })}`}
            {` · ${t("category.votesCount", { count: formatNumber(category.voteCount) })}`}
          </p>
          {category.createdByName ? (
            <p className="mt-1 text-sm text-white/55">
              {t("category.suggestedBy")} <span className="text-[#f0d98c]">{category.createdByName}</span>
              {!category.approved ? ` · ${t("category.awaitingYourApproval")}` : ""}
            </p>
          ) : null}
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap gap-2">
            <GhostButton disabled={busy} onClick={openEdit}>
              {t("common.edit")}
            </GhostButton>
            {!category.approved ? (
              <GoldButton
                disabled={busy}
                onClick={() =>
                  void act(
                    () => patch(`/api/awards/${awardId}/categories/${category.id}`, { approved: true }),
                    t("category.approved"),
                  )
                }
              >
                {t("category.approve")}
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
                  category.status === "OPEN" ? t("category.nominationsClosedNotice") : t("category.nominationsReopenedNotice"),
                )
              }
            >
              {category.status === "OPEN" ? t("category.closeNominations") : t("category.reopenNominations")}
            </GhostButton>
            <GhostButton
              disabled={busy}
              onClick={() =>
                void act(
                  () => del(`/api/awards/${awardId}/categories/${category.id}`),
                  t("category.deleted"),
                )
              }
            >
              {t("category.delete")}
            </GhostButton>
          </div>
        ) : null}
      </div>

      {editing ? (
        <form onSubmit={saveEdit} className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
          <Field label={t("category.name")} required value={editName} onChange={(e) => setEditName(e.target.value)} />
          <Field label={t("common.descriptionOptional")} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
          <ImageUpload label={t("category.photoOptional")} value={editImageUrl} onChange={setEditImageUrl} maxDimension={1200} />
          <Field label={t("category.nomineeLimit")} type="number" min={2} max={20} value={editLimit} onChange={(e) => setEditLimit(Number(e.target.value))} />
          <div className="flex gap-2">
            <GoldButton type="submit" disabled={busy || !editName.trim()}>{t("common.save")}</GoldButton>
            <GhostButton type="button" onClick={() => setEditing(false)}>{t("common.cancel")}</GhostButton>
          </div>
        </form>
      ) : null}

      {category.nominees.length === 0 ? (
        <p className="mt-4 text-sm text-white/60">{t("category.noNominees")}</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {category.nominees.map((nominee) => (
            <li key={nominee.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="flex items-center gap-3">
                <Avatar name={nominee.displayName ?? "?"} photoUrl={nominee.photoUrl} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{nominee.displayName}</p>
                  <p className="text-xs text-white/55">
                    {t("category.nominatedBy", { name: nominee.nominatedBy.name })}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {isMember && nominee.approved && votingOpen ? (
                  category.myVoteNomineeId === nominee.id ? (
                    <GoldButton disabled>{t("category.yourVote")}</GoldButton>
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
                            ? t("category.voteChanged")
                            : t("category.voteRegistered"),
                        )
                      }
                    >
                      {category.iVoted ? t("category.changeVote") : t("category.vote")}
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
                    {t("category.editPhoto")}
                  </GhostButton>
                ) : null}
                {isAdmin ? (
                  <GhostButton
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(t("category.removeNominationConfirm", { name: nominee.displayName ?? t("category.nomineeFallback") }))) return;
                      void act(
                        () => patch(`/api/awards/${awardId}/nominees/${nominee.id}`, { approved: false }),
                        t("category.nominationRemoved"),
                      );
                    }}
                  >
                    {t("common.remove")}
                  </GhostButton>
                ) : null}
              </div>
              {isAdmin && editingNomineeId === nominee.id ? (
                <div className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-black/30 p-3">
                  <ImageUpload
                    label={t("category.photoForAll", { name: nominee.displayName ?? t("category.nomineeFallback") })}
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
                          t("category.photoUpdated"),
                        ).then(() => setEditingNomineeId(null))
                      }
                    >
                      {t("category.savePhoto")}
                    </GoldButton>
                    <GhostButton disabled={busy} onClick={() => setEditingNomineeId(null)}>
                      {t("common.cancel")}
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
          {t("category.votingClosedNote")}
          {isAdmin ? t("category.votingClosedAdmin") : t("category.votingClosedMember")}
        </p>
      ) : null}

      {isMember && category.approved && category.status === "OPEN" ? (
        <form onSubmit={nominate} className="mt-4 flex flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5"
            aria-label={t("category.nominateMember")}
          >
            <option value="">{t("category.nominateMemberPlaceholder")}</option>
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
              placeholder={t("category.customNamePlaceholder")}
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 placeholder:text-white/30"
            />
          ) : null}
          <GhostButton type="submit" disabled={busy || (!memberId && !customName.trim())}>
            {t("category.nominate")}
          </GhostButton>
          </div>
          <ImageUpload label={t("category.nomineePhotoOptional")} value={photoUrl} onChange={setPhotoUrl} />
        </form>
      ) : null}

      {votingOpen || category.voteCount > 0 ? (
        <p className="mt-4 text-sm text-white/60">
          {category.iVoted ? t("category.youVoted") : ""}
          {votedNames.length > 0
            ? t("category.alreadyVoted", {
                names: votedNames.join(", "),
                count: formatNumber(votedNames.length),
                total: formatNumber(members.length),
              })
            : t("category.nobodyVoted")}
        </p>
      ) : null}
    </Card>
  );
}
