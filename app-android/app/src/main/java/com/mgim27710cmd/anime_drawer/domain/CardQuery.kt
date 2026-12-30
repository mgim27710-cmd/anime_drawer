package com.mgim27710cmd.anime_drawer.domain

import java.text.Collator
import java.util.Locale

enum class CardSort { NEWEST, RATING, TITLE, WATCHED }

/** 카드 목록에서 무엇을 어떤 순서로 볼지. 화면과 저장소를 모르는 순수한 규칙이다. */
data class CardQuery(
    val text: String = "",
    val status: WatchStatus? = null,
    /** 이 점수 이상만. 별점이 없는 카드는 빠진다. */
    val minRating: Double? = null,
    val collectionId: Int? = null,
    val sort: CardSort = CardSort.NEWEST,
) {
    val isFiltering get() = text.isNotBlank() || status != null || minRating != null || collectionId != null

    /** [cards] 는 최근에 만든 순서로 받는다. */
    fun applyTo(cards: List<AnimeCard>, collections: List<CardCollection>): List<AnimeCard> {
        val needle = text.compact()
        val inCollection = collections.find { it.id == collectionId }?.cardIds?.toSet()
        val found = cards.filter { c ->
            (needle.isEmpty() || c.titles.any { needle in it.compact() }) &&
                (status == null || c.status == status) &&
                (minRating == null || (c.rating != null && c.rating >= minRating)) &&
                (inCollection == null || c.id in inCollection)
        }
        // 정렬은 안정적이라, 값이 같으면 최근 카드가 먼저 남는다.
        return when (sort) {
            CardSort.NEWEST -> found
            CardSort.RATING -> found.sortedByDescending { it.rating ?: -1.0 }
            CardSort.TITLE -> found.sortedWith(compareBy(Collator.getInstance(Locale.KOREAN), AnimeCard::displayTitle))
            CardSort.WATCHED -> found.sortedWith(compareByDescending(nullsFirst(), AnimeCard::watchedAt))
        }
    }

    private val AnimeCard.titles get() = listOfNotNull(titleKorean, titleEnglish, titleOriginal)

    /** 띄어쓰기와 대소문자가 달라도 찾게 한다. */
    private fun String.compact() = filterNot(Char::isWhitespace).lowercase()
}
