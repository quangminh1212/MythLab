import { describe, expect, it } from 'vitest';
import { noteError } from './report';

describe('noteError', () => {
  it('keeps real errors and ignores browser noise', () => {
    expect(noteError(new Error('boom'))).toBe(true);
    expect(noteError('ResizeObserver loop completed with undelivered notifications.')).toBe(false);
    expect(noteError('Script error.')).toBe(false);
    expect(noteError('')).toBe(false);
  });
});
