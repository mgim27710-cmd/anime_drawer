/**
 * @jest-environment node
 */
import { describeCardRepositoryContract, lazyRepository } from '../../../src/repositories/card-repository.contract';
import { createTestUser, describeDb, useTestPool } from '../test-support/test-db';

import { PgCardRepository } from './pg-card-repository';

describeDb('PostgreSQL', () => {
  const db = useTestPool();

  // 앱의 메모리·파일 저장소와 똑같은 계약 테스트를 통과해야 한다(리스코프 교체 원칙).
  describeCardRepositoryContract('PgCardRepository', (now) => ({
    repo: lazyRepository(async () => new PgCardRepository(db.pool, await createTestUser(db.pool), now)),
  }));

  describe('PgCardRepository: 사용자별 분리와 DB 제약', () => {
    it('다른 사용자의 카드는 읽지도, 고치지도, 지우지도 못한다', async () => {
      const alice = new PgCardRepository(db.pool, await createTestUser(db.pool));
      const bob = new PgCardRepository(db.pool, await createTestUser(db.pool));
      const card = await alice.create({ titleOriginal: '앨리스 카드' });

      expect(await bob.get(card.id)).toBeUndefined();
      expect(await bob.list()).toEqual([]);
      await expect(bob.update(card.id, { rating: 1 })).rejects.toThrow('카드를 찾을 수 없습니다.');
      await bob.delete(card.id);
      expect((await alice.get(card.id))?.rating).toBeNull();
    });

    it('같은 외부 작품이라도 사용자가 다르면 각자 담을 수 있다', async () => {
      const a = new PgCardRepository(db.pool, await createTestUser(db.pool));
      const b = new PgCardRepository(db.pool, await createTestUser(db.pool));
      await a.create({ source: 'kitsu', sourceId: '46474', titleOriginal: 'Frieren' });
      await expect(b.create({ source: 'kitsu', sourceId: '46474', titleOriginal: 'Frieren' })).resolves.toBeTruthy();
    });

    it('같은 외부 작품을 동시에 여러 번 넣어도 한 장만 남는다', async () => {
      const repo = new PgCardRepository(db.pool, await createTestUser(db.pool));
      const results = await Promise.allSettled(Array.from({ length: 5 }, () => repo.create({ source: 'kitsu', sourceId: '1', titleOriginal: 'x' })));
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(await repo.list()).toHaveLength(1);
    });

    it('시청 완료일이 시간대 때문에 하루 밀리지 않는다', async () => {
      const repo = new PgCardRepository(db.pool, await createTestUser(db.pool));
      const card = await repo.create({ titleOriginal: 'x', watchedAt: '2026-01-01' });
      expect((await repo.get(card.id))?.watchedAt).toBe('2026-01-01');
    });

    it('DB 제약이 0.5 단위가 아닌 별점과 모르는 상태를 막는다 (앱 검사를 건너뛴 경우 대비)', async () => {
      const userId = await createTestUser(db.pool);
      const insert = (rating: number, status: string) =>
        db.pool.query("INSERT INTO cards (user_id, source, title_original, rating, status, created_at, updated_at) VALUES ($1, 'manual', 'a', $2, $3, now(), now())", [userId, rating, status]);
      await expect(insert(3.3, 'completed')).rejects.toThrow(/check/i);
      await expect(insert(3, 'unknown')).rejects.toThrow(/check/i);
    });

    it('사용자를 지우면 카드와 세션도 함께 지워진다', async () => {
      const userId = await createTestUser(db.pool);
      await new PgCardRepository(db.pool, userId).create({ titleOriginal: 'x' });
      await db.pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('\\x01', $1, now())", [userId]);
      await db.pool.query('DELETE FROM users WHERE id = $1', [userId]);
      const left = await db.pool.query('SELECT (SELECT count(*) FROM cards WHERE user_id = $1) + (SELECT count(*) FROM sessions WHERE user_id = $1) AS n', [userId]);
      expect(Number(left.rows[0].n)).toBe(0);
    });
  });
});
