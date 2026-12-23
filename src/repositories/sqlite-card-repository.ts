import { and, desc, eq } from 'drizzle-orm';

import { animeCards } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { CardNotFoundError, DuplicateCardError, type AnimeCard, type CardId, type CardPatch, type NewCardInput } from '@/domain/card';
import type { CardRepository, Clock } from '@/domain/card-repository';
import { systemClock } from '@/domain/card-repository';
import { prepareCardPatch, prepareNewCard } from '@/domain/card-rules';

// DB 행 타입이 도메인 타입과 어긋나면 여기서 컴파일 에러가 난다.
type Row = typeof animeCards.$inferSelect;
const _rowIsCard: (r: Row) => AnimeCard = (r) => r;
void _rowIsCard;

/** 폰 안 SQLite(expo-sqlite + Drizzle)에 카드를 저장하는 구현. */
export class SqliteCardRepository implements CardRepository {
  constructor(
    private readonly db: AppDb,
    private readonly now: Clock = systemClock,
  ) {}

  async create(raw: NewCardInput): Promise<AnimeCard> {
    const input = prepareNewCard(raw);

    // UNIQUE 위반 에러 문구는 드라이버마다 달라서, 먼저 조회해 사람이 읽을 수 있는 에러로 바꾼다.
    if (input.sourceId) {
      const existing = await this.db
        .select({ id: animeCards.id })
        .from(animeCards)
        .where(and(eq(animeCards.source, input.source), eq(animeCards.sourceId, input.sourceId)))
        .get();
      if (existing) throw new DuplicateCardError(existing.id);
    }

    const at = this.now();
    return this.db
      .insert(animeCards)
      .values({ ...input, createdAt: at, updatedAt: at })
      .returning()
      .get();
  }

  async get(id: CardId): Promise<AnimeCard | undefined> {
    return this.db.select().from(animeCards).where(eq(animeCards.id, id)).get();
  }

  async list(): Promise<AnimeCard[]> {
    return this.db.select().from(animeCards).orderBy(desc(animeCards.createdAt), desc(animeCards.id)).all();
  }

  async update(id: CardId, raw: CardPatch): Promise<AnimeCard> {
    const patch = prepareCardPatch(raw);
    const updated = await this.db
      .update(animeCards)
      .set({ ...patch, updatedAt: this.now() })
      .where(eq(animeCards.id, id))
      .returning()
      .get();
    if (!updated) throw new CardNotFoundError(id);
    return updated;
  }

  async delete(id: CardId): Promise<void> {
    await this.db.delete(animeCards).where(eq(animeCards.id, id)).run();
  }
}
