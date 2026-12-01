/**
 * Repository (genre folder) names: Vietnamese display labels with diacritics, status and smart ordering.
 * Folder names are unaccented PascalCase ("Done_TuTienXuyenKhong"); the label is rebuilt word by word from a
 * phrase dictionary ("Tu Tiên Xuyên Không"). Unknown words pass through untouched.
 */

const PHRASES: Record<string, string> = {
  'am thuc': 'Ẩm Thực', 'bach hop': 'Bách Hợp', 'bao thu': 'Báo Thù', 'co giap': 'Cơ Giáp', 'co tich': 'Cổ Tích',
  'cung dau': 'Cung Đấu', 'dam my': 'Đam Mỹ', 'dien van': 'Điền Văn', 'di gioi': 'Dị Giới', 'di nang': 'Dị Năng',
  'doi thuong': 'Đời Thường', 'dong nhan': 'Đồng Nhân', 'do thi': 'Đô Thị', 'dau la': 'Đấu La', 'dau pha': 'Đấu Phá',
  'giai tri': 'Giải Trí', 'hau cung': 'Hậu Cung', 'he thong': 'Hệ Thống', 'hoc duong': 'Học Đường',
  'huyen huyen': 'Huyền Huyễn', 'huyen bi': 'Huyền Bí', 'khoa huyen': 'Khoa Huyễn', 'kinh di': 'Kinh Dị',
  'kinh doanh': 'Kinh Doanh', 'ky ao': 'Kỳ Ảo', 'lich su': 'Lịch Sử', 'linh di': 'Linh Dị', 'ngon tinh': 'Ngôn Tình',
  'ngu thu': 'Ngự Thú', 'nien dai': 'Niên Đại', 'nuoi con': 'Nuôi Con', 'nu cuong': 'Nữ Cường',
  'phan phai': 'Phản Phái', 'quan su': 'Quân Sự', 'quy di': 'Quỷ Dị', 'sinh ton': 'Sinh Tồn', 'tan the': 'Tận Thế',
  'tan van': 'Tản Văn', 'tien dao': 'Tiên Đạo', 'tinh cam': 'Tình Cảm', 'tong hop': 'Tổng Hợp',
  'trinh tham': 'Trinh Thám', 'trong sinh': 'Trọng Sinh', 'truyen thuyet': 'Truyền Thuyết', 'tu tien': 'Tu Tiên',
  'than thoai': 'Thần Thoại', 'than hao': 'Thần Hào', 'the thao': 'Thể Thao', 'va mat': 'Vả Mặt',
  'vien tuong': 'Viễn Tưởng', 'vo han luu': 'Vô Hạn Lưu', 'vo dich luu': 'Vô Địch Lưu', 'vo hiep': 'Võ Hiệp',
  'vong du': 'Võng Du', 'xuyen khong': 'Xuyên Không', 'xuyen thanh': 'Xuyên Thành', 'y khoa': 'Y Khoa',
  'cao vo': 'Cao Võ', 'chu thien': 'Chư Thiên', 'hong hoang': 'Hồng Hoang', 'hong lau': 'Hồng Lâu',
  'hai tac': 'Hải Tặc', 'phuong tay': 'Phương Tây', 'thien tai': 'Thiên Tài', 'thien long': 'Thiên Long',
  'truong sinh': 'Trường Sinh', 'tu luyen': 'Tu Luyện', 'tong mon': 'Tông Môn', 'ma dao': 'Ma Đạo',
  'thuc tinh': 'Thức Tỉnh', 'long mach gia toc': 'Long Mạch Gia Tộc', 'gia thien': 'Già Thiên',
  'lien minh': 'Liên Minh', 'tong vo': 'Tống Võ', 'tam quoc': 'Tam Quốc', 'tieu ngao': 'Tiếu Ngạo',
  'tru tien': 'Tru Tiên', 'tay du': 'Tây Du', 'fairy tail': 'Fairy Tail', 'harry potter': 'Harry Potter',
  sung: 'Sủng', di: 'Dị', dc: 'DC',
};
const MAX_PHRASE = 4;

