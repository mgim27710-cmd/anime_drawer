import type { CardId } from '../../../src/domain/card';
import type { CardReader } from '../../../src/domain/card-repository';

import {
  CollectionNotFoundError,
  prepareCardIds,
  prepareName,
  unknownCardError,
  type Collection,
  type CollectionId,
  type CollectionRepository,
} from './collection';

/** 개발용 메모리 구현. 카드가 있는지는 같은 사용자의 카드 저장소에 물어본다. */
export class InMemoryCollectionRepository implements CollectionRepository {
  private readonly items = new Map<CollectionId, Collection>();
  private nextId = 1;

  constructor(private readonly cards: Pick<CardReader, 'list'>) {}

  async list(): Promise<Collection[]> {
    const alive = await this.aliveCards();
    // Map 은 만든 순서이므로 뒤집으면 최근 것이 먼저다.
    return [...this.items.values()].reverse().map((c) => this.view(c, alive));
  }

  async create(name: string): Promise<Collection> {
    const c = { id: this.nextId++, name: prepareName(name), cardIds: [], createdAt: new Date() };
    this.items.set(c.id, c);
    return { ...c, cardIds: [] };
  }

  async rename(id: CollectionId, name: string): Promise<Collection> {
    const next = prepareName(name);
    const alive = await this.aliveCards();
    const c = this.find(id);
    c.name = next;
    return this.view(c, alive);
  }

  async setCards(id: CollectionId, cardIds: CardId[]): Promise<Collection> {
    const ids = prepareCardIds(cardIds);
    const alive = await this.aliveCards();
    const c = this.find(id);
    if (!ids.every((i) => alive.has(i))) throw unknownCardError();
    c.cardIds = [...ids];
    return this.view(c, alive);
  }

  async delete(id: CollectionId): Promise<void> {
    this.items.delete(id);
  }

  private find(id: CollectionId): Collection {
    const c = this.items.get(id);
    if (!c) throw new CollectionNotFoundError();
    return c;
  }

  private aliveCards = async () => new Set((await this.cards.list()).map((c) => c.id));

  /** 지워진 카드는 빼고 복사해서 돌려준다. */
  private view = (c: Collection, alive: Set<CardId>): Collection => ({ ...c, cardIds: c.cardIds.filter((i) => alive.has(i)) });
}
