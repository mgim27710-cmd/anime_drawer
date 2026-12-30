package com.mgim27710cmd.anime_drawer.domain

/** 이름을 붙인 카드 묶음. [cardIds] 는 사용자가 정한 순서다. */
data class CardCollection(val id: Int, val name: String, val cardIds: List<Int>) {
    /** 담긴 카드를 순서대로. 그 사이 지워진 카드는 뺀다. */
    fun cardsFrom(all: List<AnimeCard>): List<AnimeCard> {
        val byId = all.associateBy(AnimeCard::id)
        return cardIds.mapNotNull(byId::get)
    }

    companion object {
        const val MAX_NAME = 50
    }
}

/**
 * 컬렉션 저장소 계약. 모든 구현은 CollectionRepositoryContract 테스트를 통과해야 한다.
 * - 이름이나 카드 목록이 잘못되면 [CardValidationException], 없는 컬렉션은 [CollectionNotFoundException]
 * - 컬렉션을 지워도 카드는 남고, 카드를 지우면 컬렉션에서도 빠진다
 * - list 는 최근에 만든 것이 먼저
 */
interface CollectionReader {
    suspend fun list(): List<CardCollection>
}

interface CollectionWriter {
    suspend fun create(name: String): CardCollection
    suspend fun rename(id: Int, name: String): CardCollection
    /** 담긴 카드와 순서를 통째로 바꾼다. */
    suspend fun setCards(id: Int, cardIds: List<Int>): CardCollection
    suspend fun delete(id: Int)
}

interface CollectionRepository : CollectionReader, CollectionWriter

class CollectionNotFoundException : AppException("컬렉션을 찾을 수 없어요.")
