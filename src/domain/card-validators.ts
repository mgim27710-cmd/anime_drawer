// 순수 함수만 둔다. 앱과 서버(server/)가 같이 쓴다.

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
