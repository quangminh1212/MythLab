/**
 * Error reporting: remembers the last uncaught errors, offers "Báo lỗi" when one happens, and sends a report
 * (what the user wrote plus a few technical facts) to the server's `POST /api/report`.
 */
import { backend } from './backend';
import { errMsg } from './format';
import { html } from './html';
import { currentRoute } from './router';
import { openDialog, toast } from './ui';

const MAX_KEPT = 10;
const TOAST_GAP_MS = 60_000;
const recent: string[] = [];
let lastToast = 0;
let capturing = false;

const IGNORED = /ResizeObserver loop|^Script error\.?$|AbortError|The user aborted a request|Load failed$/i;

/** Remembers an error for the next report. Returns false for known harmless noise. */
export function noteError(e: unknown): boolean {
  const text = (e instanceof Error ? `${e.name}: ${e.message}${e.stack ? '\n' + e.stack.split('\n').slice(1, 4).join('\n') : ''}` : errMsg(e)).slice(0, 600);
  if (!text || IGNORED.test(text)) return false;
  if (recent[recent.length - 1] !== text) recent.push(text);
  if (recent.length > MAX_KEPT) recent.shift();
  return true;
}

function offer(): void {
  const now = Date.now();
  if (now - lastToast < TOAST_GAP_MS) return;
  lastToast = now;
  toast({ message: 'Ứng dụng vừa gặp lỗi.', kind: 'error', action: { label: 'Báo lỗi', run: () => openReport() } });
}

/** Starts listening for uncaught errors (once). */
export function initErrorCapture(): void {
  if (capturing) return;
  capturing = true;
  window.addEventListener('error', (ev) => {
    if (ev.target && ev.target !== window) return; // failed <img>/<script> loads are not app errors
    if (noteError(ev.error ?? ev.message)) offer();
  });
  window.addEventListener('unhandledrejection', (ev) => {
    if (noteError(ev.reason)) offer();
  });
}

const KINDS: [string, string][] = [
  ['story', 'Truyện / chương bị lỗi hoặc thiếu'],
  ['listen', 'Nghe truyện (đọc thành tiếng)'],
  ['ui', 'Giao diện / hiển thị'],
  ['other', 'Khác'],
];

async function playerInfo(): Promise<string> {
  try {
    if (!document.getElementById('player-dock')?.childElementCount) return '';
    const { player } = await import('../player/index');
    const s = player.getState();
    return `player: ${s.status} chương ${s.idx} (${s.engine || '?'})`;
  } catch {
    return '';
  }
}

/** Opens the report form. `detail` (e.g. the technical text of an error screen) is attached to the report. */
export function openReport(detail = ''): void {
  const d = openDialog({
    title: 'Báo lỗi',
    variant: 'sheet',
    initialFocus: '#rp-msg',
    body: html`<form id="rp-form" class="report-form" novalidate>
      <p class="dialog-text">Mô tả lỗi bạn gặp để mình sửa. Thông tin kỹ thuật (trang đang mở, loại thiết bị) sẽ được đính kèm.</p>
      <label class="field"><span class="label">Loại lỗi</span>
        <select id="rp-kind" class="input">${KINDS.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>
      </label>
      <label class="field"><span class="label">Mô tả lỗi</span>
        <textarea id="rp-msg" class="input" rows="5" maxlength="2000" placeholder="Ví dụ: đang nghe chương 12 thì dừng, không đọc tiếp…"></textarea>
      </label>
      <label class="field"><span class="label">Liên hệ (không bắt buộc)</span>
        <input id="rp-contact" class="input" type="text" maxlength="200" placeholder="Email hoặc Zalo, nếu bạn muốn được báo lại" autocomplete="off" />
      </label>
      <p class="hint" id="rp-status" role="status"></p>
    </form>`,
    footer: html`<button type="button" class="btn" data-act="cancel">Huỷ</button>
      <button type="button" class="btn btn-primary" data-act="send">Gửi báo lỗi</button>`,
  });
  const $ = <T extends HTMLElement>(sel: string): T => d.el.querySelector(sel) as T;
  const status = $('#rp-status');
  const send = $<HTMLButtonElement>('[data-act="send"]');
  $('[data-act="cancel"]').addEventListener('click', () => d.close());
  const submit = async (): Promise<void> => {
    const message = $<HTMLTextAreaElement>('#rp-msg').value.trim();
    if (!message && !recent.length && !detail) {
      status.textContent = 'Hãy mô tả lỗi bạn gặp.';
      $('#rp-msg').focus();
      return;
    }
    send.disabled = true;
    status.textContent = 'Đang gửi…';
    const route = currentRoute();
    const info = [await playerInfo(), `online: ${navigator.onLine}`, `màn hình: ${innerWidth}x${innerHeight}`].filter(Boolean).join(' · ');
    try {
      await backend.send('POST', '/report', {
        message,
        contact: $<HTMLInputElement>('#rp-contact').value.trim(),
        kind: $<HTMLSelectElement>('#rp-kind').value,
        url: location.origin + route.path,
        agent: navigator.userAgent,
        errors: detail ? [detail, ...recent] : recent,
        info,
      });
      d.close();
      toast({ message: 'Đã gửi báo lỗi, cảm ơn bạn!', kind: 'ok' });
    } catch (e) {
      send.disabled = false;
      status.textContent = `Chưa gửi được: ${errMsg(e)}. Thử lại sau nhé.`;
    }
  };
  send.addEventListener('click', () => void submit());
}
