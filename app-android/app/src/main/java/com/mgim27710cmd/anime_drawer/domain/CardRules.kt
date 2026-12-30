package com.mgim27710cmd.anime_drawer.domain

/** 저장 방식과 무관한 카드 규칙. 서버가 다시 확인하지만, 보내기 전에 걸러서 바로 알려 준다. */
object CardRules {
    fun prepare(card: NewCard): NewCard {
        val sourceId = if (card.source == CardSource.MANUAL) null else card.sourceId.clean()
        if (card.source != CardSource.MANUAL && sourceId == null) throw CardValidationException("외부 작품은 작품 번호가 필요해요.")
        return card.copy(
            titleOriginal = title(card.titleOriginal),
            titleKorean = card.titleKorean.clean(),
            titleEnglish = card.titleEnglish.clean(),
            sourceId = sourceId,
            posterUrl = card.posterUrl.clean(),
            synopsis = card.synopsis.clean(),
        )
    }

    fun prepare(edit: CardEdit): CardEdit {
        if (!isValidRating(edit.rating)) throw CardValidationException("별점은 0~5 사이, 0.5 단위예요.")
        return edit.copy(
            titleOriginal = title(edit.titleOriginal),
            titleKorean = edit.titleKorean.clean(),
            oneLineReview = edit.oneLineReview.clean(),
        )
    }

    fun isValidRating(rating: Double?) = rating == null || (rating in 0.0..5.0 && rating * 2 % 1.0 == 0.0)

    private fun title(raw: String) = raw.clean() ?: throw CardValidationException("제목을 입력해 주세요.")

    /** 지운 칸이 ''로 저장되면 제목 우선순위가 꼬여서, 빈 글자는 "없음"으로 본다. */
    private fun String?.clean() = this?.trim()?.ifEmpty { null }
}
