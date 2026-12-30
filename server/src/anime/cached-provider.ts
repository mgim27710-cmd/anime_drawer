import type { Anime, AnimeProvider } from './anime-provider';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 다른 AnimeProvider 를 감싸 같은 검색어의 결과를 24시간 기억한다.
 * 같은 검색이 동시에 들어오면 외부 호출은 한 번만 한다. 실패한 결과는 기억하지 않는다.
 */
export class CachedAnimeProvider implements AnimeProvider {
  private readonly entries = new Map<string, { expires: number; result: Promise<Anime[]> }>();

  constructor(
    private readonly inner: AnimeProvider,
    private readonly now: () => number = Date.now,
    private readonly ttlMs = DAY_MS,
    private readonly maxEntries = 500,
  ) {}

  search(query: string): Promise<Anime[]> {
    const key = query.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
    const hit = this.entries.get(key);
    if (hit && hit.expires > this.now()) return hit.result;

    const entry = { expires: this.now() + this.ttlMs, result: this.inner.search(query) };
    this.entries.delete(key);
    this.entries.set(key, entry);
    entry.result.catch(() => {
      if (this.entries.get(key) === entry) this.entries.delete(key);
    });
    // Map 은 넣은 순서를 지키므로 맨 앞이 가장 오래된 검색어다.
    if (this.entries.size > this.maxEntries) this.entries.delete(this.entries.keys().next().value!);
    return entry.result;
  }
}
