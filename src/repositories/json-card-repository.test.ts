import { MemoryTextStore, type TextStore } from '@/storage/text-store';

import { describeCardRepositoryContract } from './card-repository.contract';
import { CorruptCardFileError } from './card-snapshot';
import { JsonCardRepository } from './json-card-repository';

/** open() 이 비동기라, 계약 테스트에는 파일 없이 바로 쓸 수 있는 새 저장소를 넘기려고 감싼다. */
describeCardRepositoryContract('JsonCardRepository', (now) => {
  const store = new MemoryTextStore();
  let repo: Promise<JsonCardRepository> | undefined;
  const lazy = () => (repo ??= JsonCardRepository.open(store, now));
  return {
    repo: {
      get: async (id) => (await lazy()).get(id),
      list: async () => (await lazy()).list(),
      create: async (i) => (await lazy()).create(i),
      update: async (id, p) => (await lazy()).update(id, p),
      delete: async (id) => (await lazy()).delete(id),
    },
  };
});

describe('JsonCardRepository: 파일 저장', () => {
  it('저장소를 다시 열어도 카드가 그대로다 (앱을 껐다 켜기)', async () => {
    const store = new MemoryTextStore();
    const first = await JsonCardRepository.open(store);
    const a = await first.create({ titleOriginal: '귀멸의 칼날', rating: 4 });
    await first.update(a.id, { oneLineReview: '작화 최고', watchedAt: '2026-12-01' });

    const second = await JsonCardRepository.open(store);
    const loaded = await second.get(a.id);
    expect(loaded).toEqual(await first.get(a.id));
    expect(loaded?.createdAt).toBeInstanceOf(Date);
  });

  it('지운 카드의 ID를 다시 열어도 재사용하지 않는다', async () => {
    const store = new MemoryTextStore();
    const first = await JsonCardRepository.open(store);
    await first.create({ titleOriginal: 'a' });
    const b = await first.create({ titleOriginal: 'b' });
    await first.delete(b.id);

    const second = await JsonCardRepository.open(store);
    expect((await second.create({ titleOriginal: 'c' })).id).toBe(b.id + 1);
  });

  it('검증에 실패하면 파일에 쓰지 않는다', async () => {
    const store = new MemoryTextStore();
    const repo = await JsonCardRepository.open(store);
    await expect(repo.create({ titleOriginal: '' })).rejects.toThrow();
    expect(store.text).toBeNull();
  });

  it('파일 저장에 실패하면 메모리도 되돌리고, 그 뒤 저장은 정상 동작한다', async () => {
    let fail = false;
    const inner = new MemoryTextStore();
    const flaky: TextStore = {
      read: () => inner.read(),
      write: async (t) => {
        if (fail) throw new Error('디스크 가득 참');
        await inner.write(t);
      },
    };
    const repo = await JsonCardRepository.open(flaky);
    const a = await repo.create({ titleOriginal: 'a' });

    fail = true;
    await expect(repo.create({ titleOriginal: 'b' })).rejects.toThrow('디스크 가득 참');
    await expect(repo.update(a.id, { rating: 5 })).rejects.toThrow();
    expect((await repo.list()).map((c) => c.titleOriginal)).toEqual(['a']);
    expect((await repo.get(a.id))?.rating).toBeNull();

    fail = false;
    await repo.create({ titleOriginal: 'c' });
    const reopened = await JsonCardRepository.open(inner);
    expect((await reopened.list()).map((c) => c.titleOriginal).sort()).toEqual(['a', 'c']);
  });

  it('동시에 여러 번 저장해도 하나도 빠지지 않는다', async () => {
    const store = new MemoryTextStore();
    const repo = await JsonCardRepository.open(store);
    await Promise.all(Array.from({ length: 20 }, (_, i) => repo.create({ titleOriginal: `c${i}` })));
    expect(await (await JsonCardRepository.open(store)).list()).toHaveLength(20);
  });

  it('깨진 파일은 빈 서랍으로 덮어쓰지 않고 에러를 낸다', async () => {
    for (const text of ['{', '{"version":99,"nextId":1,"cards":[]}', '{"version":1,"nextId":1,"cards":[{"id":"x"}]}']) {
      const store = new MemoryTextStore(text);
      await expect(JsonCardRepository.open(store)).rejects.toBeInstanceOf(CorruptCardFileError);
      expect(store.text).toBe(text);
    }
  });

  it('nextId가 기존 ID보다 작게 저장돼 있어도 ID가 겹치지 않는다', async () => {
    const store = new MemoryTextStore();
    const repo = await JsonCardRepository.open(store);
    await repo.create({ titleOriginal: 'a' });
    const file = JSON.parse(store.text!);
    file.nextId = 1;
    store.text = JSON.stringify(file);

    const reopened = await JsonCardRepository.open(store);
    await reopened.create({ titleOriginal: 'b' });
    expect(await reopened.list()).toHaveLength(2);
  });
});
