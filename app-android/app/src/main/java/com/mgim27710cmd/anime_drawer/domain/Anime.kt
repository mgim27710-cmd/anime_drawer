package com.mgim27710cmd.anime_drawer.domain

/** 검색으로 찾은 작품. 아직 내 카드가 아니다. */
data class Anime(
    val source: CardSource,
    val sourceId: String,
    val titleOriginal: String,
    val titleEnglish: String?,
    val titleKorean: String?,
    val posterUrl: String?,
    val year: Int?,
    val season: Season?,
    val episodes: Int?,
    val synopsis: String?,
) {
    fun toNewCard() = NewCard(
        titleOriginal = titleOriginal, titleKorean = titleKorean, titleEnglish = titleEnglish,
        source = source, sourceId = sourceId, posterUrl = posterUrl,
        year = year, season = season, episodes = episodes, synopsis = synopsis,
    )
}

/** 작품 정보 검색. 어느 출처(Kitsu 등)에서 찾는지는 서버만 안다. 못 찾으면 빈 목록. */
interface AnimeRepository {
    suspend fun search(query: String): List<Anime>
}
