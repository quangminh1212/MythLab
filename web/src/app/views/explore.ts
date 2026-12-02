/**
 * Khám phá: `#/explore?genre=…&status=done|ongoing&q=…&n=…`. Find stories and filter them by genre (thể loại) and
 * completion state. The genre chips come from the library itself (most common genres first).
 */
import type { Route, ViewContext } from '../core/contracts';
import { hydrateCovers } from '../core/covers';
import { data, isAbort, type SearchResult } from '../core/data';
import { debounce } from '../core/events';
import { fmtNum, normKey } from '../core/format';
import { html, render } from '../core/html';
import { setQuery } from '../core/router';
import { announce, showError, skeleton, stateView } from '../core/ui';
import { setCrumbs } from '../shell';
import { pageHead, storyCard } from './cards';

const PAGE = 24;
const TOP_GENRES = 24;
const STATUSES: [string, string][] = [
  ['', 'Tất cả'],
  ['done', 'Hoàn thành'],
  ['ongoing', 'Chưa hoàn thành'],
];

let ctx: ViewContext | null = null;
let root: HTMLElement | null = null;
let seq = 0;
let facets: { name: string; count: number }[] = [];
let allGenres = false;

function frame(el: HTMLElement): void {
  render(
    el,
    html`<div class="page explore">
      ${pageHead('Khám phá', 'Tìm truyện và lọc theo thể loại')}
      <div class="explore-bar">
        <label class="sr-only" for="ex-q">Tìm trong kết quả</label>
        <input id="ex-q" class="input" type="search" placeholder="Tìm tên truyện, tác giả…" autocomplete="off" spellcheck="false" />
        <div class="seg" role="group" aria-label="Tình trạng" id="ex-status"></div>
      </div>
      <div id="ex-genres" class="chips explore-genres" role="group" aria-label="Thể loại"></div>
      <div id="ex-body">${skeleton.view(skeleton.cards(12))}</div>
    </div>`,
  );
  const input = el.querySelector<HTMLInputElement>('#ex-q') as HTMLInputElement;
  input.addEventListener(
    'input',
    debounce(() => setQuery({ q: input.value.trim() || null, n: null }), 250),
  );
}

function paintFilters(el: HTMLElement, r: Route): void {
  const genre = r.query.genre || '';
  const status = r.query.status || '';
  const input = el.querySelector<HTMLInputElement>('#ex-q');
  if (input && document.activeElement !== input) input.value = r.query.q || '';
  const seg = el.querySelector<HTMLElement>('#ex-status');
  if (seg) {
    render(seg, html`${STATUSES.map(([v, label]) => html`<button type="button" class="seg-btn" data-status="${v}" aria-pressed="${status === v ? 'true' : 'false'}">${label}</button>`)}`);
    seg.querySelectorAll<HTMLElement>('[data-status]').forEach((b) => b.addEventListener('click', () => setQuery({ status: b.dataset.status || null, n: null })));
  }
  const box = el.querySelector<HTMLElement>('#ex-genres');
  if (!box) return;
  const gk = normKey(genre);
  let list = allGenres ? facets : facets.slice(0, TOP_GENRES);
  if (genre && !list.some((f) => normKey(f.name) === gk)) list = [{ name: genre, count: 0 }, ...list];
  render(
    box,
    html`<button type="button" class="chip" data-genre="" aria-pressed="${!genre ? 'true' : 'false'}">Tất cả thể loại</button>
      ${list.map((f) => html`<button type="button" class="chip" data-genre="${f.name}" aria-pressed="${genre && normKey(f.name) === gk ? 'true' : 'false'}">${f.name}${f.count ? html` <span class="chip-n">${fmtNum(f.count)}</span>` : ''}</button>`)}
      ${facets.length > TOP_GENRES ? html`<button type="button" class="chip chip-more" data-all-genres>${allGenres ? 'Thu gọn' : `Xem thêm ${fmtNum(facets.length - TOP_GENRES)} thể loại`}</button>` : ''}`,
  );
  box.querySelectorAll<HTMLElement>('[data-genre]').forEach((b) =>
    b.addEventListener('click', () => {
      const g = b.dataset.genre || '';
      setQuery({ genre: g && normKey(g) !== gk ? g : null, n: null });
    }),
  );
  box.querySelector('[data-all-genres]')?.addEventListener('click', () => {
    allGenres = !allGenres;
    paintFilters(el, r);
  });
}

async function run(r: Route): Promise<void> {
  const el = root;
  const c = ctx;
  if (!el || !c) return;
  const my = ++seq;
  const genre = r.query.genre || '';
  const status = r.query.status || '';
  const q = (r.query.q || '').trim();
  const pages = Math.min(20, Math.max(1, parseInt(r.query.n || '1', 10) || 1));
  c.setTitle(genre ? `Khám phá · ${genre}` : 'Khám phá');
  setCrumbs([{ label: 'Khám phá' }]);
  if (!el.querySelector('#ex-body')) frame(el);
  paintFilters(el, r);
  const body = el.querySelector<HTMLElement>('#ex-body') as HTMLElement;
  const sub = el.querySelector<HTMLElement>('.page-sub');
  try {
    const res: SearchResult = await data.explore({ genre, status, q, limit: pages * PAGE, signal: c.signal });
    if (my !== seq || c.signal.aborted) return;
    if (res.facets?.length && res.facets.length !== facets.length) {
      facets = res.facets;
      paintFilters(el, r);
    }
    if (sub) sub.textContent = `${fmtNum(res.total)} truyện${genre ? ` thể loại ${genre}` : ''}`;
    announce(`${fmtNum(res.total)} truyện`);
    if (!res.items.length) {
      render(body, stateView({ icon: 'search', title: 'Không có truyện phù hợp', message: 'Thử bỏ bớt bộ lọc hoặc chọn thể loại khác.' }));
      return;
    }
    const more = res.total - res.items.length;
    render(
      body,
      html`<div class="grid">${res.items.map((s) => storyCard(s, s.source || '', { showRepo: true }))}</div>
        ${more > 0 ? html`<div class="more-row"><button type="button" class="btn" data-more>Xem thêm ${fmtNum(Math.min(PAGE, more))} truyện</button><span class="muted">Đang hiện ${fmtNum(res.items.length)} / ${fmtNum(res.total)}</span></div>` : ''}`,
    );
    hydrateCovers(body);
    body.querySelector('[data-more]')?.addEventListener('click', () => setQuery({ n: pages + 1 }));
  } catch (e) {
    if (isAbort(e) || my !== seq || c.signal.aborted) return;
    showError(body, e, () => {
      data.invalidate('search:');
      render(body, skeleton.view(skeleton.cards(12)));
      void run(r);
    });
  }
}

export function mount(el: HTMLElement, r: Route, c: ViewContext): Promise<void> {
  ctx = c;
  root = el;
  return run(r);
}

export function update(r: Route): void {
  void run(r);
}

export function unmount(): void {
  seq++;
  ctx = null;
  root = null;
}
