/**
 * One-time tooltip hints ("Đã hiểu") shown next to a control the first time a view is opened. Same idea as the reader
 * coach marks: a seen flag in the store, set when the hint is dismissed or the view is left after it was shown.
 */
import { store } from './store';

export const HINT_PREFIX = 'mythlab.hint.';

export const hintSeen = (id: string): boolean => store.get<boolean>(HINT_PREFIX + id, false) === true;
export const markHintSeen = (id: string): void => void store.set(HINT_PREFIX + id, true);

/**
 * Inserts the hint right after `host` unless it was seen before. Returns the element (or null). The hint is built with
 * DOM calls only, `text` is never parsed as HTML.
 */
export function showHint(host: Element, id: string, text: string, signal?: AbortSignal): HTMLElement | null {
  if (hintSeen(id)) return null;
  host.parentElement?.querySelector(`[data-hint="${id}"]`)?.remove();
  const tip = document.createElement('div');
  tip.className = 'hint-tip';
  tip.dataset.hint = id;
  tip.setAttribute('role', 'note');
  const p = document.createElement('p');
  p.textContent = text;
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'btn btn-sm';
  ok.textContent = 'Đã hiểu';
  ok.addEventListener('click', () => {
    markHintSeen(id);
    tip.remove();
  });
  tip.append(p, ok);
  host.insertAdjacentElement('afterend', tip);
  signal?.addEventListener('abort', () => markHintSeen(id), { once: true });
  return tip;
}
