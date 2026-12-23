import { isValidDate, isValidRating } from '@/lib/card-fields';

import { CardValidationError, type CardPatch, type CardSource, type NewCardInput } from './card';

/**
 * 저장소 구현과 무관한 카드 규칙(정리·검증). 어떤 저장소든 저장 전에 이 함수를 거친다.
 * 규칙이 한곳에 있어야 SQLite에서 서버로 바꿔도 같은 입력이 같은 결과를 낸다.
 */

/** 빈 문자열은 "입력 안 함"으로 본다. 화면에서 지운 칸이 ''로 저장되면 제목 우선순위가 꼬인다. */
const blankToNull = (v: string | null | undefined) => (v == null || v.trim() === '' ? null : v.trim());

const TEXT_FIELDS = ['titleOriginal', 'titleEnglish', 'titleKorean', 'synopsis', 'oneLineReview', 'season', 'posterUrl', 'localPosterPath', 'watchedAt'] as const;

function normalizeText<T extends CardPatch>(fields: T): T {
  const out = { ...fields };
  for (const key of TEXT_FIELDS) {
    if (key in out) (out as Record<string, unknown>)[key] = blankToNull(out[key] as string | null | undefined);
  }
  return out;
}

function validate(fields: CardPatch) {
  if (fields.titleOriginal !== undefined && !blankToNull(fields.titleOriginal)) {
    throw new CardValidationError('제목을 입력해 주세요.');
  }
  if (!isValidRating(fields.rating)) throw new CardValidationError('별점은 0~5 사이, 0.5 단위입니다.');
  if (!isValidDate(fields.watchedAt)) throw new CardValidationError('날짜는 YYYY-MM-DD 형식입니다.');
}

export type PreparedNewCard = Omit<NewCardInput, 'source' | 'sourceId'> & { source: CardSource; sourceId: string | null };

/** 새 카드 입력을 정리·검증하고 출처를 확정한다. */
export function prepareNewCard(raw: NewCardInput): PreparedNewCard {
  // 앞뒤 공백을 먼저 정리해야 ' 2026-12-01' 같은 입력이 검증에서 억울하게 떨어지지 않는다.
  const input = normalizeText(raw);
  validate(input);
  const source = input.source ?? 'manual';
  const sourceId = source === 'manual' ? null : (input.sourceId ?? null);
  if (source !== 'manual' && !sourceId) throw new CardValidationError('외부 작품은 sourceId가 필요합니다.');
  return { ...input, source, sourceId };
}

/** 수정 입력을 정리·검증한다. 출처 칸이 섞여 들어와도 버린다. */
export function prepareCardPatch(raw: CardPatch): CardPatch {
  const patch = normalizeText(raw) as CardPatch & { source?: unknown; sourceId?: unknown };
  delete patch.source;
  delete patch.sourceId;
  validate(patch);
  return patch;
}
