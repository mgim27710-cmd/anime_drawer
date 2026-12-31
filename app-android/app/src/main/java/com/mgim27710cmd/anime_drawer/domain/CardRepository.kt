package com.mgim27710cmd.anime_drawer.domain

/**
 * 카드 저장소 계약. 모든 구현은 CardRepositoryContract 테스트를 통과해야 한다.
 * - 잘못된 값이면 [CardValidationException]
 * - 같은 외부 작품을 또 담으면 [DuplicateCardException] (직접 입력 카드는 겹쳐도 된다)
 * - 없는 카드: get 은 null, update 는 [CardNotFoundException], delete 는 조용히 넘어간다
 * - list 는 최근에 만든 카드가 먼저
 */
interface CardReader {
    suspend fun get(id: Int): AnimeCard?
    suspend fun list(): List<AnimeCard>
}

interface CardWriter {
    suspend fun create(card: NewCard): AnimeCard
    suspend fun update(id: Int, edit: CardEdit): AnimeCard
    suspend fun delete(id: Int)
}

interface CardRepository : CardReader, CardWriter
