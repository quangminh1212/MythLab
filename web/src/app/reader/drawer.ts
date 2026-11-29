/**
 * The reader's drawer: the chapter list (virtualised, with a numeric jump) and the bookmarks of the story.
 * A right-hand panel on wide screens and a bottom sheet on phones (`openDialog` variant "drawer").
 */
import type { Bookmark, ChapterRef, StoryDetail } from '../core/contracts';
import { on } from '../core/events';
import { chapterLabel, fmtNum, matchTokens, normKey, timeAgo, tokens } from '../core/format';
import { html, render, type SafeHtml } from '../core/html';
import { icon } from '../core/icons';
import { library } from '../core/library';
import { progress } from '../core/progress';
import { href, navigate } from '../core/router';
import { store } from '../core/store';
import { openDialog, virtualList, type DialogHandle, type VirtualListHandle } from '../core/ui';

export type DrawerTab = 'toc' | 'marks';

const ROW = 48;

/**
 * Chapter a typed number means: the chapter carrying that number when there is one (numbers can have gaps or
 * repeat), else that position in the list. Returns -1 for something that is not a usable number.
 */
export function chapterOfNumber(chapters: Pick<ChapterRef, 'n'>[], typed: string | number): number {
  const v = typeof typed === 'number' ? typed : Number(String(typed).trim().replace(',', '.'));
  if (!Number.isFinite(v) || v < 0 || !chapters.length) return -1;
  const byNumber = chapters.findIndex((c) => c.n === v);
  if (byNumber >= 0) return byNumber;
  return Math.max(0, Math.min(chapters.length - 1, Math.trunc(v) - 1));
}

/** Chapter whose number (or 1-based position) is exactly the typed pure number; -1 when none or not a number. */
export function exactChapter(chapters: Pick<ChapterRef, 'n'>[], typed: string): number {
  const t = typed.trim();
  if (!/^\d+$/.test(t)) return -1;
  const v = Number(t);
  const byNumber = chapters.findIndex((c) => c.n === v);
  if (byNumber >= 0) return byNumber;
  return v >= 1 && v <= chapters.length ? v - 1 : -1;
}

/**
 * Chapter indices shown for a filter query (chapter name or number) in the chosen order: oldest-first is the
 * natural order, newest-first its reverse.
 */
export function drawerOrder(chapters: ChapterRef[], query: string, desc: boolean): number[] {
  const toks = tokens(query);
  let order = chapters.map((_, i) => i);
  if (toks.length) {
    order = order.filter((i) => {
      const c = chapters[i] as ChapterRef;
      return matchTokens(normKey(`${chapterLabel(c)} ${c.n} ${i + 1}`), toks);
    });
  }
  return desc ? order.reverse() : order;
}

const ORDER_KEY = 'mythlab.drawerOrder';

/** Bookmarks in reading order. */
export const sortMarks = (list: Bookmark[]): Bookmark[] => [...list].sort((a, b) => a.idx - b.idx || a.para - b.para);

function marksMarkup(st: StoryDetail, list: Bookmark[]): SafeHtml {
  if (!list.length) {
    return html`<div class="rd-dr-empty">
      <p><strong>Chưa có đánh dấu nào trong truyện này.</strong></p>
      <p>Nhấn nút đánh dấu trên thanh đọc (phím B) để lưu đoạn đang đọc.</p>
    </div>`;
  }
  return html`<ul class="rd-dr-marks">
    ${sortMarks(list).map(
      (b) =>
        html`<li class="rd-dr-mark">
          <a class="rd-dr-mark-link" href="${href.read(st.source, st.key, b.idx, { p: b.para })}" data-close>
            <span class="rd-dr-mark-ch">${b.title || `Chương ${b.n}`}</span>
            <span class="rd-dr-mark-text">${b.excerpt || 'Đoạn ' + (b.para + 1)}</span>
            <span class="rd-dr-mark-when">${timeAgo(b.ts)}</span>
          </a>
          <button type="button" class="icon-btn" data-unmark="${b.id}" aria-label="Xoá đánh dấu này" title="Xoá đánh dấu">${icon('trash')}</button>
        </li>`,
    )}
  </ul>`;
}

let open: DialogHandle | null = null;

export function closeChapterDrawer(): void {
  open?.close();
}

