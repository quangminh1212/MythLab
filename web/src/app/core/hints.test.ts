// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { hintSeen, HINT_PREFIX, showHint } from './hints';
import { store } from './store';

describe('one-time hints', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="w"><header id="h"></header></div>';
    store.del(HINT_PREFIX + 't');
  });

  it('shows once after the host, and "Đã hiểu" marks it seen', () => {
    const h = document.getElementById('h') as HTMLElement;
    const tip = showHint(h, 't', 'Lọc & sắp xếp ở đây');
    expect(tip && h.nextElementSibling === tip).toBe(true);
    expect(tip?.textContent).toContain('Lọc & sắp xếp ở đây');
    expect(hintSeen('t')).toBe(false);
    tip?.querySelector('button')?.click();
    expect(hintSeen('t')).toBe(true);
    expect(document.querySelector('.hint-tip')).toBeNull();
    expect(showHint(h, 't', 'x')).toBeNull();
  });

  it('does not stack duplicates and marks seen when the view is left', () => {
    const h = document.getElementById('h') as HTMLElement;
    const ac = new AbortController();
    showHint(h, 't', 'a', ac.signal);
    showHint(h, 't', 'b', ac.signal);
    expect(document.querySelectorAll('.hint-tip').length).toBe(1);
    ac.abort();
    expect(hintSeen('t')).toBe(true);
  });

  it('never parses the text as HTML', () => {
    const h = document.getElementById('h') as HTMLElement;
    showHint(h, 't', '<img src=x>');
    expect(document.querySelector('.hint-tip img')).toBeNull();
  });
});
