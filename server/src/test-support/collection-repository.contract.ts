import type { CardRepository } from '../../../src/domain/card-repository';
import { CollectionInputError, CollectionNotFoundError, type CollectionRepository } from '../collections/collection';

/** 모든 CollectionRepository 구현이 통과해야 하는 공통 테스트. cards 는 같은 사용자의 카드 저장소다. */
export function describeCollectionRepositoryContract(name: string, make: () => Promise<{ repo: CollectionRepository; cards: CardRepository }>) {
  describe(`${name}: CollectionRepository 계약`, () => {
    let repo: CollectionRepository;
    let cards: CardRepository;
    beforeEach(async () => ({ repo, cards } = await make()));
    const addCards = async (n: number) => {
      const ids: number[] = [];
      for (let i = 0; i < n; i++) ids.push((await cards.create({ titleOriginal: `카드 ${i}` })).id);
      return ids;
    };

    it('만들면 비어 있고, 최근 것이 먼저 나온다', async () => {
      const a = await repo.create('  올해 최고작 ');
      expect(a).toMatchObject({ name: '올해 최고작', cardIds: [] });
      expect(a.createdAt).toBeInstanceOf(Date);
      const b = await repo.create('인생 애니');
      expect(await repo.list()).toEqual([b, a]);
    });

    it('담은 순서를 지키고, 순서 바꾸기와 빼기가 된다', async () => {
      const [x, y, z] = await addCards(3);
      const { id } = await repo.create('a');
      expect((await repo.setCards(id, [z!, x!, y!])).cardIds).toEqual([z, x, y]);
      expect((await repo.setCards(id, [y!, z!])).cardIds).toEqual([y, z]);
      expect((await repo.list())[0]!.cardIds).toEqual([y, z]);
      expect((await repo.setCards(id, [])).cardIds).toEqual([]);
    });

    it('카드 하나를 여러 컬렉션에 담을 수 있다', async () => {
      const ids = await addCards(1);
      for (const n of ['a', 'b']) await repo.setCards((await repo.create(n)).id, ids);
      expect((await repo.list()).map((c) => c.cardIds)).toEqual([ids, ids]);
    });

    it('카드를 지우면 컬렉션에서도 빠지고, 컬렉션을 지워도 카드는 남는다', async () => {
      const [x, y] = await addCards(2);
      const { id } = await repo.create('a');
      await repo.setCards(id, [x!, y!]);
      await cards.delete(x!);
      expect((await repo.list())[0]!.cardIds).toEqual([y]);
      await repo.delete(id);
      await repo.delete(id);
      expect(await repo.list()).toEqual([]);
      expect(await cards.list()).toHaveLength(1);
    });

    it('이름을 바꿔도 카드는 그대로다', async () => {
      const ids = await addCards(2);
      const { id } = await repo.create('a');
      await repo.setCards(id, ids);
      expect(await repo.rename(id, ' b ')).toMatchObject({ id, name: 'b', cardIds: ids });
    });

    it('잘못된 이름과 카드 목록을 거부하고, 원래 내용은 그대로 둔다', async () => {
      const ids = await addCards(1);
      const { id } = await repo.create('a');
      await repo.setCards(id, ids);
      for (const bad of ['  ', 'x'.repeat(51)]) {
        await expect(repo.create(bad)).rejects.toBeInstanceOf(CollectionInputError);
        await expect(repo.rename(id, bad)).rejects.toBeInstanceOf(CollectionInputError);
      }
      for (const bad of [[ids[0]!, ids[0]!], [ids[0]!, 2_000_000_000], [1.5]]) {
        await expect(repo.setCards(id, bad)).rejects.toBeInstanceOf(CollectionInputError);
      }
      expect(await repo.list()).toEqual([expect.objectContaining({ name: 'a', cardIds: ids })]);
    });

    it('없는 컬렉션은 CollectionNotFoundError', async () => {
      await expect(repo.rename(2_000_000_000, 'a')).rejects.toBeInstanceOf(CollectionNotFoundError);
      await expect(repo.setCards(2_000_000_000, [])).rejects.toBeInstanceOf(CollectionNotFoundError);
    });
  });
}