export function openChapterDrawer(o: { st: StoryDetail; idx: number; tab?: DrawerTab }): void {
  if (open && !open.closed) open.close();
  const { st, idx } = o;
  const total = st.chapters.length;
  const reached = Math.max(idx, progress.get(st.source, st.key)?.maxIdx ?? -1);
  let desc = store.get<string>(ORDER_KEY, 'asc') === 'desc';
  let order = drawerOrder(st.chapters, '', desc);
  let list: VirtualListHandle | null = null;

  const d = openDialog({
    title: st.name,
    variant: 'drawer',
    className: 'rd-drawer',
    initialFocus: '[role="tab"][aria-selected="true"]',
    body: html`<div class="rd-dr">
      <div class="rd-dr-tabs" role="tablist" aria-label="Mục lục và đánh dấu">
        <button type="button" role="tab" id="rd-tab-toc" aria-controls="rd-pane-toc" data-tab="toc" aria-selected="true">Chương (${fmtNum(total)})</button>
        <button type="button" role="tab" id="rd-tab-marks" aria-controls="rd-pane-marks" data-tab="marks" aria-selected="false" tabindex="-1">
          Đánh dấu <span data-mark-count></span>
        </button>
      </div>
      <div class="rd-dr-pane" id="rd-pane-toc" role="tabpanel" aria-labelledby="rd-tab-toc" data-pane="toc">
        <form class="rd-dr-jump" novalidate>
          <label class="sr-only" for="rd-jump">Tìm chương theo tên hoặc số</label>
          <input id="rd-jump" class="input" type="text" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="Tìm chương theo tên hoặc số" />
          <button type="button" class="btn rd-dr-order" data-order aria-pressed="false" title="Đổi thứ tự chương"></button>
        </form>
        <p class="rd-dr-nomatch muted" data-nomatch hidden>Không có chương nào khớp.</p>
        <div class="rd-dr-scroll" data-scroll tabindex="-1"><div class="rd-dr-list" data-list></div></div>
      </div>
      <div class="rd-dr-pane" id="rd-pane-marks" role="tabpanel" aria-labelledby="rd-tab-marks" data-pane="marks" hidden>
        <div class="rd-dr-scroll" data-marks></div>
      </div>
    </div>`,
    onClose: () => {
      list?.destroy();
      list = null;
      offMarks();
      if (open === d) open = null;
    },
  });
  open = d;
  const body = d.body;
  const scroller = body.querySelector<HTMLElement>('[data-scroll]') as HTMLElement;
  const container = body.querySelector<HTMLElement>('[data-list]') as HTMLElement;
  const marksBox = body.querySelector<HTMLElement>('[data-marks]') as HTMLElement;
  const input = body.querySelector<HTMLInputElement>('#rd-jump') as HTMLInputElement;
  const tabs = Array.from(body.querySelectorAll<HTMLElement>('[role="tab"]'));

  const row = (pos: number): SafeHtml => {
    const i = order[pos] as number;
    const ref = st.chapters[i] as ChapterRef;
    const cls = ['rd-dr-row', i === idx ? 'is-current' : '', i !== idx && i <= reached ? 'is-read' : ''].filter(Boolean).join(' ');
    return html`<a class="${cls}" href="${href.read(st.source, st.key, i)}" data-close ${i === idx ? html`aria-current="page"` : ''}>
      <span class="rd-dr-num">${i + 1}</span>
      <span class="rd-dr-name">${chapterLabel(ref)}</span>
      ${i === idx ? html`<span class="rd-dr-tag">Đang đọc</span>` : ''}
    </a>`;
  };
  list = virtualList({ container, count: order.length, itemHeight: ROW, render: row, scroller, overscan: 8 });
  const orderBtn = body.querySelector<HTMLButtonElement>('[data-order]') as HTMLButtonElement;
  const noMatch = body.querySelector<HTMLElement>('[data-nomatch]') as HTMLElement;
  function paintOrder(): void {
    orderBtn.setAttribute('aria-pressed', String(desc));
    render(orderBtn, html`${icon('sort')}<span>${desc ? 'Mới nhất trước' : 'Cũ nhất trước'}</span>`);
  }
  paintOrder();
  const scrollToCurrent = (): void => {
    const pos = order.indexOf(idx);
    if (pos >= 0) list?.scrollTo(pos, 'center');
  };
  function relist(): void {
    order = drawerOrder(st.chapters, input.value, desc);
    noMatch.hidden = order.length > 0;
    list?.refresh({ count: order.length });
    if (input.value.trim() === '') scrollToCurrent();
    else list?.scrollTo(0, 'start');
  }
  scrollToCurrent();

  function drawMarks(): void {
    const marks = library.bookmarks(st.source, st.key);
    render(marksBox, marksMarkup(st, marks));
    const count = body.querySelector('[data-mark-count]');
    if (count) count.textContent = marks.length ? `(${marks.length})` : '';
  }
  const offMarks = on('bookmarks', drawMarks);
  drawMarks();

  function select(tab: DrawerTab, focus = false): void {
    for (const t of tabs) {
      const onTab = t.dataset.tab === tab;
      t.setAttribute('aria-selected', String(onTab));
      t.tabIndex = onTab ? 0 : -1;
      if (onTab && focus) t.focus();
    }
    for (const p of body.querySelectorAll<HTMLElement>('[data-pane]')) p.hidden = p.dataset.pane !== tab;
    if (tab === 'toc') list?.refresh();
  }

  body.addEventListener('click', (e) => {
    const t = e.target as Element;
    const tab = t.closest<HTMLElement>('[role="tab"]');
    if (tab) {
      select(tab.dataset.tab as DrawerTab);
      return;
    }
    if (t.closest('[data-order]')) {
      desc = !desc;
      store.set(ORDER_KEY, desc ? 'desc' : 'asc');
      paintOrder();
      relist();
      return;
    }
    const un = t.closest<HTMLElement>('[data-unmark]');
    if (un) library.removeBookmark(un.dataset.unmark as string);
  });
  body.querySelector('[role="tablist"]')?.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key;
    if (k !== 'ArrowLeft' && k !== 'ArrowRight') return;
    e.preventDefault();
    const cur = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const next = tabs[(cur + (k === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length] as HTMLElement;
    select(next.dataset.tab as DrawerTab, true);
  });
  input.addEventListener('input', relist);
  body.querySelector('form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const i = exactChapter(st.chapters, input.value);
    if (i < 0) return;
    d.close();
    navigate(href.read(st.source, st.key, i));
  });

  if (o.tab === 'marks') select('marks', true);
}
