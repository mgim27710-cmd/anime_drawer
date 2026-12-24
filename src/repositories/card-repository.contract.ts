import { CardNotFoundError, CardValidationError, DuplicateCardError } from '@/domain/card';
import type { CardRepository } from '@/domain/card-repository';

export type ContractSubject = { repo: CardRepository; close?: () => void };

/** 비동기로 열어야 하는 저장소(파일, DB)를 계약 테스트에 넘기려고, 처음 쓸 때 여는 껍데기로 감싼다. */
export function lazyRepository(open: () => Promise<CardRepository>): CardRepository {
  let repo: Promise<CardRepository> | undefined;
  const r = () => (repo ??= open());
  return {
    get: async (id) => (await r()).get(id),
    list: async () => (await r()).list(),
    create: async (i) => (await r()).create(i),
    update: async (id, p) => (await r()).update(id, p),
    delete: async (id) => (await r()).delete(id),
  };
}

/**
 * 모든 CardRepository 구현이 통과해야 하는 공통 테스트(리스코프 교체 원칙 검사).
 * 메모리·JSON 파일(앱), PostgreSQL(서버) 구현이 모두 통과한다. 새 구현(예: 서버 API)을 만들면 이 함수를 한 번 불러 같은 약속을 지키는지 확인한다.
 * make 는 시계를 받는다: 테스트가 clock.set() 으로 "지금"을 정한다.
 */
