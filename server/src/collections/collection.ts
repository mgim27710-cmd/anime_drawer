import type { CardId } from '../../../src/domain/card';

export type CollectionId = number;

/** cardIds 는 사용자가 정한 순서다. */
export type Collection = { id: CollectionId; name: string; cardIds: CardId[]; createdAt: Date };

export class CollectionInputError extends Error {}
export class CollectionNotFoundError extends Error {
  constructor() {
    super('컬렉션을 찾을 수 없습니다.');
  }
}

/**
 * 한 사용자의 컬렉션 저장소 계약. 모든 구현은 collection-repository.contract.ts 를 통과해야 한다.
 * - 이름이 잘못됐거나, 내 카드가 아닌 번호나 겹친 번호를 담으면 CollectionInputError. 이때 원래 내용은 그대로다.
 * - 없는 컬렉션: rename·setCards 는 CollectionNotFoundError, delete 는 조용히 넘어간다.
 * - 카드를 지우면 담겨 있던 컬렉션에서도 빠진다. 컬렉션을 지워도 카드는 남는다.
 * - list 는 최근에 만든 컬렉션이 먼저.
 */
export interface CollectionRepository {
  list(): Promise<Collection[]>;
  create(name: string): Promise<Collection>;
  rename(id: CollectionId, name: string): Promise<Collection>;
  /** 담긴 카드와 순서를 통째로 바꾼다. */
  setCards(id: CollectionId, cardIds: CardId[]): Promise<Collection>;
  delete(id: CollectionId): Promise<void>;
}

const MAX_NAME = 50;
const MAX_CARDS = 1000;

export function prepareName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.trim() : '';
  if (name === '' || name.length > MAX_NAME) throw new CollectionInputError(`컬렉션 이름은 1~${MAX_NAME}자로 적어 주세요.`);
  return name;
}

export function prepareCardIds(raw: unknown): CardId[] {
  if (!Array.isArray(raw) || !raw.every((v) => Number.isInteger(v) && v > 0 && v < 2 ** 31)) {
    throw new CollectionInputError('cardIds 는 카드 번호 목록이어야 합니다.');
  }
  if (raw.length > MAX_CARDS) throw new CollectionInputError(`컬렉션에는 ${MAX_CARDS}장까지 담을 수 있습니다.`);
  if (new Set(raw).size !== raw.length) throw new CollectionInputError('같은 카드를 두 번 담을 수 없습니다.');
  return raw;
}

export const unknownCardError = () => new CollectionInputError('없는 카드가 섞여 있습니다. 목록을 새로 고친 뒤 다시 해 주세요.');
