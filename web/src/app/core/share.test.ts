import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareChannel, shareLink } from './share';

afterEach(() => {
  vi.restoreAllMocks();
  delete (navigator as unknown as { share?: unknown }).share;
  delete (globalThis as { Capacitor?: unknown }).Capacitor;
});

describe('shareLink', () => {
  it('uses navigator.share when present', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    (navigator as unknown as { share: unknown }).share = share;
    expect(shareChannel()).toBe('web');
    expect(await shareLink({ title: 'T', url: 'u' })).toBe(true);
    expect(share).toHaveBeenCalledWith({ title: 'T', text: undefined, url: 'u' });
  });
  it('returns false when the user cancels', async () => {
    (navigator as unknown as { share: unknown }).share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    expect(await shareLink({ url: 'u' })).toBe(false);
  });
  it('uses the Capacitor Share plugin', async () => {
    const share = vi.fn().mockResolvedValue({});
    (globalThis as { Capacitor?: unknown }).Capacitor = { Plugins: { Share: { share } } };
    expect(shareChannel()).toBe('native');
    expect(await shareLink({ url: 'u' })).toBe(true);
    expect(share).toHaveBeenCalled();
  });
  it('falls back to copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(shareChannel()).toBe('copy');
    expect(await shareLink({ url: 'u' })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('u');
  });
});
