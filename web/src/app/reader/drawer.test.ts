import { describe, expect, it } from 'vitest';
import type { ChapterRef } from '../core/contracts';
import { drawerOrder, exactChapter } from './drawer';

const chapters = [1, 2, 3, 10, 11].map((n) => ({ n, title: n === 10 ? 'Gặp rồng' : '' }) as unknown as ChapterRef);

describe('drawerOrder', () => {
  it('keeps natural order and reverses for newest-first', () => {
    expect(drawerOrder(chapters, '', false)).toEqual([0, 1, 2, 3, 4]);
    expect(drawerOrder(chapters, '', true)).toEqual([4, 3, 2, 1, 0]);
  });
  it('filters by name or number', () => {
    expect(drawerOrder(chapters, 'rong', false)).toEqual([3]);
    expect(drawerOrder(chapters, 'zzz', false)).toEqual([]);
    expect(drawerOrder(chapters, '11', true)).toContain(4);
  });
});

describe('exactChapter', () => {
  it('finds by number, else by position, else -1', () => {
    expect(exactChapter(chapters, '10')).toBe(3);
    expect(exactChapter(chapters, '5')).toBe(4);
    expect(exactChapter(chapters, '99')).toBe(-1);
    expect(exactChapter(chapters, 'abc')).toBe(-1);
  });
});
