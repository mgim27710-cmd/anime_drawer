import type { Pool } from 'pg';

import type { CardId } from '../../../src/domain/card';
import type { UserId } from '../auth/auth-store';

import {
  CollectionNotFoundError,
  prepareCardIds,
  prepareName,
  unknownCardError,
  type Collection,
  type CollectionId,
  type CollectionRepository,
} from './collection';

const SELECT = `
  SELECT c.id, c.name, c.created_at AS "createdAt",
    ARRAY(SELECT cc.card_id FROM collection_cards cc WHERE cc.collection_id = c.id ORDER BY cc.position) AS "cardIds"
  FROM collections c`;

/** PostgreSQL 에 저장하는 구현. 받은 userId 의 컬렉션과 카드만 다룬다. */
export class PgCollectionRepository implements CollectionRepository {
  constructor(
    private readonly pool: Pool,
    private readonly userId: UserId,
  ) {}

  async list(): Promise<Collection[]> {
    const { rows } = await this.pool.query<Collection>(`${SELECT} WHERE c.user_id = $1 ORDER BY c.created_at DESC, c.id DESC`, [this.userId]);
    return rows;
  }

  async create(name: string): Promise<Collection> {
    const { rows } = await this.pool.query<Collection>(
      `INSERT INTO collections (user_id, name, created_at) VALUES ($1, $2, $3)
       RETURNING id, name, created_at AS "createdAt", '{}'::int[] AS "cardIds"`,
      [this.userId, prepareName(name), new Date()],
    );
    return rows[0]!;
  }

  async rename(id: CollectionId, name: string): Promise<Collection> {
    const { rowCount } = await this.pool.query('UPDATE collections SET name = $3 WHERE user_id = $1 AND id = $2', [this.userId, id, prepareName(name)]);
    if (!rowCount) throw new CollectionNotFoundError();
    return this.get(id);
  }

  async setCards(id: CollectionId, cardIds: CardId[]): Promise<Collection> {
    const ids = prepareCardIds(cardIds);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // 두 기기가 동시에 저장해도 내용이 섞이지 않게 컬렉션 줄을 잠근다.
      const owned = await client.query('SELECT 1 FROM collections WHERE user_id = $1 AND id = $2 FOR UPDATE', [this.userId, id]);
      if (!owned.rowCount) throw new CollectionNotFoundError();
      await client.query('DELETE FROM collection_cards WHERE collection_id = $1', [id]);
      // cards 와 합쳐서 넣으므로 내 카드만 들어간다. 다른 사람의 카드나 지워진 카드가 있으면 수가 모자란다.
      const added = await client.query(
        `INSERT INTO collection_cards (collection_id, card_id, position)
         SELECT $1, k.id, w.position
         FROM unnest($3::int[]) WITH ORDINALITY AS w (card_id, position)
         JOIN cards k ON k.id = w.card_id AND k.user_id = $2`,
        [id, this.userId, ids],
      );
      if (added.rowCount !== ids.length) throw unknownCardError();
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
    return this.get(id);
  }

  async delete(id: CollectionId): Promise<void> {
    await this.pool.query('DELETE FROM collections WHERE user_id = $1 AND id = $2', [this.userId, id]);
  }

  private async get(id: CollectionId): Promise<Collection> {
    const { rows } = await this.pool.query<Collection>(`${SELECT} WHERE c.user_id = $1 AND c.id = $2`, [this.userId, id]);
    if (!rows[0]) throw new CollectionNotFoundError();
    return rows[0];
  }
}
