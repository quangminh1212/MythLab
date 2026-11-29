/** Pure helpers for the card extras: follow progress / "Mới" flag, "Mới cập nhật" ordering, related-story shelves. */
import type { Progress, StorySummary } from '../core/contracts';

export interface FollowInfo {
  /** Chapter number the reader is at. */
  n: number;
  total: number;
  pct: number;
  /** The catalog has more chapters than were known at the last read. */
  fresh: boolean;
}

/** `count` is the catalog's current chapter count (0 when unknown). Null when the story was never opened. */
export function followInfo(p: Pick<Progress, 'idx' | 'n' | 'total'> | undefined | null, count: number): FollowInfo | null {
  if (!p) return null;
  const known = p.total && p.total > 0 ? p.total : 0;
  const total = Math.max(count || 0, known);
  const pct = total > 0 ? Math.min(100, Math.max(0, Math.round(((p.idx + 1) / total) * 100))) : 0;
  const fresh = known > 0 && count > known && count > p.idx + 1;
  return { n: p.n || p.idx + 1, total, pct, fresh };
}

const time = (s: Pick<StorySummary, 'updated'>): number => {
  const t = s.updated ? Date.parse(s.updated) : NaN;
  return Number.isFinite(t) ? t : 0;
};

/** Stories with an update date, newest first. */
export function newestFirst(list: StorySummary[], limit = 12): StorySummary[] {
  return list
    .filter((s) => time(s) > 0)
    .sort((a, b) => time(b) - time(a))
    .slice(0, limit);
}

const norm = (s: string): string => s.trim().toLowerCase();

/** Other stories by the same author (case-insensitive). */
export function sameAuthor(list: StorySummary[], cur: { key: string; author?: string | null }, limit = 12): StorySummary[] {
  const a = cur.author ? norm(cur.author) : '';
  if (!a) return [];
  return list.filter((s) => s.key !== cur.key && s.author && norm(s.author) === a).slice(0, limit);
}

/** Other stories sharing a genre with the current one, excluding `exclude` keys. */
export function sameGenre(list: StorySummary[], cur: { key: string; genres?: string[] }, exclude: Set<string> = new Set(), limit = 12): StorySummary[] {
  const mine = new Set((cur.genres || []).map(norm).filter(Boolean));
  if (!mine.size) return [];
  return list.filter((s) => s.key !== cur.key && !exclude.has(s.key) && (s.genres || []).some((g) => mine.has(norm(g)))).slice(0, limit);
}
