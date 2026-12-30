import { getStoredLocale, translate } from "../i18n";

export interface User {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  email: string;
}

export interface AwardSummary {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  year: number;
  isPublic: boolean;
  inviteCode: string | null;
  memberCount: number;
  categoryCount: number;
  votingOpen: boolean;
  myRole: string | null;
  pendingCategories: number;
  pendingNominees: number;
}

export interface Member {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  role: string;
  memberId: string;
  canCreateCategories: boolean;
}

export interface Nominee {
  id: string;
  userId: string | null;
  customName: string | null;
  displayName: string | null;
  photoUrl: string | null;
  nominatedBy: { id: string; name: string };
  approved: boolean;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  nomineeLimit: number;
  status: string;
  approved: boolean;
  createdById: string;
  createdByName: string | null;
  nominees: Nominee[];
  votedMemberIds: string[];
  voteCount: number;
  iVoted: boolean;
  myVoteNomineeId: string | null;
}

export interface AwardDetail {
  award: {
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    year: number;
    isPublic: boolean;
    inviteCode: string | null;
    creatorId: string;
    myRole: string | null;
    settings: {
      hideResultsUntilClose: boolean;
      allowCustomNominees: boolean;
      votingOpen: boolean;
      votingClosesAt: string | null;
      resultsReleased: boolean;
      allCanCreateCategories: boolean;
    } | null;
  };
  members: Member[];
  categories: Category[];
}

export interface ResultNominee {
  id: string;
  displayName: string | null;
  photoUrl: string | null;
  votes: number | null;
  percent: number | null;
  rank: number | null;
  tied: boolean;
}

export interface Results {
  visible: boolean;
  resultsReleased: boolean;
  votingOpen: boolean;
  categories: {
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    totalVotes: number;
    nominees: ResultNominee[];
  }[];
}

export class ApiError extends Error {}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: "include",
    headers: { "content-type": "application/json", ...(options.headers ?? {}) },
    ...options,
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new ApiError(data.error ?? translate(getStoredLocale(), "common.genericRetry"));
  }
  return data;
}

export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "PATCH", body: JSON.stringify(body) });
export const del = <T>(path: string) => api<T>(path, { method: "DELETE" });
