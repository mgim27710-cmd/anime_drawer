import { displayTitle, isValidDate, isValidRating, posterUri, todayString } from './card-fields';

describe('displayTitle', () => {
  const base = { titleKorean: null, titleEnglish: null, titleOriginal: 'Sousou no Frieren' };
  it('한국어 > 영어 > 원제 순서', () => {
    expect(displayTitle({ ...base, titleKorean: '장송의 프리렌', titleEnglish: 'Frieren' })).toBe('장송의 프리렌');
    expect(displayTitle({ ...base, titleEnglish: 'Frieren' })).toBe('Frieren');
    expect(displayTitle(base)).toBe('Sousou no Frieren');
  });
  it('공백뿐인 제목은 건너뛴다', () => {
    expect(displayTitle({ ...base, titleKorean: '  ', titleEnglish: 'Frieren' })).toBe('Frieren');
  });
});

describe('isValidRating', () => {
  it('null은 별점 없음으로 허용', () => expect(isValidRating(null)).toBe(true));
  it('0.5 단위만 허용', () => {
    expect([0, 0.5, 3, 5].every(isValidRating)).toBe(true);
    expect([0.3, 5.5, -1, Infinity].some(isValidRating)).toBe(false);
  });
});

describe('isValidDate', () => {
  it('윤년 처리', () => {
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
  });
});

describe('todayString', () => {
  it('한 자리 월·일도 0을 채운다', () => expect(todayString(new Date(2026, 0, 5))).toBe('2026-01-05'));
});

describe('posterUri', () => {
  it('직접 고른 사진이 외부 URL보다 우선', () => {
    expect(posterUri({ localPosterPath: 'file:///a.jpg', posterUrl: 'https://x/b.jpg' })).toBe('file:///a.jpg');
    expect(posterUri({ localPosterPath: null, posterUrl: 'https://x/b.jpg' })).toBe('https://x/b.jpg');
    expect(posterUri({ localPosterPath: null, posterUrl: null })).toBeNull();
  });
});
