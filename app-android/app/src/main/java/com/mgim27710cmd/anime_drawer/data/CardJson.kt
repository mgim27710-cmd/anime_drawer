package com.mgim27710cmd.anime_drawer.data

import com.mgim27710cmd.anime_drawer.domain.*
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate

/** 서버 JSON 과 도메인 모델 사이의 변환. JSON 칸 이름은 이 파일만 안다. */
internal fun JSONObject.toCard() = AnimeCard(
    id = getInt("id"),
    source = getString("source").let { code -> CardSource.entries.first { it.code == code } },
    sourceId = text("sourceId"),
    titleOriginal = getString("titleOriginal"),
    titleEnglish = text("titleEnglish"),
    titleKorean = text("titleKorean"),
    posterUrl = text("posterUrl"),
    year = if (isNull("year")) null else getInt("year"),
    season = season(),
    episodes = if (isNull("episodes")) null else getInt("episodes"),
    synopsis = text("synopsis"),
    status = getString("status").let { code -> WatchStatus.entries.first { it.code == code } },
    rating = if (isNull("rating")) null else getDouble("rating"),
    oneLineReview = text("oneLineReview"),
    watchedAt = text("watchedAt")?.let(LocalDate::parse),
    createdAt = Instant.parse(getString("createdAt")),
    updatedAt = Instant.parse(getString("updatedAt")),
)

internal fun JSONObject.toAnime() = Anime(
    source = getString("source").let { code -> CardSource.entries.first { it.code == code } },
    sourceId = getString("sourceId"),
    titleOriginal = getString("titleOriginal"),
    titleEnglish = text("titleEnglish"),
    titleKorean = text("titleKorean"),
    posterUrl = text("posterUrl"),
    year = if (isNull("year")) null else getInt("year"),
    season = season(),
    episodes = if (isNull("episodes")) null else getInt("episodes"),
    synopsis = text("synopsis"),
)

internal fun JSONObject.toCollection(): CardCollection {
    val ids = getJSONArray("cardIds")
    return CardCollection(getInt("id"), getString("name"), List(ids.length(), ids::getInt))
}

internal fun NewCard.toJson() = JSONObject()
    .put("source", source.code)
    .putNullable("sourceId", sourceId)
    .put("titleOriginal", titleOriginal)
    .putNullable("titleEnglish", titleEnglish)
    .putNullable("titleKorean", titleKorean)
    .putNullable("posterUrl", posterUrl)
    .putNullable("year", year)
    .putNullable("season", season?.code)
    .putNullable("episodes", episodes)
    .putNullable("synopsis", synopsis)

internal fun CardEdit.toJson() = JSONObject()
    .put("titleOriginal", titleOriginal)
    .putNullable("titleKorean", titleKorean)
    .put("status", status.code)
    .putNullable("rating", rating)
    .putNullable("oneLineReview", oneLineReview)
    .putNullable("watchedAt", watchedAt?.toString())

/** 서버의 season 은 자유 글자 칸이라, 모르는 값이면 오류 대신 비워 둔다. */
private fun JSONObject.season(): Season? = text("season")?.let { code -> Season.entries.find { it.code == code } }

private fun JSONObject.text(key: String): String? = if (isNull(key)) null else getString(key)

/** JSONObject 는 null 을 넣으면 칸을 지워 버린다. 서버에 "비움"을 알리려면 NULL 을 넣어야 한다. */
private fun JSONObject.putNullable(key: String, value: Any?): JSONObject = put(key, value ?: JSONObject.NULL)
