export type Role = "ADMIN" | "PARTICIPANT";

export function isAdmin(role: string | null | undefined): boolean {
  return role === "ADMIN";
}

export function canViewAward(isPublic: boolean, role: string | null | undefined): boolean {
  return isPublic || role === "ADMIN" || role === "PARTICIPANT";
}

export function nomineeIdentityKey(userId: string | null, customName: string | null): string {
  if (userId) return `user:${userId}`;
  return `custom:${(customName ?? "").trim().toLowerCase()}`;
}

export interface NomineeVotes {
  nomineeId: string;
  votes: number;
}

export interface RankedNominee extends NomineeVotes {
  percent: number;
  rank: number;
  tied: boolean;
}

/** Rank nominees by votes desc; equal votes share rank and are flagged tied. */
export function computeResults(entries: NomineeVotes[]): RankedNominee[] {
  const total = entries.reduce((sum, e) => sum + e.votes, 0);
  const sorted = [...entries].sort((a, b) => b.votes - a.votes);
  return sorted.map((entry, index) => {
    const rank = sorted.findIndex((e) => e.votes === entry.votes) + 1;
    const tied = sorted.filter((e) => e.votes === entry.votes).length > 1;
    return {
      ...entry,
      percent: total === 0 ? 0 : Math.round((entry.votes / total) * 1000) / 10,
      rank,
      tied,
    };
  });
}

export function resultsVisible(
  hideResultsUntilClose: boolean,
  votingOpen: boolean,
  role: string | null | undefined,
  resultsReleased = false,
): boolean {
  if (isAdmin(role)) return true;
  // The admin releases results after the ceremony; until then nobody
  // else can peek, not even through the API.
  if (!resultsReleased) return false;
  if (!hideResultsUntilClose) return true;
  return !votingOpen;
}

export interface VotingSettings {
  votingOpen: boolean;
  votingClosesAt: Date | null;
}

/** Voting is open by default; it closes manually or when the deadline passes. */
export function effectiveVotingOpen(
  settings: VotingSettings | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!settings) return true;
  if (!settings.votingOpen) return false;
  if (settings.votingClosesAt && settings.votingClosesAt <= now) return false;
  return true;
}
