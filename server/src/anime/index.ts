import type { AnimeProvider } from './anime-provider';
import { CachedAnimeProvider } from './cached-provider';
import { createGetJson } from './http-json';
import { KitsuProvider } from './kitsu-provider';

/** 실제로 쓸 작품 검색을 조립한다. 운영(main)과 개발(dev-memory) 서버가 같이 쓴다. */
export const createAnimeProvider = (): AnimeProvider => new CachedAnimeProvider(new KitsuProvider(createGetJson()));
