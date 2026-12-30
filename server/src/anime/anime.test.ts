/**
 * @jest-environment node
 */
import { AnimeSearchUnavailableError, type Anime } from './anime-provider';
import { CachedAnimeProvider } from './cached-provider';
import { createGetJson, retryAfterMs } from './http-json';
import { KitsuProvider } from './kitsu-provider';

const frieren = {
  id: '46474',
  attributes: {
    canonicalTitle: 'Sousou no Frieren',
    titles: { en: "Frieren: Beyond Journey's End", en_jp: 'Sousou no Frieren', ja_jp: '葬送のフリーレン' },
    startDate: '2023-09-29',
    episodeCount: 28,
    synopsis: ' 마법사 이야기 ',
    posterImage: { small: 'https://media.kitsu.app/s.jpg', medium: 'https://media.kitsu.app/m.jpg' },
  },
};

describe('KitsuProvider', () => {
  const search = (data: unknown) => new KitsuProvider(async () => data).search('x');

  it('Kitsu 응답을 공통 모델로 바꾼다', async () => {
    expect(await search({ data: [frieren] })).toEqual([
      {
        source: 'kitsu',
        sourceId: '46474',
        titleOriginal: 'Sousou no Frieren',
        titleEnglish: "Frieren: Beyond Journey's End",
        titleKorean: null,
        posterUrl: 'https://media.kitsu.app/m.jpg',
        year: 2023,
        season: 'fall',
        episodes: 28,
        synopsis: '마법사 이야기',
      },
    ]);
  });

  it.each([['2024-01-06', 'winter'], ['2024-03-14', 'winter'], ['2024-03-30', 'spring'], ['2024-12-28', 'fall']])('%s 시작은 %s', async (startDate, season) => {
    expect((await search({ data: [{ id: '1', attributes: { canonicalTitle: 'A', startDate } }] }))[0].season).toBe(season);
  });

  it('빈 칸은 null, 카드로 만들 수 없는 것은 버린다', async () => {
    const result = await search({
      data: [
        { id: '1', attributes: { canonicalTitle: 'A', posterImage: null, startDate: null, episodeCount: null } },
        { id: '2', attributes: {} },
        { id: '3', attributes: { canonicalTitle: 'X', nsfw: true } },
        { id: '4', attributes: { canonicalTitle: 'B', posterImage: { medium: 'http://a/b.jpg' } } },
        null,
      ],
    });
    expect(result.map((a) => [a.sourceId, a.posterUrl, a.year, a.season, a.episodes])).toEqual([
      ['1', null, null, null, null],
      ['4', null, null, null, null],
    ]);
  });

  it('검색어를 주소에 안전하게 넣는다', async () => {
    const urls: string[] = [];
    await new KitsuProvider(async (u) => (urls.push(u), { data: [] })).search('프리렌 & page[limit]=1');
    expect(new URL(urls[0]).searchParams.get('filter[text]')).toBe('프리렌 & page[limit]=1');
    expect(new URL(urls[0]).searchParams.get('page[limit]')).toBe('20');
  });

  it('실패와 이상한 응답은 AnimeSearchUnavailableError', async () => {
    await expect(search({ errors: [] })).rejects.toBeInstanceOf(AnimeSearchUnavailableError);
    const broken = new KitsuProvider(() => Promise.reject(new Error('timeout')));
    await expect(broken.search('x')).rejects.toBeInstanceOf(AnimeSearchUnavailableError);
  });
});

describe('createGetJson', () => {
  const reply = (status: number, retryAfter?: string) => ({
    ok: status === 200,
    status,
    headers: new Headers(retryAfter ? { 'retry-after': retryAfter } : {}),
    json: async () => ({ ok: true }),
  });
  function setup(replies: ReturnType<typeof reply>[]) {
    const waits: number[] = [];
    let time = 0;
    let calls = 0;
    const get = createGetJson({
      fetch: async () => replies[calls++],
      sleep: async (ms) => {
        waits.push(ms);
        time += ms;
      },
      now: () => time,
    });
    return { get, waits, calls: () => calls };
  }

  it('429 면 Retry-After 만큼 기다렸다 다시 한다', async () => {
    const t = setup([reply(429, '2'), reply(429), reply(200)]);
    await expect(t.get('u')).resolves.toEqual({ ok: true });
    expect(t.waits).toEqual([2000, 1000]);
  });
  it('두 번 다시 해도 안 되면 포기한다', async () => {
    const t = setup([reply(429), reply(429), reply(429)]);
    await expect(t.get('u')).rejects.toThrow('429');
    expect(t.calls()).toBe(3);
  });
  it('너무 오래 기다리라고 하면 바로 포기한다', async () => {
    const t = setup([reply(429, '60')]);
    await expect(t.get('u')).rejects.toThrow('429');
    expect(t.waits).toEqual([]);
  });
  it('다른 오류는 다시 하지 않는다', async () => {
    const t = setup([reply(500)]);
    await expect(t.get('u')).rejects.toThrow('500');
  });
  it('Retry-After 날짜 형식도 읽는다', () => {
    expect(retryAfterMs('Wed, 30 Dec 2026 00:00:03 GMT', Date.UTC(2026, 11, 30))).toBe(3000);
    expect(retryAfterMs('??', 0)).toBe(1000);
  });
});

describe('CachedAnimeProvider', () => {
  function setup(maxEntries = 500) {
    let time = 0;
    const calls: string[] = [];
    const fail = { on: false };
    const inner = {
      search: async (q: string): Promise<Anime[]> => {
        calls.push(q);
        if (fail.on) throw new AnimeSearchUnavailableError();
        return [];
      },
    };
    return { calls, fail, cache: new CachedAnimeProvider(inner, () => time, 1000, maxEntries), pass: (ms: number) => (time += ms) };
  }

  it('같은 검색어는 기한 안에서 한 번만 부른다', async () => {
    const t = setup();
    await Promise.all([t.cache.search('Frieren'), t.cache.search('  frieren ')]);
    t.pass(999);
    await t.cache.search('FRIEREN');
    expect(t.calls).toHaveLength(1);
    t.pass(1);
    await t.cache.search('frieren');
    expect(t.calls).toHaveLength(2);
  });
  it('실패는 기억하지 않는다', async () => {
    const t = setup();
    t.fail.on = true;
    await expect(t.cache.search('a')).rejects.toThrow();
    t.fail.on = false;
    await expect(t.cache.search('a')).resolves.toEqual([]);
  });
  it('가득 차면 오래된 검색어부터 버린다', async () => {
    const t = setup(2);
    for (const q of ['a', 'b', 'c', 'c', 'a']) await t.cache.search(q);
    expect(t.calls).toEqual(['a', 'b', 'c', 'a']);
  });
});
