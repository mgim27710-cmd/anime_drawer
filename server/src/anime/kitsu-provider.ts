import { AnimeSearchUnavailableError, type Anime, type AnimeProvider } from './anime-provider';
import type { GetJson } from './http-json';

const BASE = 'https://kitsu.app/api/edge/anime';
const LIMIT = 20;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null ? (v as Obj) : {});
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const firstText = (...values: unknown[]): string | null => values.map(text).find((v) => v !== null) ?? null;

const SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;

/** 분기 끝 무렵(3·6·9월 15일 이후)에 시작한 작품은 다음 분기 작품으로 본다. 예: 9월 29일 시작 → 가을. */
function seasonOf(month: number, day: number): Anime['season'] {
  const next = month % 3 === 0 && month !== 12 && day >= 15 ? 1 : 0;
  return SEASONS[Math.floor((month - 1) / 3) + next] ?? null;
}

/** Kitsu 한 건을 공통 모델로 바꾼다. 번호나 제목이 없는 것은 카드로 만들 수 없어서 버린다. */
function toAnime(raw: unknown): Anime | null {
  const { id, attributes } = obj(raw);
  const a = obj(attributes);
  const titles = obj(a.titles);
  const sourceId = text(id);
  const titleOriginal = firstText(titles.en_jp, a.canonicalTitle, titles.ja_jp, titles.en);
  if (!sourceId || !titleOriginal || a.nsfw === true) return null;

  const poster = obj(a.posterImage);
  const posterUrl = firstText(poster.medium, poster.large, poster.small, poster.original);
  const start = /^(\d{4})-(\d{2})-(\d{2})/.exec(text(a.startDate) ?? '');
  return {
    source: 'kitsu',
    sourceId,
    titleOriginal,
    titleEnglish: firstText(titles.en, titles.en_us),
    titleKorean: firstText(titles.ko_kr),
    posterUrl: posterUrl?.startsWith('https://') ? posterUrl : null,
    year: start ? Number(start[1]) : null,
    season: start ? seasonOf(Number(start[2]), Number(start[3])) : null,
    episodes: Number.isInteger(a.episodeCount) ? (a.episodeCount as number) : null,
    synopsis: text(a.synopsis)?.slice(0, 5000) ?? null,
  };
}

export class KitsuProvider implements AnimeProvider {
  constructor(private readonly getJson: GetJson) {}

  async search(query: string): Promise<Anime[]> {
    const params = new URLSearchParams({ 'filter[text]': query, 'page[limit]': String(LIMIT) });
    let data: unknown;
    try {
      data = obj(await this.getJson(`${BASE}?${params}`)).data;
    } catch (e) {
      throw new AnimeSearchUnavailableError(e);
    }
    if (!Array.isArray(data)) throw new AnimeSearchUnavailableError('Kitsu 응답 모양이 다르다');
    return data.map(toAnime).filter((a) => a !== null);
  }
}
