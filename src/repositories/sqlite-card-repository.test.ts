/**
 * @jest-environment node
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { collectionItems, collections } from '@/db/schema';
import { openTestDb } from '@/test-utils/test-db';

import { describeCardRepositoryContract } from './card-repository.contract';
import { SqliteCardRepository } from './sqlite-card-repository';

describeCardRepositoryContract('SqliteCardRepository', (now) => {
  const t = openTestDb();
  return { repo: new SqliteCardRepository(t.db, now), close: t.close };
});

/** 아래는 SQLite 구현에만 있는 보증(DB 제약, 외래키, 파일 저장). */
describe('SqliteCardRepository: DB 수준 보증', () => {
  let t: ReturnType<typeof openTestDb>;
  let repo: SqliteCardRepository;
  beforeEach(() => {
    t = openTestDb();
    repo = new SqliteCardRepository(t.db);
  });
  afterEach(() => t.close());

  it('DB 제약도 중복을 막는다 (앱 검사를 건너뛴 경우 대비)', () => {
    const now = Date.now();
    const insert = t.sqlite.prepare(
      "INSERT INTO anime_cards (source, source_id, title_original, created_at, updated_at) VALUES ('kitsu', '1', 'a', ?, ?)",
    );
    insert.run(now, now);
    expect(() => insert.run(now, now)).toThrow(/UNIQUE/);
  });

  it('DB 제약이 0.5 단위가 아닌 별점을 막는다', () => {
    const now = Date.now();
    expect(() =>
      t.sqlite
        .prepare("INSERT INTO anime_cards (source, title_original, rating, created_at, updated_at) VALUES ('manual', 'a', 3.3, ?, ?)")
        .run(now, now),
    ).toThrow(/CHECK/);
  });

  it('카드를 지우면 컬렉션 연결도 함께 지워진다', async () => {
    const card = await repo.create({ titleOriginal: 'x' });
    const col = await t.db.insert(collections).values({ name: '올해 최고작', sortOrder: 0, createdAt: new Date() }).returning().get();
    await t.db.insert(collectionItems).values({ collectionId: col.id, cardId: card.id, sortOrder: 0 }).run();

    await repo.delete(card.id);

    expect(await repo.get(card.id)).toBeUndefined();
    expect(await t.db.select().from(collectionItems).all()).toHaveLength(0);
    expect(await t.db.select().from(collections).all()).toHaveLength(1);
  });

  it('파일 DB를 닫고 다시 열어도 카드가 그대로다 (앱을 껐다 켜기)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anime-drawer-'));
    const file = path.join(dir, 'test.db');
    try {
      const first = openTestDb(file);
      const card = await new SqliteCardRepository(first.db).create({ titleOriginal: '귀멸의 칼날', rating: 4 });
      first.close();

      // 다시 열 때 마이그레이션이 또 돌아도 데이터가 날아가지 않아야 한다.
      const second = openTestDb(file);
      expect(await new SqliteCardRepository(second.db).get(card.id)).toMatchObject({ titleOriginal: '귀멸의 칼날', rating: 4 });
      second.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
