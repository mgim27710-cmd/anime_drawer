import type { AnimeCard, CardId, CardPatch, NewCardInput } from './card';

/**
 * 카드 저장소 계약. 화면은 이 인터페이스에만 의존하고, 실제 구현(SQLite, 서버 API 등)은
 * 앱 시작점(src/app/_layout.tsx)에서 골라 주입한다.
 *
 * 모든 구현이 지켜야 할 약속 (repositories/card-repository.contract.ts 에서 같은 테스트로 검사):
 * - create/update 는 domain/card-rules 로 정리·검증하고, 잘못된 값이면 CardValidationError.
 * - 같은 (source, sourceId) 외부 작품은 DuplicateCardError. 직접 입력 카드는 중복 허용.
 * - 없는 카드 update 는 CardNotFoundError, get 은 undefined, delete 는 조용히 넘어간다.
 * - list 는 최근에 만든 카드가 먼저.
 */
export interface CardReader {
  get(id: CardId): Promise<AnimeCard | undefined>;
  list(): Promise<AnimeCard[]>;
}

export interface CardWriter {
  create(input: NewCardInput): Promise<AnimeCard>;
  update(id: CardId, patch: CardPatch): Promise<AnimeCard>;
  delete(id: CardId): Promise<void>;
}

export interface CardRepository extends CardReader, CardWriter {}

/** 테스트에서 시간을 고정하려고 시계를 주입받는다. */
export type Clock = () => Date;
export const systemClock: Clock = () => new Date();
