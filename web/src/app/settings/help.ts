/**
 * "Trợ giúp & góp ý": reopen the reading guide, a short FAQ, the contact line and the privacy policy link.
 * Shown in the "Ứng dụng" group (every platform); the privacy link is also used by the "Tài khoản" pane.
 */
import { backend } from '../core/backend/index';
import { html, type SafeHtml } from '../core/html';
import { icon } from '../core/icons';
import { S } from '../core/settings';
import { openCoach } from '../reader/coach';
import { openHelp } from '../reader/help';

/** Support address (the same one the privacy policy page names). Change it here only. */
export const CONTACT_EMAIL = 'xlab.rnd@gmail.com';

export const FAQ: [string, string][] = [
  ['Làm sao nghe đọc truyện?', 'Mở một chương, chạm giữa màn hình để hiện thanh điều khiển rồi bấm nút nghe; hoặc chạm hai lần vào một đoạn để nghe từ đoạn đó. Giọng đọc và tốc độ chỉnh trong Cài đặt, mục Giọng đọc.'],
  ['Đổi cỡ chữ, màu nền, kiểu cuộn / lật trang ở đâu?', 'Cài đặt, mục Giao diện, Chữ và Bố cục. Mọi thay đổi áp dụng ngay vào trang đang đọc.'],
  ['Đọc tiếp ở thiết bị khác thế nào?', 'Đăng nhập bằng Google ở mục Tài khoản trên cả hai thiết bị; lịch sử đọc, truyện theo dõi và đánh dấu sẽ được đồng bộ.'],
  ['Truyện không tải được?', 'Kiểm tra mạng và địa chỉ máy chủ trong mục Nguồn dữ liệu. Có thể kéo trang xuống hoặc bấm “Thử lại”; trong trình đọc dùng nút tải lại chương.'],
  ['Muốn xoá dữ liệu của tôi?', 'Mục Tài khoản có nút “Xoá tài khoản”: dữ liệu đồng bộ trên máy chủ bị xoá, dữ liệu trên máy này vẫn được giữ.'],
];

/** The policy page lives next to the app on the server (or on the page's own origin). */
export function privacyUrl(base: string | null | undefined): string {
  const b = (base ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(b) ? `${b}/privacy.html` : 'privacy.html';
}

export const mailtoUrl = (subject = 'Góp ý MythLab'): string => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

/** "Chính sách quyền riêng tư" link (new tab). */
export function privacyLink(label = 'Chính sách quyền riêng tư'): SafeHtml {
  return html`<a class="link" href="${privacyUrl(backend.serverBase)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

export function helpSection(): SafeHtml {
  return html`<section class="ss-sec hp" aria-labelledby="ss-h-help">
    <h3 class="ss-h" id="ss-h-help">Trợ giúp &amp; góp ý</h3>
    <div class="ss-actions">
      <button type="button" class="btn" data-help="coach">${icon('book')}<span>Xem lại hướng dẫn đọc truyện</span></button>
      <button type="button" class="btn" data-help="keys"><span>Phím tắt</span></button>
    </div>
    <div class="hp-faq">
      ${FAQ.map(([q, a]) => html`<details class="hp-q"><summary>${q}</summary><p>${a}</p></details>`)}
    </div>
    <p class="hint">Cần giúp hoặc muốn góp ý? Viết cho chúng tôi: <a class="link" href="${mailtoUrl()}">${CONTACT_EMAIL}</a></p>
    <p class="hint">${privacyLink()}</p>
  </section>`;
}

/** Click handler for the two buttons of `helpSection()`. Returns true when it handled the click. */
export function onHelpClick(t: Element): boolean {
  const b = t.closest<HTMLElement>('[data-help]');
  if (!b) return false;
  if (b.dataset.help === 'coach') openCoach({ paged: S.readMode === 'page' });
  else openHelp();
  return true;
}
