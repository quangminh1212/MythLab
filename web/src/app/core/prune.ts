/**
 * Drops follows and reading history of stories that no longer exist in their source (e.g. a test story that was
 * deleted from the repository). Runs only against a catalog that loaded normally: an error, a stale cache or an
 * empty list never removes anything. Removal goes through library/progress so sync tombstones apply.
 */
import { data } from './data';
import { library } from './library';
import type { StorySummary } from './backend/types';

/** Keys of `entries` (of one source) that are absent from the loaded catalog. */
export function missingKeys(entries: { source: string; key: string }[], source: string, catalog: Pick<StorySummary, 'key'>[]): string[] {
  if (!catalog.length) return [];
  const have = new Set(catalog.map((s) => s.key));
  return entries.filter((e) => e.source === source && !have.has(e.key)).map((e) => e.key);
}

/** Returns how many entries were removed. */
export async function pruneDead(): Promise<number> {
  let n = 0;
  try {
    const src = await data.sources();
    for (const s of src.sources) {
      if (!s.available || s.error || s.stale) continue;
      const fol = library.follows();
      const his = library.history();
      if (!fol.some((f) => f.source === s.id) && !his.some((h) => h.source === s.id)) continue;
      let list: StorySummary[];
      try {
        list = await data.stories(s.id);
      } catch {
        continue;
      }
      for (const key of missingKeys(fol, s.id, list)) {
        const f = fol.find((x) => x.source === s.id && x.key === key);
        if (f && library.setFollow({ source: f.source, key: f.key, name: f.name, author: f.author ?? null, poster: f.poster ?? null, cover: f.cover ?? null, cover_sha: f.cover_sha ?? null }, false)) n++;
      }
      for (const key of missingKeys(his, s.id, list)) {
        library.removeHistory(s.id, key);
        n++;
      }
    }
  } catch {
    /* offline or backend not set: nothing to prune */
  }
  return n;
}
