import type { AnimeCard, WatchStatus } from '@/domain/card';

// 검증 규칙은 서버와 공유하려고 domain 으로 옮겼다. 화면 코드는 계속 여기서 가져다 쓴다.
export { isValidDate, isValidRating } from '@/domain/card-validators';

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

/** 오늘 날짜를 기기 현지 시간 기준 'YYYY-MM-DD'로. */
export function todayString(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 포스터로 보여 줄 주소. 직접 고른 사진(기기 파일)이 외부 URL보다 우선. */
export function posterUri(card: Pick<AnimeCard, 'localPosterPath' | 'posterUrl'>): string | null {
  return card.localPosterPath ?? card.posterUrl ?? null;
}
