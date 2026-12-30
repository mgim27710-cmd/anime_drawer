import type { CardSource } from '../../../src/domain/card';

/** 검색 결과 한 건. 출처(Kitsu, Jikan)마다 다른 응답을 이 모양으로 맞춘다. 앱은 출처의 원래 응답을 모른다. */
export type Anime = {
  source: Exclude<CardSource, 'manual'>;
  sourceId: string;
  titleOriginal: string;
  titleEnglish: string | null;
  titleKorean: string | null;
  posterUrl: string | null;
  year: number | null;
  season: 'winter' | 'spring' | 'summer' | 'fall' | null;
  episodes: number | null;
  synopsis: string | null;
};

/**
 * 외부 작품 정보를 찾는 계약. 새 출처는 이 인터페이스를 구현해 main.ts 에서 끼운다.
 * 찾은 것이 없으면 빈 배열, 출처에 문제가 있으면 AnimeSearchUnavailableError.
 */
export interface AnimeProvider {
  search(query: string): Promise<Anime[]>;
}

export class AnimeSearchUnavailableError extends Error {
  constructor(cause?: unknown) {
    super('지금은 작품을 검색할 수 없어요. 잠시 뒤에 다시 하거나 직접 입력해 주세요.', { cause });
  }
}
