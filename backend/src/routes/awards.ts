import { Router } from "express";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { HttpError, handleError } from "../http.js";
import {
  membershipRole,
  optionalAuth,
  requireAuth,
  type AuthedRequest,
} from "../middleware/auth.js";
import { joinLimiter } from "../middleware/rateLimit.js";
import { imageUrl } from "../validation.js";
import {
  canViewAward,
  effectiveVotingOpen,
  computeResults,
  isAdmin,
  nomineeIdentityKey,
  resultsVisible,
} from "../domain/rules.js";

export const awardsRouter = Router();

// 32 unambiguous characters (no 0/O, 1/I): a 10-char invite code carries
// 50 bits of entropy while staying easy to type from a phone screen.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function code(length = 10): string {
  return Array.from({ length }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

async function getAwardOr404(id: string) {
  const award = await prisma.award.findUnique({
    where: { id },
    include: { settings: true },
  });
  if (!award) throw new HttpError(404, "Premiação não encontrada.");
  return award;
}

async function requireView(awardId: string, userId: string | undefined) {
  const award = await getAwardOr404(awardId);
  const role = await membershipRole(awardId, userId);
  if (!canViewAward(award.isPublic, role)) {
    throw new HttpError(403, "Esta premiação é privada.");
  }
  return { award, role };
}

async function requireMember(awardId: string, userId: string | undefined) {
  const { award, role } = await requireView(awardId, userId);
  if (!role) throw new HttpError(403, "Você não participa desta premiação.");
  return { award, role };
}

async function requireAdmin(awardId: string, userId: string | undefined) {
  const { award, role } = await requireMember(awardId, userId);
  if (!isAdmin(role)) throw new HttpError(403, "Só administradores podem fazer isso.");
  return { award, role };
}

const awardSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da premiação."),
  description: z.string().trim().max(500).optional(),
  imageUrl: imageUrl.optional(),
  year: z.number().int().min(2000).max(2100),
  isPublic: z.boolean().default(false),
  votingClosesAt: z.string().datetime().optional(),
});

const settingsSchema = z.object({
  hideResultsUntilClose: z.boolean().optional(),
  allowCustomNominees: z.boolean().optional(),
  votingOpen: z.boolean().optional(),
  votingClosesAt: z.string().datetime().nullable().optional(),
  resultsReleased: z.boolean().optional(),
  allCanCreateCategories: z.boolean().optional(),
  isPublic: z.boolean().optional(),
});

const categorySchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da categoria."),
  description: z.string().trim().max(500).optional(),
  imageUrl: imageUrl.optional(),
  nomineeLimit: z.number().int().min(2).max(20).default(5),
});

const categoryPatchSchema = categorySchema.partial().extend({
  status: z.enum(["OPEN", "CLOSED"]).optional(),
  approved: z.boolean().optional(),
  // empty string or null clears the photo when editing
  imageUrl: imageUrl.or(z.literal("")).nullable().optional(),
});

const nomineeSchema = z
  .object({
    userId: z.string().min(1).optional(),
    customName: z.string().trim().min(1).max(80).optional(),
    photoUrl: imageUrl.optional(),
  })
  .refine((d) => Boolean(d.userId) !== Boolean(d.customName), {
    message: "Indique um membro do grupo ou um nome personalizado.",
  });

