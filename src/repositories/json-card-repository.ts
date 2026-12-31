import type { AnimeCard, CardId, CardPatch, NewCardInput } from '@/domain/card';
import type { CardRepository, Clock } from '@/domain/card-repository';
import { systemClock } from '@/domain/card-repository';
import type { TextStore } from '@/storage/text-store';

import { parseSnapshot, serializeSnapshot } from './card-snapshot';
import { InMemoryCardRepository } from './in-memory-card-repository';

/**
 * 카드 전체를 JSON 하나로 저장하는 구현. DB 없이 Expo 기본 파일 모듈만 쓴다.
 * 읽기는 메모리에서, 쓰기는 메모리를 바꾼 뒤 파일에 통째로 적는다. 개인 서랍(카드 수백~수천 장)에 충분하다.
 *
 * - 쓰기는 한 번에 하나씩 차례로 처리한다(동시에 두 번 저장해도 내용이 섞이지 않게).
 * - 파일 저장에 실패하면 메모리도 바꾸기 전으로 되돌린다(화면과 파일이 어긋나지 않게).
 */
export class JsonCardRepository implements CardRepository {
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(
    private readonly store: TextStore,
    private readonly core: InMemoryCardRepository,
  ) {}

  static async open(store: TextStore, now: Clock = systemClock): Promise<JsonCardRepository> {
    const text = await store.read();
    const snapshot = text == null ? undefined : parseSnapshot(text);
    return new JsonCardRepository(store, new InMemoryCardRepository(now, snapshot));
  }

  get(id: CardId): Promise<AnimeCard | undefined> {
    return this.core.get(id);
  }

  list(): Promise<AnimeCard[]> {
    return this.core.list();
  }

  create(input: NewCardInput): Promise<AnimeCard> {
    return this.mutate(() => this.core.create(input));
  }

  update(id: CardId, patch: CardPatch): Promise<AnimeCard> {
    return this.mutate(() => this.core.update(id, patch));
  }

  delete(id: CardId): Promise<void> {
    return this.mutate(() => this.core.delete(id));
  }

  private mutate<T>(change: () => Promise<T>): Promise<T> {
    const run = async () => {
      const before = this.core.toSnapshot();
      const result = await change(); // 검증 실패면 여기서 던지고, 메모리도 파일도 안 바뀐다.
      try {
        await this.store.write(serializeSnapshot(this.core.toSnapshot()));
      } catch (e) {
        this.core.restore(before);
        throw e;
      }
      return result;
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }
}