const PREFIX = /^(?:Done|Continune|Continue)_/;

/** "Done" (hoàn thành), "Continue/Continune" (đang ra) or '' when the folder carries no status prefix. */
export function repoStatus(repo: string): 'done' | 'ongoing' | '' {
  if (repo.startsWith('Done_')) return 'done';
  if (repo.startsWith('Continu')) return 'ongoing';
  return '';
}

export const REPO_STATUS_LABEL = { done: 'Hoàn thành', ongoing: 'Đang ra', '': '' } as const;

function words(repo: string): string[] {
  return repo
    .replace(PREFIX, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** The label split into dictionary phrases: "Done_TuTienXuyenKhong" → ["Tu Tiên", "Xuyên Không"]. */
export function repoParts(repo: string): string[] {
  const w = words(repo);
  const out: string[] = [];
  for (let i = 0; i < w.length; ) {
    let hit = '';
    let len = 1;
    for (let n = Math.min(MAX_PHRASE, w.length - i); n >= 1; n--) {
      const k = w.slice(i, i + n).join(' ').toLowerCase();
      const v = PHRASES[k];
      if (v) {
        hit = v;
        len = n;
        break;
      }
    }
    out.push(hit || (w[i] as string));
    i += len;
  }
  return out;
}

/** Repository name for display with Vietnamese diacritics: "Done_CoTich" → "Cổ Tích". */
export function repoLabel(repo: string): string {
  return repoParts(repo).join(' ').trim() || repo;
}

export interface RepoLike {
  repo: string;
}

export interface RepoGroup<T extends RepoLike> {
  title: string;
  repos: T[];
}

const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

function order<T extends RepoLike>(a: T, b: T): number {
  const pa = repoParts(a.repo);
  const pb = repoParts(b.repo);
  // Broad genres first (fewer parts), then alphabetical, finished folders before ongoing ones.
  const done = (r: T): number => (repoStatus(r.repo) === 'done' ? 0 : 1);
  return pa.length - pb.length || collator.compare(pa.join(' '), pb.join(' ')) || done(a) - done(b);
}

/** Flat ordering for filtered lists: prefix matches of the query first, then the broad-to-specific order. */
export function sortRepos<T extends RepoLike>(list: readonly T[], query = ''): T[] {
  const q = query.trim().toLowerCase();
  const rank = (r: T): number => (q && repoLabel(r.repo).toLowerCase().startsWith(q) ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b) || order(a, b));
}

/**
 * Sections for the repository page: genres (the leading phrase of the name) ordered by how many folders they
 * hold, each ordered broad → specific. `recent` maps a repo to the last time the user read in it and lifts those
 * to a first "Đọc gần đây" section.
 */
export function groupRepos<T extends RepoLike>(list: readonly T[], recent: ReadonlyMap<string, number> = new Map(), recentCap = 6): RepoGroup<T>[] {
  const groups: RepoGroup<T>[] = [];
  const read = list
    .filter((r) => recent.has(r.repo))
    .sort((a, b) => (recent.get(b.repo) || 0) - (recent.get(a.repo) || 0))
    .slice(0, recentCap);
  if (read.length) groups.push({ title: 'Đọc gần đây', repos: read });
  const taken = new Set(read.map((r) => r.repo));
  const by = new Map<string, T[]>();
  for (const r of list) {
    if (taken.has(r.repo)) continue;
    const g = repoParts(r.repo)[0] || r.repo;
    const arr = by.get(g);
    if (arr) arr.push(r);
    else by.set(g, [r]);
  }
  const rest = [...by.entries()]
    .map(([title, repos]) => ({ title, repos: repos.sort(order) }))
    .sort((a, b) => b.repos.length - a.repos.length || collator.compare(a.title, b.title));
  return [...groups, ...rest];
}
