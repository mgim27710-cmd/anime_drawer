/**
 * @jest-environment node
 */
import { InMemoryCardRepository } from '../../../src/repositories/in-memory-card-repository';
import { PgCardRepository } from '../cards/pg-card-repository';
import { describeCollectionRepositoryContract } from '../test-support/collection-repository.contract';
import { createTestUser, describeDb, useTestPool } from '../test-support/test-db';

import { CollectionInputError, CollectionNotFoundError } from './collection';
import { InMemoryCollectionRepository } from './in-memory-collection-repository';
import { PgCollectionRepository } from './pg-collection-repository';

describeCollectionRepositoryContract('InMemoryCollectionRepository', async () => {
  const cards = new InMemoryCardRepository();
  return { cards, repo: new InMemoryCollectionRepository(cards) };
});

describeDb('PostgreSQL', () => {
  const db = useTestPool();
  const newUser = async () => {
    const userId = await createTestUser(db.pool);
    return { userId, cards: new PgCardRepository(db.pool, userId), repo: new PgCollectionRepository(db.pool, userId) };
  };

  describeCollectionRepositoryContract('PgCollectionRepository', newUser);

  it('다른 사용자의 컬렉션을 못 건드리고, 다른 사용자의 카드를 못 담는다', async () => {
    const alice = await newUser();
    const bob = await newUser();
    const card = await alice.cards.create({ titleOriginal: '앨리스 카드' });
    const mine = await alice.repo.create('앨리스');
    await expect(bob.repo.rename(mine.id, 'x')).rejects.toBeInstanceOf(CollectionNotFoundError);
    await expect(bob.repo.setCards(mine.id, [])).rejects.toBeInstanceOf(CollectionNotFoundError);
    await bob.repo.delete(mine.id);
    expect(await bob.repo.list()).toEqual([]);
    await expect(bob.repo.setCards((await bob.repo.create('밥')).id, [card.id])).rejects.toBeInstanceOf(CollectionInputError);
    expect(await alice.repo.list()).toHaveLength(1);
  });

  it('동시에 저장해도 한쪽 내용만 온전히 남는다', async () => {
    const { cards, repo } = await newUser();
    const ids: number[] = [];
    for (let i = 0; i < 4; i++) ids.push((await cards.create({ titleOriginal: 'x' })).id);
    const { id } = await repo.create('a');
    const orders = [ids, [...ids].reverse(), ids.slice(0, 2)];
    await Promise.all(orders.map((o) => repo.setCards(id, o)));
    expect(orders).toContainEqual((await repo.list())[0]!.cardIds);
  });

  it('사용자를 지우면 컬렉션도 지워진다', async () => {
    const { userId, repo } = await newUser();
    await repo.create('a');
    await db.pool.query('DELETE FROM users WHERE id = $1', [userId]);
    expect(await repo.list()).toEqual([]);
  });
});