export function describeCardRepositoryContract(name: string, make: (now: () => Date) => ContractSubject) {
  describe(`${name}: CardRepository 계약`, () => {
    let current: Date;
    let s: ContractSubject;
    const at = (iso: string) => {
      current = new Date(iso);
    };
    beforeEach(() => {
      current = new Date('2026-12-24T00:00:00Z');
      s = make(() => current);
    });
    afterEach(() => s.close?.());

    it('직접 입력 카드를 만들고 기본값을 채운다', async () => {
      const card = await s.repo.create({ titleOriginal: '  장송의 프리렌 ' });
      expect(card.id).toBeGreaterThan(0);
      expect(card).toMatchObject({ source: 'manual', sourceId: null, titleOriginal: '장송의 프리렌', status: 'completed', rating: null, titleKorean: null });
      expect(card.createdAt).toBeInstanceOf(Date);
    });

    it('직접 입력 카드는 sourceId를 줘도 무시한다', async () => {
      expect((await s.repo.create({ titleOriginal: 'x', sourceId: '1' })).sourceId).toBeNull();
    });

    it('외부 작품은 sourceId가 있어야 한다', async () => {
      await expect(s.repo.create({ titleOriginal: 'x', source: 'kitsu' })).rejects.toBeInstanceOf(CardValidationError);
    });

    it('제목이 비어 있으면 거부한다', async () => {
      await expect(s.repo.create({ titleOriginal: '   ' })).rejects.toBeInstanceOf(CardValidationError);
    });

    it.each([5.5, -0.5, 3.3, Number.NaN])('잘못된 별점 %p 를 거부한다', async (rating) => {
      await expect(s.repo.create({ titleOriginal: 'x', rating })).rejects.toBeInstanceOf(CardValidationError);
    });

    it.each([0, 0.5, 4.5, 5])('0.5 단위 별점 %p 는 저장한다', async (rating) => {
      expect((await s.repo.create({ titleOriginal: 'x', rating })).rating).toBe(rating);
    });

    it('없는 날짜를 거부한다', async () => {
      await expect(s.repo.create({ titleOriginal: 'x', watchedAt: '2026-02-30' })).rejects.toBeInstanceOf(CardValidationError);
      await expect(s.repo.create({ titleOriginal: 'x', watchedAt: '2026/02/01' })).rejects.toBeInstanceOf(CardValidationError);
    });

    it('같은 외부 작품(source, sourceId)은 두 번 만들지 않는다', async () => {
      const first = await s.repo.create({ source: 'kitsu', sourceId: '46474', titleOriginal: 'Sousou no Frieren' });
      const err = await s.repo.create({ source: 'kitsu', sourceId: '46474', titleOriginal: '중복' }).catch((e) => e);
      expect(err).toBeInstanceOf(DuplicateCardError);
      expect((err as DuplicateCardError).existingId).toBe(first.id);
      // 소스가 다르면 별개 작품으로 본다.
      await expect(s.repo.create({ source: 'jikan', sourceId: '46474', titleOriginal: 'y' })).resolves.toBeTruthy();
    });

    it('직접 입력 카드는 같은 제목이어도 여러 장 만들 수 있다', async () => {
      await s.repo.create({ titleOriginal: '같은 제목' });
      await s.repo.create({ titleOriginal: '같은 제목' });
      expect(await s.repo.list()).toHaveLength(2);
    });

    it('목록은 최근에 추가한 카드가 먼저 나온다', async () => {
      at('2026-01-01');
      await s.repo.create({ titleOriginal: 'old' });
      at('2026-06-01');
      await s.repo.create({ titleOriginal: 'new' });
      expect((await s.repo.list()).map((c) => c.titleOriginal)).toEqual(['new', 'old']);
    });

    it('카드를 수정하면 바뀐 칸과 updatedAt만 바뀐다', async () => {
      at('2026-01-01');
      const card = await s.repo.create({ titleOriginal: 'Frieren', synopsis: '마법사' });
      at('2026-12-23');
      const updated = await s.repo.update(card.id, { rating: 4.5, oneLineReview: '여운이 길다', status: 'watching', titleKorean: '프리렌', watchedAt: '2026-12-01' });
      expect(updated).toMatchObject({ rating: 4.5, oneLineReview: '여운이 길다', status: 'watching', titleKorean: '프리렌', titleOriginal: 'Frieren', synopsis: '마법사' });
      expect(updated.createdAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
      expect(updated.updatedAt.toISOString()).toBe('2026-12-23T00:00:00.000Z');
      expect(await s.repo.get(card.id)).toEqual(updated);
    });

    it('수정으로 출처는 바꿀 수 없다', async () => {
      const card = await s.repo.create({ source: 'kitsu', sourceId: '1', titleOriginal: 'x' });
      const updated = await s.repo.update(card.id, { source: 'manual', sourceId: null } as never);
      expect(updated).toMatchObject({ source: 'kitsu', sourceId: '1' });
    });

    it('앞뒤 공백이 있는 날짜도 정리해서 받는다', async () => {
      const card = await s.repo.create({ titleOriginal: 'x' });
      expect((await s.repo.update(card.id, { watchedAt: ' 2026-12-01 ' })).watchedAt).toBe('2026-12-01');
    });

    it('수정에서 빈 칸은 null로 지운다', async () => {
      const card = await s.repo.create({ titleOriginal: 'x', oneLineReview: '메모' });
      expect((await s.repo.update(card.id, { oneLineReview: '  ' })).oneLineReview).toBeNull();
    });

    it('수정에서도 잘못된 값을 거부하고, 없는 카드는 CardNotFoundError', async () => {
      const card = await s.repo.create({ titleOriginal: 'x' });
      await expect(s.repo.update(card.id, { rating: 6 })).rejects.toBeInstanceOf(CardValidationError);
      await expect(s.repo.update(card.id, { titleOriginal: '' })).rejects.toBeInstanceOf(CardValidationError);
      await expect(s.repo.update(9999, { rating: 1 })).rejects.toBeInstanceOf(CardNotFoundError);
    });

    it('돌려준 카드를 고쳐도 저장된 값은 그대로다', async () => {
      const card = await s.repo.create({ titleOriginal: 'x' });
      card.titleOriginal = '몰래 바꿈';
      expect((await s.repo.get(card.id))?.titleOriginal).toBe('x');
    });

    it('카드를 지우면 조회되지 않고, 없는 카드를 지워도 에러가 없다', async () => {
      const card = await s.repo.create({ titleOriginal: 'x' });
      await s.repo.delete(card.id);
      expect(await s.repo.get(card.id)).toBeUndefined();
      expect(await s.repo.list()).toHaveLength(0);
      await expect(s.repo.delete(card.id)).resolves.toBeUndefined();
    });
  });
}
