import { createContext, useContext, type ReactNode } from 'react';

import type { CardReader, CardRepository, CardWriter } from '@/domain/card-repository';

/**
 * 화면이 저장소 구현을 직접 만들지 않고 받아 쓰게 하는 통로(의존 관계 역전).
 * 어떤 구현을 넣을지는 앱 시작점(src/app/_layout.tsx)만 안다.
 */
const CardRepositoryContext = createContext<CardRepository | null>(null);

export function RepositoryProvider({ cards, children }: { cards: CardRepository; children: ReactNode }) {
  return <CardRepositoryContext.Provider value={cards}>{children}</CardRepositoryContext.Provider>;
}

function useCards(): CardRepository {
  const repo = useContext(CardRepositoryContext);
  if (!repo) throw new Error('RepositoryProvider 바깥에서 카드 저장소를 썼습니다.');
  return repo;
}

/** 읽기만 하는 화면용. */
export const useCardReader = (): CardReader => useCards();
/** 쓰기만 하는 화면용. */
export const useCardWriter = (): CardWriter => useCards();
/** 읽고 쓰는 화면용. */
export const useCardRepository = (): CardRepository => useCards();
