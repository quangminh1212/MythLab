import { describe, expect, it } from 'vitest';
import { groupRepos, repoLabel, repoParts, repoStatus, sortRepos } from './repos';

describe('repoLabel', () => {
  it('restores Vietnamese diacritics', () => {
    expect(repoLabel('Done_CoTich')).toBe('Cổ Tích');
    expect(repoLabel('Continune_TuTienXuyenKhongHeThong')).toBe('Tu Tiên Xuyên Không Hệ Thống');
    expect(repoLabel('Done_DongNhanDauLa')).toBe('Đồng Nhân Đấu La');
    expect(repoLabel('Done_YKhoa')).toBe('Y Khoa');
    expect(repoLabel('Continune_DongNhanDC')).toBe('Đồng Nhân DC');
  });
  it('keeps unknown words', () => {
    expect(repoLabel('KhoTruyen')).toBe('Kho Truyen');
    expect(repoLabel('Done_')).toBe('Done_');
  });
  it('reads the status prefix', () => {
    expect(repoStatus('Done_X')).toBe('done');
    expect(repoStatus('Continune_X')).toBe('ongoing');
    expect(repoStatus('Other')).toBe('');
    expect(repoParts('Done_DoThiHeThong')).toEqual(['Đô Thị', 'Hệ Thống']);
  });
});

describe('ordering', () => {
  const repos = ['Continune_TuTien', 'Done_TuTienXuyenKhong', 'Done_TuTien', 'Done_DoThi', 'Done_TuTienHeThong', 'Done_CoTich'].map((repo) => ({ repo }));
  it('puts broad genres first and finished before ongoing', () => {
    expect(sortRepos(repos).map((r) => r.repo).slice(0, 3)).toEqual(['Done_CoTich', 'Done_DoThi', 'Done_TuTien']);
  });
  it('groups by leading genre, biggest first, recent on top', () => {
    const g = groupRepos(repos, new Map([['Done_CoTich', 5]]));
    expect(g.map((x) => x.title)).toEqual(['Đọc gần đây', 'Tu Tiên', 'Đô Thị']);
    expect(g[1]?.repos.map((r) => r.repo)).toEqual(['Done_TuTien', 'Continune_TuTien', 'Done_TuTienHeThong', 'Done_TuTienXuyenKhong']);
  });
});
