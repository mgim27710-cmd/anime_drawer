import { and, desc, eq } from 'drizzle-orm';

import { animeCards, type AnimeCard, type CardSource, type WatchStatus } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { isValidDate, isValidRating } from '@/lib/card-fields';

export class CardValidationError extends Error {}
export class DuplicateCardError extends Error {
  constructor(public readonly existingId: number) {
    super('이미 서랍에 있는 작품입니다.');
  }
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

export type CardPatch = Partial<Omit<NewCardInput, 'source' | 'sourceId'>>;

/** 빈 문자열은 "입력 안 함"으로 본다. 화면에서 지운 칸이 ''로 저장되면 제목 우선순위가 꼬인다. */
const blankToNull = (v: string | null | undefined) => (v == null || v.trim() === '' ? null : v.trim());

function validate(fields: CardPatch) {
  if (fields.titleOriginal !== undefined && !blankToNull(fields.titleOriginal)) {
    throw new CardValidationError('제목을 입력해 주세요.');
  }
  if (!isValidRating(fields.rating)) throw new CardValidationError('별점은 0~5 사이, 0.5 단위입니다.');
  if (!isValidDate(fields.watchedAt)) throw new CardValidationError('날짜는 YYYY-MM-DD 형식입니다.');
}

function normalizeText<T extends CardPatch>(fields: T): T {
  const out = { ...fields };
  for (const key of ['titleOriginal', 'titleEnglish', 'titleKorean', 'synopsis', 'oneLineReview', 'season', 'posterUrl', 'localPosterPath', 'watchedAt'] as const) {
    if (key in out) (out as Record<string, unknown>)[key] = blankToNull(out[key] as string | null | undefined);
  }
  return out;
}

export async function createCard(db: AppDb, rawInput: NewCardInput, now = new Date()): Promise<AnimeCard> {
  // 앞뒤 공백을 먼저 정리해야 ' 2026-12-01' 같은 입력이 검증에서 억울하게 떨어지지 않는다.
  const input = normalizeText(rawInput);
  validate(input);
  const source = input.source ?? 'manual';
  const sourceId = source === 'manual' ? null : (input.sourceId ?? null);
  if (source !== 'manual' && !sourceId) throw new CardValidationError('외부 작품은 sourceId가 필요합니다.');

  // UNIQUE 위반 에러 문구는 드라이버마다 달라서, 먼저 조회해 사람이 읽을 수 있는 에러로 바꾼다.
  if (sourceId) {
    const existing = await db
      .select({ id: animeCards.id })
      .from(animeCards)
      .where(and(eq(animeCards.source, source), eq(animeCards.sourceId, sourceId)))
      .get();
    if (existing) throw new DuplicateCardError(existing.id);
  }

  const values = { ...input, source, sourceId, createdAt: now, updatedAt: now };
  return db.insert(animeCards).values(values as typeof animeCards.$inferInsert).returning().get();
}

export async function getCard(db: AppDb, id: number): Promise<AnimeCard | undefined> {
  return db.select().from(animeCards).where(eq(animeCards.id, id)).get();
}

/** 최근에 추가한 카드가 먼저. 필터·검색은 M3에서 붙인다. */
export async function listCards(db: AppDb): Promise<AnimeCard[]> {
  return db.select().from(animeCards).orderBy(desc(animeCards.createdAt), desc(animeCards.id)).all();
}

export async function updateCard(db: AppDb, id: number, rawPatch: CardPatch, now = new Date()): Promise<AnimeCard> {
  const patch = normalizeText(rawPatch);
  validate(patch);
  const updated = await db
    .update(animeCards)
    .set({ ...patch, updatedAt: now })
    .where(eq(animeCards.id, id))
    .returning()
    .get();
  if (!updated) throw new CardValidationError('카드를 찾을 수 없습니다.');
  return updated;
}

export async function deleteCard(db: AppDb, id: number): Promise<void> {
  await db.delete(animeCards).where(eq(animeCards.id, id)).run();
}