// Dashboard: my awards + public awards + pending counts for admins
awardsRouter.get("/", optionalAuth, async (req: AuthedRequest, res) => {
  try {
    const userId = req.userId;
    const awards = await prisma.award.findMany({
      where: userId
        ? { OR: [{ isPublic: true }, { members: { some: { userId } } }] }
        : { isPublic: true },
      include: {
        settings: true,
        members: userId ? { where: { userId }, select: { role: true } } : false,
        _count: { select: { members: true, categories: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const result = await Promise.all(
      awards.map(async (award) => {
        const role = userId
          ? ((award.members as { role: string }[] | undefined)?.[0]?.role ?? null)
          : null;
        let pendingCategories = 0;
        let pendingNominees = 0;
        if (isAdmin(role)) {
          pendingCategories = await prisma.category.count({
            where: { awardId: award.id, approved: false },
          });
          pendingNominees = await prisma.nominee.count({
            where: { category: { awardId: award.id }, approved: false },
          });
        }
        return {
          id: award.id,
          name: award.name,
          description: award.description,
          imageUrl: award.imageUrl,
          year: award.year,
          isPublic: award.isPublic,
          inviteCode: role ? award.inviteCode : null,
          memberCount: award._count.members,
          categoryCount: award._count.categories,
          votingOpen: effectiveVotingOpen(award.settings),
          myRole: role,
          pendingCategories,
          pendingNominees,
        };
      }),
    );
    res.json({ awards: result });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.post("/", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const data = awardSchema.parse(req.body);
    const award = await prisma.award.create({
      data: {
        name: data.name,
        description: data.description || null,
        imageUrl: data.imageUrl || null,
        year: data.year,
        isPublic: data.isPublic,
        inviteCode: code(),
        creatorId: req.userId as string,
        members: { create: { userId: req.userId as string, role: "ADMIN" } },
        settings: {
          create: {
            votingOpen: true,
            votingClosesAt: data.votingClosesAt ? new Date(data.votingClosesAt) : null,
          },
        },
      },
      include: { settings: true },
    });
    res.status(201).json({ award: { ...award, myRole: "ADMIN" } });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.post("/join", requireAuth, joinLimiter, async (req: AuthedRequest, res) => {
  try {
    const { code: rawInvite } = z.object({ code: z.string().trim().min(1) }).parse(req.body);
    const invite = rawInvite.toUpperCase();
    const award = await prisma.award.findFirst({
      where: {
        OR: [{ inviteCode: invite }, { invitations: { some: { token: invite } } }],
      },
      include: { invitations: { where: { token: invite } } },
    });
    if (!award) throw new HttpError(404, "Código de convite inválido.");
    const invitation = award.invitations[0];
    if (invitation) {
      if (invitation.expiresAt && invitation.expiresAt < new Date()) {
        throw new HttpError(410, "Este convite expirou.");
      }
      if (invitation.maxUses !== null && invitation.uses >= invitation.maxUses) {
        throw new HttpError(410, "Este convite já atingiu o limite de usos.");
      }
    }
    const existing = await prisma.awardMember.findUnique({
      where: { awardId_userId: { awardId: award.id, userId: req.userId as string } },
    });
    if (!existing) {
      await prisma.awardMember.create({
        data: { awardId: award.id, userId: req.userId as string, role: "PARTICIPANT" },
      });
      if (invitation) {
        await prisma.invitation.update({
          where: { id: invitation.id },
          data: { uses: { increment: 1 } },
        });
      }
    }
    res.json({ awardId: award.id, alreadyMember: Boolean(existing) });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.get("/:id", optionalAuth, async (req: AuthedRequest, res) => {
  try {
    const { award, role } = await requireView(req.params.id, req.userId);
    const [members, categories] = await Promise.all([
      prisma.awardMember.findMany({
        where: { awardId: award.id },
        include: {
          user: { select: { id: true, name: true, nickname: true, photoUrl: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.category.findMany({
        where: { awardId: award.id, ...(isAdmin(role) ? {} : { approved: true }) },
        include: {
          nominees: {
            where: isAdmin(role) ? {} : { approved: true },
            include: {
              user: { select: { id: true, name: true, nickname: true, photoUrl: true } },
              nominatedBy: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: "asc" },
          },
          votes: { select: { voterId: true, nomineeId: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    const photos = photoByIdentity(categories);
    res.json({
      award: {
        id: award.id,
        name: award.name,
        description: award.description,
        imageUrl: award.imageUrl,
        year: award.year,
        isPublic: award.isPublic,
        inviteCode: role ? award.inviteCode : null,
        creatorId: award.creatorId,
        myRole: role,
        settings: award.settings
          ? {
              hideResultsUntilClose: award.settings.hideResultsUntilClose,
              allowCustomNominees: award.settings.allowCustomNominees,
              votingOpen: effectiveVotingOpen(award.settings),
              votingClosesAt: award.settings.votingClosesAt?.toISOString() ?? null,
              resultsReleased: award.settings.resultsReleased,
              allCanCreateCategories: award.settings.allCanCreateCategories,
            }
          : null,
      },
      members: members.map((m) => ({
        ...m.user,
        role: m.role,
        memberId: m.id,
        canCreateCategories: m.canCreateCategories,
      })),
      categories: categories.map((category) => {
        const votedIds = new Set(category.votes.map((v) => v.voterId));
        return {
          id: category.id,
          name: category.name,
          description: category.description,
          imageUrl: category.imageUrl,
          nomineeLimit: category.nomineeLimit,
          status: category.status,
          approved: category.approved,
          createdById: category.createdById,
          createdByName: (() => {
            const creator = members.find((m) => m.userId === category.createdById);
            return creator ? creator.user.nickname || creator.user.name : null;
          })(),
          nominees: category.nominees.map((n) => ({
            id: n.id,
            userId: n.userId,
            customName: n.customName,
            displayName: n.user ? n.user.nickname || n.user.name : n.customName,
            photoUrl: n.photoUrl ?? n.user?.photoUrl ?? photos.get(n.identityKey) ?? null,
            nominatedBy: n.nominatedBy,
            approved: n.approved,
          })),
          // who already voted, never what they voted for
          votedMemberIds: members.filter((m) => votedIds.has(m.userId)).map((m) => m.userId),
          voteCount: category.votes.length,
          iVoted: req.userId ? votedIds.has(req.userId) : false,
          // only ever the requester's own choice, nobody else's
          myVoteNomineeId:
            category.votes.find((v) => v.voterId === req.userId)?.nomineeId ?? null,
        };
      }),
    });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.patch("/:id/settings", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    const data = settingsSchema.parse(req.body);
    if (data.isPublic !== undefined) {
      await prisma.award.update({ where: { id: award.id }, data: { isPublic: data.isPublic } });
    }
    const settings = await prisma.awardSettings.upsert({
      where: { awardId: award.id },
      update: {
        ...(data.hideResultsUntilClose !== undefined
          ? { hideResultsUntilClose: data.hideResultsUntilClose }
          : {}),
        ...(data.allowCustomNominees !== undefined
          ? { allowCustomNominees: data.allowCustomNominees }
          : {}),
        ...(data.votingOpen !== undefined ? { votingOpen: data.votingOpen } : {}),
        ...(data.resultsReleased !== undefined
          ? { resultsReleased: data.resultsReleased }
          : {}),
        ...(data.allCanCreateCategories !== undefined
          ? { allCanCreateCategories: data.allCanCreateCategories }
          : {}),
        ...(data.votingClosesAt !== undefined
          ? { votingClosesAt: data.votingClosesAt ? new Date(data.votingClosesAt) : null }
          : {}),
      },
      create: {
        awardId: award.id,
        hideResultsUntilClose: data.hideResultsUntilClose ?? true,
        allowCustomNominees: data.allowCustomNominees ?? false,
        votingOpen: data.votingOpen ?? true,
        votingClosesAt: data.votingClosesAt ? new Date(data.votingClosesAt) : null,
        resultsReleased: data.resultsReleased ?? false,
        allCanCreateCategories: data.allCanCreateCategories ?? false,
      },
    });
    res.json({ settings });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.post("/:id/invitations", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    const data = z
      .object({
        expiresInDays: z.number().int().min(1).max(365).optional(),
        maxUses: z.number().int().min(1).optional(),
      })
      .parse(req.body ?? {});
    const invitation = await prisma.invitation.create({
      data: {
        awardId: award.id,
        token: code(16),
        expiresAt: data.expiresInDays
          ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000)
          : null,
        maxUses: data.maxUses ?? null,
      },
    });
    res.status(201).json({ invitation });
  } catch (error) {
    handleError(res, error);
  }
});

// Rotating the code revokes every invite link shared so far.
awardsRouter.post("/:id/invite-code/rotate", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const updated = await prisma.award.update({
          where: { id: award.id },
          data: { inviteCode: code() },
          select: { inviteCode: true },
        });
        res.json({ inviteCode: updated.inviteCode });
        return;
      } catch (error) {
        if ((error as { code?: string }).code !== "P2002" || attempt === 4) throw error;
      }
    }
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.delete("/:id/members/:userId", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    if (req.params.userId === award.creatorId) {
      throw new HttpError(400, "O criador da premiação não pode ser removido.");
    }
    await prisma.awardMember.delete({
      where: { awardId_userId: { awardId: award.id, userId: req.params.userId } },
    });
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.patch("/:id/members/:userId", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    const data = z.object({ canCreateCategories: z.boolean() }).parse(req.body);
    const member = await prisma.awardMember.updateMany({
      where: { awardId: award.id, userId: req.params.userId },
      data: { canCreateCategories: data.canCreateCategories },
    });
    if (member.count === 0) throw new HttpError(404, "Participante não encontrado.");
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error);
  }
});

// Categories
awardsRouter.post("/:id/categories", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award, role } = await requireMember(req.params.id, req.userId);
    const data = categorySchema.parse(req.body);
    const member = await prisma.awardMember.findUnique({
      where: { awardId_userId: { awardId: award.id, userId: req.userId as string } },
      select: { canCreateCategories: true },
    });
    const canCreateDirectly =
      isAdmin(role) ||
      (award.settings?.allCanCreateCategories ?? false) ||
      (member?.canCreateCategories ?? false);
    const category = await prisma.category.create({
      data: {
        awardId: award.id,
        name: data.name,
        description: data.description || null,
        imageUrl: data.imageUrl || null,
        nomineeLimit: data.nomineeLimit,
        approved: canCreateDirectly,
        createdById: req.userId as string,
      },
    });
    res.status(201).json({ category });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.patch("/:id/categories/:categoryId", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    const data = categoryPatchSchema.parse(req.body);
    const category = await prisma.category.updateMany({
      where: { id: req.params.categoryId, awardId: award.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
        ...(data.nomineeLimit !== undefined ? { nomineeLimit: data.nomineeLimit } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.approved !== undefined ? { approved: data.approved } : {}),
      },
    });
    if (category.count === 0) throw new HttpError(404, "Categoria não encontrada.");
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error);
  }
});

awardsRouter.delete("/:id/categories/:categoryId", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    const deleted = await prisma.category.deleteMany({
      where: { id: req.params.categoryId, awardId: award.id },
    });
    if (deleted.count === 0) throw new HttpError(404, "Categoria não encontrada.");
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error);
  }
});

/** Photo per person across every category of the award (legacy fallback). */
function photoByIdentity(
  categories: { nominees: { identityKey: string; photoUrl: string | null }[] }[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const category of categories) {
    for (const nominee of category.nominees) {
      if (nominee.photoUrl && !map.has(nominee.identityKey)) {
        map.set(nominee.identityKey, nominee.photoUrl);
      }
    }
  }
  return map;
}

/**
 * A person's photo is global: setting it in one category applies
 * everywhere. Members use their profile photo as the single source;
 * custom nominees share the photo across categories of the award.
 */
async function propagateNomineePhoto(
  awardId: string,
  nominee: { userId: string | null; identityKey: string },
  photoUrl: string | null,
) {
  if (nominee.userId) {
    await prisma.user.update({ where: { id: nominee.userId }, data: { photoUrl } });
    await prisma.nominee.updateMany({
      where: { userId: nominee.userId },
      data: { photoUrl: null },
    });
  } else {
    await prisma.nominee.updateMany({
      where: { identityKey: nominee.identityKey, category: { awardId } },
      data: { photoUrl },
    });
  }
}

// Nominations
awardsRouter.post(
  "/:id/categories/:categoryId/nominees",
  requireAuth,
  async (req: AuthedRequest, res) => {
    try {
      const { award, role } = await requireMember(req.params.id, req.userId);
      const data = nomineeSchema.parse(req.body);
      const category = await prisma.category.findFirst({
        where: { id: req.params.categoryId, awardId: award.id },
        include: { _count: { select: { nominees: true } } },
      });
      if (!category) throw new HttpError(404, "Categoria não encontrada.");
      if (!category.approved) throw new HttpError(400, "Categoria ainda não aprovada.");
      if (category.status !== "OPEN") throw new HttpError(400, "Indicações encerradas nesta categoria.");
      if (category._count.nominees >= category.nomineeLimit) {
        throw new HttpError(400, "Limite de indicados atingido nesta categoria.");
      }
      if (data.customName && !award.settings?.allowCustomNominees) {
        throw new HttpError(403, "Indicações personalizadas estão desativadas nesta premiação.");
      }
      if (data.userId) {
        const member = await prisma.awardMember.findUnique({
          where: { awardId_userId: { awardId: award.id, userId: data.userId } },
        });
        if (!member) throw new HttpError(400, "Só é possível indicar membros do grupo.");
      }
      const identityKey = nomineeIdentityKey(data.userId ?? null, data.customName ?? null);
      let photoUrl = data.photoUrl ?? null;
      if (!photoUrl) {
        // already photographed in another category: reuse that photo
        const existing = await prisma.nominee.findFirst({
          where: { identityKey, category: { awardId: award.id }, photoUrl: { not: null } },
          select: { photoUrl: true },
        });
        photoUrl = existing?.photoUrl ?? null;
      }
      const nominee = await prisma.nominee.create({
        data: {
          categoryId: category.id,
          userId: data.userId ?? null,
          customName: data.customName ?? null,
          photoUrl,
          identityKey,
          nominatedById: req.userId as string,
          // anyone can nominate, no approval queue
          approved: true,
        },
      });
      if (data.photoUrl && (!data.userId || isAdmin(role) || data.userId === req.userId)) {
        await propagateNomineePhoto(award.id, nominee, data.photoUrl);
      }
      res.status(201).json({ nominee });
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        res.status(409).json({ error: "Essa pessoa já foi indicada nesta categoria." });
        return;
      }
      handleError(res, error);
    }
  },
);

awardsRouter.patch("/:id/nominees/:nomineeId", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireAdmin(req.params.id, req.userId);
    const data = z
      .object({
        approved: z.boolean().optional(),
        photoUrl: imageUrl.or(z.literal("")).nullable().optional(),
      })
      .parse(req.body);
    const nominee = await prisma.nominee.findFirst({
      where: { id: req.params.nomineeId, category: { awardId: award.id } },
    });
    if (!nominee) throw new HttpError(404, "Indicação não encontrada.");
    if (data.approved === false) {
      await prisma.nominee.delete({ where: { id: nominee.id } });
      res.json({ ok: true, rejected: true });
      return;
    }
    if (data.approved !== undefined) {
      await prisma.nominee.update({
        where: { id: nominee.id },
        data: { approved: data.approved },
      });
    }
    if (data.photoUrl !== undefined) {
      await propagateNomineePhoto(award.id, nominee, data.photoUrl || null);
    }
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error);
  }
});

// Voting: upsert keeps exactly one vote per voter per category
awardsRouter.post("/:id/categories/:categoryId/vote", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { award } = await requireMember(req.params.id, req.userId);
    const { nomineeId } = z.object({ nomineeId: z.string().min(1) }).parse(req.body);
    if (!effectiveVotingOpen(award.settings)) {
      throw new HttpError(400, "A votação está fechada.");
    }
    const category = await prisma.category.findFirst({
      where: { id: req.params.categoryId, awardId: award.id, approved: true },
    });
    if (!category) throw new HttpError(404, "Categoria não encontrada.");
    const nominee = await prisma.nominee.findFirst({
      where: { id: nomineeId, categoryId: category.id, approved: true },
    });
    if (!nominee) throw new HttpError(400, "Indicado inválido para esta categoria.");
    await prisma.vote.upsert({
      where: { categoryId_voterId: { categoryId: category.id, voterId: req.userId as string } },
      update: { nomineeId: nominee.id },
      create: { categoryId: category.id, voterId: req.userId as string, nomineeId: nominee.id },
    });
    const voteCount = await prisma.vote.count({ where: { categoryId: category.id } });
    res.json({ ok: true, voteCount });
  } catch (error) {
    handleError(res, error);
  }
});

// Results: aggregates only, never individual votes
awardsRouter.get("/:id/results", optionalAuth, async (req: AuthedRequest, res) => {
  try {
    const { award, role } = await requireView(req.params.id, req.userId);
    const settings = award.settings;
    const visible = resultsVisible(
      settings?.hideResultsUntilClose ?? true,
      effectiveVotingOpen(settings),
      role,
      settings?.resultsReleased ?? false,
    );
    const categories = await prisma.category.findMany({
      where: { awardId: award.id, approved: true },
      include: {
        nominees: {
          where: { approved: true },
          include: {
            user: { select: { id: true, name: true, nickname: true, photoUrl: true } },
            _count: { select: { votes: true } },
          },
        },
        _count: { select: { votes: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    const photos = photoByIdentity(categories);
    res.json({
      visible,
      resultsReleased: settings?.resultsReleased ?? false,
      votingOpen: effectiveVotingOpen(settings),
      categories: categories.map((category) => {
        const ranked = visible
          ? computeResults(
              category.nominees.map((n) => ({ nomineeId: n.id, votes: n._count.votes })),
            )
          : [];
        const byId = new Map(ranked.map((r) => [r.nomineeId, r]));
        return {
          id: category.id,
          name: category.name,
          description: category.description,
          imageUrl: category.imageUrl,
          totalVotes: category._count.votes,
          nominees: category.nominees
            .map((n) => {
              const result = byId.get(n.id);
              return {
                id: n.id,
                displayName: n.user ? n.user.nickname || n.user.name : n.customName,
                photoUrl: n.photoUrl ?? n.user?.photoUrl ?? photos.get(n.identityKey) ?? null,
                votes: visible ? (result?.votes ?? 0) : null,
                percent: visible ? (result?.percent ?? 0) : null,
                rank: visible ? (result?.rank ?? null) : null,
                tied: visible ? (result?.tied ?? false) : false,
              };
            })
            .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)),
        };
      }),
    });
  } catch (error) {
    handleError(res, error);
  }
});
