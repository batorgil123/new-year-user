import { ApiError, apiGet, apiPost } from "@/lib/api";
import type { PortalSession } from "@/lib/portal-data";
import type { NewOrnament, Ornament, Person, Tree } from "./types";

// Backend: new-year-backend/src/deco-tree

export function fetchPeople(session: PortalSession): Promise<Person[]> {
  return apiGet<Person[]>("/deco-tree/people", session.token);
}

export function fetchTree(session: PortalSession, ownerId: string): Promise<Tree> {
  return apiGet<Tree>(`/deco-tree/trees/${encodeURIComponent(ownerId)}`, session.token);
}

export function hangOrnament(
  session: PortalSession,
  ownerId: string,
  input: NewOrnament,
): Promise<Ornament> {
  return apiPost<Ornament>(
    `/deco-tree/trees/${encodeURIComponent(ownerId)}/ornaments`,
    input,
    session.token,
  );
}

export function errorMessage(reason: unknown): string {
  if (!(reason instanceof ApiError)) return "Холбогдож чадсангүй. Дахин оролдоно уу.";
  if (reason.status === 401) return "Нэвтрэх хугацаа дууссан. Нүүр хуудсаар дахин нэвтэрнэ үү.";
  if (reason.status === 404) return "Ийм мод олдсонгүй.";
  if (reason.status === 409) return "Та энэ модонд аль хэдийн чимэглэл өлгөсөн байна.";
  return reason.message;
}
