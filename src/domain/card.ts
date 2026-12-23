/**
 * 카드 도메인 모델. 저장 방식(SQLite, 서버 API 등)과 무관하게 앱 전체가 이 타입만 바라본다.
 * DB 표 정의(db/schema.ts)가 이 파일을 따르고, 이 파일은 DB를 모른다.
 */
export const CARD_SOURCES = ['manual', 'kitsu', 'jikan'] as const;
export type CardSource = (typeof CARD_SOURCES)[number];

export const WATCH_STATUSES = ['watching', 'completed', 'wishlist'] as const;
export type WatchStatus = (typeof WATCH_STATUSES)[number];

export type CardId = number;

export interface AnimeCard {
  id: CardId;
  source: CardSource;
  /** 직접 입력 카드는 외부 ID가 없어서 null. */
  sourceId: string | null;
  titleOriginal: string;
  titleEnglish: string | null;
  titleKorean: string | null;
  posterUrl: string | null;
  localPosterPath: string | null;
  year: number | null;
  season: string | null;
  episodes: number | null;
  synopsis: string | null;
  status: WatchStatus;
  /** 0~5, 0.5 단위. null은 별점 없음. */
  rating: number | null;
  oneLineReview: string | null;
  /** 'YYYY-MM-DD'. */
  watchedAt: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewCardInput = {
  source?: CardSource;
  sourceId?: string | null;
  titleOriginal: string;
  titleEnglish?: string | null;
  titleKorean?: string | null;
  posterUrl?: string | null;
  localPosterPath?: string | null;
  year?: number | null;
  season?: string | null;
  episodes?: number | null;
  synopsis?: string | null;
  status?: WatchStatus;
  rating?: number | null;
  oneLineReview?: string | null;
  watchedAt?: string | null;
};

/** 출처(source, sourceId)는 만든 뒤 바꾸지 않는다. */
export type CardPatch = Partial<Omit<NewCardInput, 'source' | 'sourceId'>>;

export class CardValidationError extends Error {}

export class CardNotFoundError extends CardValidationError {
  constructor(public readonly id: CardId) {
    super('카드를 찾을 수 없습니다.');
  }
}

export class DuplicateCardError extends Error {
  constructor(public readonly existingId: CardId) {
    super('이미 서랍에 있는 작품입니다.');
  }
}
