package com.mgim27710cmd.anime_drawer

import com.mgim27710cmd.anime_drawer.data.InMemoryCardRepository
import com.mgim27710cmd.anime_drawer.domain.*
import com.mgim27710cmd.anime_drawer.ui.Navigator
import com.mgim27710cmd.anime_drawer.ui.Route
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate

class CardQueryTest {
    /** 목록은 최근 것이 먼저: 라, 다, 나, 가 */
    private val cards = runBlocking {
        val repo = InMemoryCardRepository()
        suspend fun add(title: String, rating: Double?, status: WatchStatus, watched: LocalDate?, korean: String? = null) {
            val c = repo.create(NewCard(title, titleKorean = korean))
            repo.update(c.id, c.toEdit().copy(rating = rating, status = status, watchedAt = watched))
        }
        add("Kimetsu no Yaiba", 4.0, WatchStatus.COMPLETED, LocalDate.of(2026, 1, 1), "귀멸의 칼날")
        add("나", null, WatchStatus.WISHLIST, null)
        add("다", 5.0, WatchStatus.COMPLETED, LocalDate.of(2026, 5, 1))
        add("가", 4.0, WatchStatus.WATCHING, null)
        repo.list()
    }

    private fun titles(q: CardQuery, collections: List<CardCollection> = emptyList()) = q.applyTo(cards, collections).map { it.displayTitle }

    @Test fun `기본은 최근 추가순으로 전부`() = assertEquals(listOf("가", "다", "나", "귀멸의 칼날"), titles(CardQuery()))

    @Test fun `한국어와 원제 어느 쪽으로도, 띄어쓰기와 대소문자가 달라도 찾는다`() {
        for (t in listOf("귀멸의칼날", "kimetsuNO", " 칼날 ")) assertEquals(listOf("귀멸의 칼날"), titles(CardQuery(text = t)))
    }

    @Test fun `상태, 별점, 컬렉션 조건을 함께 건다`() {
        assertEquals(listOf("가", "다", "귀멸의 칼날"), titles(CardQuery(minRating = 4.0)))
        assertEquals(listOf("다", "귀멸의 칼날"), titles(CardQuery(minRating = 4.0, status = WatchStatus.COMPLETED)))
        val c = CardCollection(7, "묶음", listOf(1, 2))
        assertEquals(listOf("귀멸의 칼날"), titles(CardQuery(minRating = 4.0, collectionId = 7), listOf(c)))
    }

    @Test fun `정렬할 때 값이 없는 카드는 뒤로 간다`() {
        assertEquals(listOf("다", "가", "귀멸의 칼날", "나"), titles(CardQuery(sort = CardSort.RATING)))
        assertEquals(listOf("가", "귀멸의 칼날", "나", "다"), titles(CardQuery(sort = CardSort.TITLE)))
        assertEquals(listOf("다", "귀멸의 칼날", "가", "나"), titles(CardQuery(sort = CardSort.WATCHED)))
    }

    @Test fun `뒤로 가면 직전 화면으로, 바꿔치기한 화면은 건너뛴다`() {
        val nav = Navigator()
        nav.open(Route.COLLECTION, 3)
        nav.open(Route.CARD, 5)
        nav.back()
        assertEquals(Route.COLLECTION to 3, nav.current.route to nav.current.id)
        nav.back()
        nav.open(Route.SEARCH)
        nav.replace(Route.CARD, 9)
        nav.back()
        nav.back()
        assertEquals(Route.HOME, nav.current.route)
        assertFalse(nav.canGoBack)
    }
}
