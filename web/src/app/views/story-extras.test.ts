import { describe, expect, it } from 'vitest';
import type { StorySummary } from '../core/contracts';
import { followInfo, newestFirst, sameAuthor, sameGenre } from './story-extras';

const S = (key: string, o: Partial<StorySummary> = {}): StorySummary => ({ key, name: key, author: null, synopsis: '', poster: null, genres: [], tags: [], status: null, declared_chapters: null, link: null, cover: null, ...o });

describe('followInfo', () => {
  it('is null without progress', () => expect(followInfo(null, 10)).toBeNull());
  it('computes percent and flags new chapters', () => {
    expect(followInfo({ idx: 4, n: 5, total: 10 }, 20)).toEqual({ n: 5, total: 20, pct: 25, fresh: true });
  });
  it('is not fresh when the total is unchanged', () => {
    expect(followInfo({ idx: 4, n: 5, total: 10 }, 10)?.fresh).toBe(false);
  });
  it('falls back to the saved total when the catalog is unknown', () => {
    expect(followInfo({ idx: 9, n: 10, total: 10 }, 0)).toEqual({ n: 10, total: 10, pct: 100, fresh: false });
  });
});

describe('shelves', () => {
  it('orders by updated, newest first, dropping undated', () => {
    const r = newestFirst([S('a', { updated: '2024-01-01' }), S('b'), S('c', { updated: '2025-01-01' })]);
    expect(r.map((s) => s.key)).toEqual(['c', 'a']);
  });
  it('finds same author, excluding self', () => {
    const l = [S('a', { author: 'X Y' }), S('b', { author: 'x y' }), S('c', { author: 'Z' })];
    expect(sameAuthor(l, { key: 'a', author: 'X Y' }).map((s) => s.key)).toEqual(['b']);
    expect(sameAuthor(l, { key: 'a', author: null })).toEqual([]);
  });
  it('finds same genre, excluding listed keys', () => {
    const l = [S('a', { genres: ['Tiên hiệp'] }), S('b', { genres: ['tiên hiệp'] }), S('c', { genres: ['tiên hiệp'] }), S('d', { genres: ['Khác'] })];
    expect(sameGenre(l, { key: 'a', genres: ['Tiên hiệp'] }, new Set(['c'])).map((s) => s.key)).toEqual(['b']);
  });
});
