import { CARD_SOURCES, CardValidationError, WATCH_STATUSES, type CardPatch, type NewCardInput } from '../../../src/domain/card';

/**
 * 인터넷에서 온 JSON 을 카드 입력으로 바꾼다. 앱 화면과 달리 아무 값이나 올 수 있어서 칸마다 자료형을 확인한다.
 * 모르는 칸은 버린다. 값의 규칙(별점 0.5 단위 등)은 저장소가 domain/card-rules 로 다시 확인한다.
 */
const TEXT = ['titleOriginal', 'titleEnglish', 'titleKorean', 'posterUrl', 'localPosterPath', 'season', 'synopsis', 'oneLineReview', 'watchedAt'] as const;
const INT = ['year', 'episodes'] as const;
const MAX_TEXT = 5000;

function fail(field: string): never {
  throw new CardValidationError(`${field} 값이 올바르지 않습니다.`);
}

function readPatch(body: Record<string, unknown>): CardPatch {
  const out: Record<string, unknown> = {};
  for (const k of TEXT) {
    const v = body[k];
    if (v === undefined) continue;
    if (v !== null && (typeof v !== 'string' || v.length > MAX_TEXT)) fail(k);
    out[k] = v;
  }
  for (const k of INT) {
    const v = body[k];
    if (v === undefined) continue;
    if (v !== null && !(Number.isInteger(v) && (v as number) >= 0 && (v as number) < 100000)) fail(k);
    out[k] = v;
  }
  if (body.rating !== undefined) {
    if (body.rating !== null && typeof body.rating !== 'number') fail('rating');
    out.rating = body.rating;
  }
  if (body.status !== undefined) {
    if (!WATCH_STATUSES.includes(body.status as never)) fail('status');
    out.status = body.status;
  }
  return out as CardPatch;
}

const asObject = (body: unknown): Record<string, unknown> => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new CardValidationError('JSON 객체가 필요합니다.');
  return body as Record<string, unknown>;
};

export function parseNewCardInput(raw: unknown): NewCardInput {
  const body = asObject(raw);
  const input: Record<string, unknown> = readPatch(body);
  if (typeof body.titleOriginal !== 'string') fail('titleOriginal');
  if (body.source !== undefined) {
    if (!CARD_SOURCES.includes(body.source as never)) fail('source');
    input.source = body.source;
  }
  if (body.sourceId !== undefined) {
    if (body.sourceId !== null && (typeof body.sourceId !== 'string' || body.sourceId.length > 100)) fail('sourceId');
    input.sourceId = body.sourceId;
  }
  return input as NewCardInput;
}

export const parseCardPatch = (raw: unknown): CardPatch => readPatch(asObject(raw));
