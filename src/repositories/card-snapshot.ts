import { CARD_SOURCES, WATCH_STATUSES, type AnimeCard } from '../domain/card';

/**
 * 카드 전체를 파일 하나에 담는 형식. version 은 나중에 칸이 바뀌면 옛 파일을 고쳐 읽기 위한 번호다.
 * M4의 JSON 백업/복원과 서버 동기화도 이 형식을 그대로 쓸 수 있다.
 */
export const SNAPSHOT_VERSION = 1;

export type CardSnapshot = { nextId: number; cards: AnimeCard[] };

type StoredCard = Omit<AnimeCard, 'createdAt' | 'updatedAt'> & { createdAt: string; updatedAt: string };
type StoredFile = { version: number; nextId: number; cards: StoredCard[] };

export class CorruptCardFileError extends Error {
  constructor(reason: string) {
    super(`저장된 카드 파일을 읽을 수 없습니다: ${reason}`);
  }
}

export function serializeSnapshot(s: CardSnapshot): string {
  const file: StoredFile = {
    version: SNAPSHOT_VERSION,
    nextId: s.nextId,
    cards: s.cards.map((c) => ({ ...c, createdAt: c.createdAt.toISOString(), updatedAt: c.updatedAt.toISOString() })),
  };
  return JSON.stringify(file);
}

/** 잘못된 파일은 조용히 빈 서랍으로 덮어쓰지 않고 에러를 낸다. 덮어쓰면 카드가 전부 사라진다. */
export function parseSnapshot(text: string): CardSnapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new CorruptCardFileError('JSON 형식이 아닙니다.');
  }
  const file = raw as Partial<StoredFile>;
  if (typeof file !== 'object' || file === null) throw new CorruptCardFileError('형식이 다릅니다.');
  if (file.version !== SNAPSHOT_VERSION) throw new CorruptCardFileError(`모르는 버전 ${String(file.version)}`);
  if (!Number.isInteger(file.nextId) || !Array.isArray(file.cards)) throw new CorruptCardFileError('형식이 다릅니다.');

  const cards = file.cards.map((c, i): AnimeCard => {
    const createdAt = new Date(c.createdAt);
    const updatedAt = new Date(c.updatedAt);
    if (
      !Number.isInteger(c.id) ||
      typeof c.titleOriginal !== 'string' ||
      !CARD_SOURCES.includes(c.source) ||
      !WATCH_STATUSES.includes(c.status) ||
      Number.isNaN(createdAt.getTime()) ||
      Number.isNaN(updatedAt.getTime())
    ) {
      throw new CorruptCardFileError(`${i + 1}번째 카드가 잘못됐습니다.`);
    }
    return { ...c, createdAt, updatedAt };
  });
  const maxId = cards.reduce((m, c) => Math.max(m, c.id), 0);
  // nextId 가 기존 ID보다 작으면 새 카드가 옛 카드 ID를 재사용해 덮어쓴다.
  return { nextId: Math.max(file.nextId as number, maxId + 1), cards };
}
