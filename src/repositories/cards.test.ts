/**
 * @jest-environment node
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { collectionItems, collections } from '@/db/schema';
import { openTestDb } from '@/test-utils/test-db';

import { CardValidationError, createCard, deleteCard, DuplicateCardError, getCard, listCards, updateCard } from './cards';

describe('cards repository', () => {
  let t: ReturnType<typeof openTestDb>;
  beforeEach(() => {
    t = openTestDb();
  });
  afterEach(() => t.close());

  it('직접 입력 카드를 만들고 기본값을 채운다', async () => {
    const card = await createCard(t.db, { titleOriginal: '  장송의 프리렌 ' });
    expect(card.id).toBeGreaterThan(0);
    expect(card.source).toBe('manual');
    expect(card.sourceId).toBeNull();
    expect(card.titleOriginal).toBe('장송의 프리렌');
    expect(card.status).toBe('completed');
    expect(card.rating).toBeNull();
    expect(card.createdAt).toBeInstanceOf(Date);
  });

  it('제목이 비어 있으면 거부한다', async () => {
    await expect(createCard(t.db, { titleOriginal: '   ' })).rejects.toBeInstanceOf(CardValidationError);
  });

  it.each([5.5, -0.5, 3.3, Number.NaN])('잘못된 별점 %p 를 거부한다', async (rating) => {
    await expect(createCard(t.db, { titleOriginal: 'x', rating })).rejects.toBeInstanceOf(CardValidationError);
  });

  it.each([0, 0.5, 4.5, 5])('0.5 단위 별점 %p 는 저장한다', async (rating) => {
    const card = await createCard(t.db, { titleOriginal: 'x', rating });
    expect(card.rating).toBe(rating);
  });

  it('없는 날짜를 거부한다', async () => {
    await expect(createCard(t.db, { titleOriginal: 'x', watchedAt: '2026-02-30' })).rejects.toBeInstanceOf(CardValidationError);
    await expect(createCard(t.db, { titleOriginal: 'x', watchedAt: '2026/02/01' })).rejects.toBeInstanceOf(CardValidationError);
  });

  it('같은 외부 작품(source, sourceId)은 두 번 만들지 않는다', async () => {
    const first = await createCard(t.db, { source: 'kitsu', sourceId: '46474', titleOriginal: 'Sousou no Frieren' });
    const err = await createCard(t.db, { source: 'kitsu', sourceId: '46474', titleOriginal: '중복' }).catch((e) => e);
    expect(err).toBeInstanceOf(DuplicateCardError);
    expect((err as DuplicateCardError).existingId).toBe(first.id);
    // 소스가 다르면 별개 작품으로 본다.
    await expect(createCard(t.db, { source: 'jikan', sourceId: '46474', titleOriginal: 'y' })).resolves.toBeTruthy();
  });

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

  it('직접 입력 카드는 같은 제목이어도 여러 장 만들 수 있다', async () => {
    await createCard(t.db, { titleOriginal: '같은 제목' });
    await createCard(t.db, { titleOriginal: '같은 제목' });
    expect(await listCards(t.db)).toHaveLength(2);
  });

  it('목록은 최근에 추가한 카드가 먼저 나온다', async () => {
    await createCard(t.db, { titleOriginal: 'old' }, new Date('2026-01-01'));
    await createCard(t.db, { titleOriginal: 'new' }, new Date('2026-06-01'));
    expect((await listCards(t.db)).map((c) => c.titleOriginal)).toEqual(['new', 'old']);
  });

  it('카드를 수정하면 바뀐 칸과 updatedAt만 바뀐다', async () => {
    const card = await createCard(t.db, { titleOriginal: 'Frieren' }, new Date('2026-01-01'));
    const updated = await updateCard(
      t.db,
      card.id,
      { rating: 4.5, oneLineReview: '여운이 길다', status: 'watching', titleKorean: '프리렌', watchedAt: '2026-12-01' },
      new Date('2026-12-23'),
    );
    expect(updated).toMatchObject({ rating: 4.5, oneLineReview: '여운이 길다', status: 'watching', titleKorean: '프리렌', titleOriginal: 'Frieren' });
    expect(updated.createdAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(updated.updatedAt.toISOString()).toBe('2026-12-23T00:00:00.000Z');
  });

  it('앞뒤 공백이 있는 날짜도 정리해서 받는다', async () => {
    const card = await createCard(t.db, { titleOriginal: 'x' });
    expect((await updateCard(t.db, card.id, { watchedAt: ' 2026-12-01 ' })).watchedAt).toBe('2026-12-01');
  });

  it('수정에서 빈 칸은 null로 지운다', async () => {
    const card = await createCard(t.db, { titleOriginal: 'x', oneLineReview: '메모' });
    expect((await updateCard(t.db, card.id, { oneLineReview: '  ' })).oneLineReview).toBeNull();
  });

  it('수정에서도 잘못된 값을 거부하고, 없는 카드는 에러', async () => {
    const card = await createCard(t.db, { titleOriginal: 'x' });
    await expect(updateCard(t.db, card.id, { rating: 6 })).rejects.toBeInstanceOf(CardValidationError);
    await expect(updateCard(t.db, card.id, { titleOriginal: '' })).rejects.toBeInstanceOf(CardValidationError);
    await expect(updateCard(t.db, 9999, { rating: 1 })).rejects.toBeInstanceOf(CardValidationError);
  });

  it('카드를 지우면 컬렉션 연결도 함께 지워진다', async () => {
    const card = await createCard(t.db, { titleOriginal: 'x' });
    const col = await t.db.insert(collections).values({ name: '올해 최고작', sortOrder: 0, createdAt: new Date() }).returning().get();
    await t.db.insert(collectionItems).values({ collectionId: col.id, cardId: card.id, sortOrder: 0 }).run();

    await deleteCard(t.db, card.id);

    expect(await getCard(t.db, card.id)).toBeUndefined();
    expect(await t.db.select().from(collectionItems).all()).toHaveLength(0);
    expect(await t.db.select().from(collections).all()).toHaveLength(1);
  });
});

describe('앱을 껐다 켜도 남아 있음', () => {
  it('파일 DB를 닫고 다시 열어도 카드가 그대로다', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anime-drawer-'));
    const file = path.join(dir, 'test.db');
    try {
      const first = openTestDb(file);
      const card = await createCard(first.db, { titleOriginal: '귀멸의 칼날', rating: 4 });
      first.close();

      // 다시 열 때 마이그레이션이 또 돌아도 데이터가 날아가지 않아야 한다.
      const second = openTestDb(file);
      expect(await getCard(second.db, card.id)).toMatchObject({ titleOriginal: '귀멸의 칼날', rating: 4 });
      second.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
