package com.mgim27710cmd.anime_drawer.domain

import java.time.Instant
import java.time.LocalDate

/** 카드 도메인 모델. 저장 방식(서버, 메모리)과 화면을 모른다. [code] 는 서버와 주고받는 값. */
enum class CardSource(val code: String) { MANUAL("manual"), KITSU("kitsu"), JIKAN("jikan") }

enum class WatchStatus(val code: String) { WATCHING("watching"), COMPLETED("completed"), WISHLIST("wishlist") }

enum class Season(val code: String) { WINTER("winter"), SPRING("spring"), SUMMER("summer"), FALL("fall") }

data class AnimeCard(
    val id: Int,
    val source: CardSource,
    /** 직접 입력 카드는 외부 번호가 없어서 null. */
    val sourceId: String?,
    val titleOriginal: String,
    val titleEnglish: String?,
    val titleKorean: String?,
    val posterUrl: String?,
    val year: Int?,
    val season: Season?,
    val episodes: Int?,
    val synopsis: String?,
    val status: WatchStatus,
    /** 0~5, 0.5 단위. null 은 별점 없음(0점과 다르다). */
    val rating: Double?,
    val oneLineReview: String?,
    val watchedAt: LocalDate?,
    val createdAt: Instant,
    val updatedAt: Instant,
) {
    /** 한국어 > 영어 > 원제 중 비어 있지 않은 첫 번째. */
    val displayTitle: String
        get() = listOf(titleKorean, titleEnglish, titleOriginal).firstOrNull { !it.isNullOrBlank() }.orEmpty()
}

data class NewCard(
    val titleOriginal: String,
    val titleKorean: String? = null,
    val titleEnglish: String? = null,
    val source: CardSource = CardSource.MANUAL,
    val sourceId: String? = null,
    val posterUrl: String? = null,
    val year: Int? = null,
    val season: Season? = null,
    val episodes: Int? = null,
    val synopsis: String? = null,
)

/** 사용자가 고칠 수 있는 칸 전부. 출처는 만든 뒤 바꿀 수 없어서 여기에 없다. */
data class CardEdit(
    val titleOriginal: String,
    val titleKorean: String?,
    val status: WatchStatus,
    val rating: Double?,
    val oneLineReview: String?,
    val watchedAt: LocalDate?,
)

fun AnimeCard.toEdit() = CardEdit(titleOriginal, titleKorean, status, rating, oneLineReview, watchedAt)
