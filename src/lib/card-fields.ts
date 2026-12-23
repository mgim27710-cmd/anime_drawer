import type { AnimeCard, WatchStatus } from '@/domain/card';

export const STATUS_LABELS: Record<WatchStatus, string> = {
  watching: '보는 중',
  completed: '완료',
  wishlist: '보고 싶음',
};

/** 한국어 > 영어 > 원제 중 비어 있지 않은 첫 번째 제목. */
export function displayTitle(card: Pick<AnimeCard, 'titleKorean' | 'titleEnglish' | 'titleOriginal'>): string {
  for (const t of [card.titleKorean, card.titleEnglish, card.titleOriginal]) {
    if (t && t.trim()) return t.trim();
  }
  return '';
}

/** 0~5 사이 0.5 단위인지. null은 "별점 없음"이라 허용. */
export function isValidRating(rating: number | null | undefined): boolean {
  if (rating == null) return true;
  return Number.isFinite(rating) && rating >= 0 && rating <= 5 && Number.isInteger(rating * 2);
}

/** 'YYYY-MM-DD' 형식이고 실제로 있는 날짜인지 (2월 30일 같은 것 거르기). */
export function isValidDate(value: string | null | undefined): boolean {
  if (value == null) return true;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** 오늘 날짜를 기기 현지 시간 기준 'YYYY-MM-DD'로. */
export function todayString(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 포스터로 보여 줄 주소. 직접 고른 사진(기기 파일)이 외부 URL보다 우선. */
export function posterUri(card: Pick<AnimeCard, 'localPosterPath' | 'posterUrl'>): string | null {
  return card.localPosterPath ?? card.posterUrl ?? null;
}
