import { CardNotFoundError, DuplicateCardError, type AnimeCard, type CardId, type CardPatch, type NewCardInput } from '../domain/card';
import type { CardRepository, Clock } from '../domain/card-repository';
import { systemClock } from '../domain/card-repository';
import { prepareCardPatch, prepareNewCard } from '../domain/card-rules';

import type { CardSnapshot } from './card-snapshot';

/**
 * 메모리에만 두는 구현. 앱을 끄면 사라진다.
 * 파일 저장소(JsonCardRepository)가 이것을 속에 두고 바뀔 때마다 파일에 적는다.
 * 화면 테스트의 가짜 저장소로도 쓴다.
 */
export class InMemoryCardRepository implements CardRepository {
  private cards = new Map<CardId, AnimeCard>();
  private nextId = 1;

  constructor(
    private readonly now: Clock = systemClock,
    snapshot?: CardSnapshot,
  ) {
    if (snapshot) this.restore(snapshot);
  }

  /** 지금 상태를 통째로 복사해 돌려준다. 파일 저장·백업용. */
  toSnapshot(): CardSnapshot {
    return { nextId: this.nextId, cards: [...this.cards.values()].map((c) => ({ ...c })) };
  }

  /** 상태를 통째로 바꾼다. 파일에서 읽은 내용이나 저장 실패 시 되돌리기용. */
  restore(snapshot: CardSnapshot): void {
    this.cards = new Map(snapshot.cards.map((c) => [c.id, { ...c }]));
    this.nextId = snapshot.nextId;
  }

  async create(raw: NewCardInput): Promise<AnimeCard> {
    const input = prepareNewCard(raw);
    if (input.sourceId) {
      for (const c of this.cards.values()) {
        if (c.source === input.source && c.sourceId === input.sourceId) throw new DuplicateCardError(c.id);
      }
    }
    const at = this.now();
    const card: AnimeCard = {
      titleEnglish: null,
      titleKorean: null,
      posterUrl: null,
      localPosterPath: null,
      year: null,
      season: null,
      episodes: null,
      synopsis: null,
      status: 'completed',
      rating: null,
      oneLineReview: null,
      watchedAt: null,
      ...input,
      id: this.nextId++,
      createdAt: at,
      updatedAt: at,
    };
    this.cards.set(card.id, card);
    return { ...card };
  }

  async get(id: CardId): Promise<AnimeCard | undefined> {
    const c = this.cards.get(id);
    return c && { ...c };
  }

  async list(): Promise<AnimeCard[]> {
    return [...this.cards.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
      .map((c) => ({ ...c }));
  }

  async update(id: CardId, raw: CardPatch): Promise<AnimeCard> {
    const patch = prepareCardPatch(raw);
    const current = this.cards.get(id);
    if (!current) throw new CardNotFoundError(id);
    // undefined 인 칸은 "안 바꿈"이다. 스프레드로 덮으면 기존 값이 undefined 로 지워진다.
    const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    const next: AnimeCard = { ...current, ...defined, updatedAt: this.now() };
    this.cards.set(id, next);
    return { ...next };
  }

  async delete(id: CardId): Promise<void> {
    this.cards.delete(id);
  }
}
