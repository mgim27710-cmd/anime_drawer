package com.mgim27710cmd.anime_drawer.data

import com.mgim27710cmd.anime_drawer.domain.*
import java.time.Instant

/** 테스트용 저장소. 앱을 끄면 사라진다. */
class InMemoryCardRepository(private val now: () -> Instant = Instant::now) : CardRepository {
    private val cards = linkedMapOf<Int, AnimeCard>()
    private var nextId = 1

    override suspend fun get(id: Int) = cards[id]

    override suspend fun list() = cards.values.sortedWith(compareByDescending(AnimeCard::createdAt).thenByDescending(AnimeCard::id))

    override suspend fun create(card: NewCard): AnimeCard {
        val c = CardRules.prepare(card)
        if (c.sourceId != null) {
            cards.values.find { it.source == c.source && it.sourceId == c.sourceId }?.let { throw DuplicateCardException(it.id) }
        }
        val at = now()
        return AnimeCard(
            id = nextId++, source = c.source, sourceId = c.sourceId,
            titleOriginal = c.titleOriginal, titleEnglish = c.titleEnglish, titleKorean = c.titleKorean,
            posterUrl = c.posterUrl, year = c.year, season = c.season, episodes = c.episodes, synopsis = c.synopsis,
            status = WatchStatus.COMPLETED, rating = null, oneLineReview = null, watchedAt = null,
            createdAt = at, updatedAt = at,
        ).also { cards[it.id] = it }
    }

    override suspend fun update(id: Int, edit: CardEdit): AnimeCard {
        val e = CardRules.prepare(edit)
        val current = cards[id] ?: throw CardNotFoundException()
        return current.copy(
            titleOriginal = e.titleOriginal, titleKorean = e.titleKorean, status = e.status,
            rating = e.rating, oneLineReview = e.oneLineReview, watchedAt = e.watchedAt, updatedAt = now(),
        ).also { cards[id] = it }
    }

    override suspend fun delete(id: Int) {
        cards.remove(id)
    }
}
