package com.mgim27710cmd.anime_drawer

import com.mgim27710cmd.anime_drawer.data.*
import com.mgim27710cmd.anime_drawer.domain.*
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest.BodyPublishers
import java.net.http.HttpResponse.BodyHandlers
import java.time.LocalDate
import java.util.UUID

internal suspend inline fun <reified E : Throwable> fails(crossinline block: suspend () -> Unit): E {
    try {
        block()
    } catch (e: Throwable) {
        if (e is E) return e
        throw e
    }
    throw AssertionError("${E::class.simpleName} 가 나야 하는데 성공했다")
}

/** 모든 CardRepository 구현이 통과해야 하는 테스트(리스코프 교체 원칙 검사). */
abstract class CardRepositoryContract {
    abstract suspend fun open(): CardRepository

    private fun check(test: suspend CardRepository.() -> Unit) = runBlocking { open().test() }

    @Test fun `직접 입력 카드를 만들고 기본값을 채운다`() = check {
        val c = create(NewCard("  장송의 프리렌 ", titleKorean = " ", sourceId = "무시됨"))
        assertTrue(c.id > 0)
        assertEquals("장송의 프리렌", c.titleOriginal)
        assertEquals(listOf(CardSource.MANUAL, null, null, WatchStatus.COMPLETED, null), listOf(c.source, c.sourceId, c.titleKorean, c.status, c.rating))
        assertEquals(c, get(c.id))
    }

    @Test fun `빈 제목과 번호 없는 외부 작품을 거부한다`() = check {
        fails<CardValidationException> { create(NewCard("   ")) }
        fails<CardValidationException> { create(NewCard("x", source = CardSource.KITSU)) }
    }

    @Test fun `같은 외부 작품은 한 번만, 직접 입력은 여러 번 담을 수 있다`() = check {
        val first = create(NewCard("프리렌", source = CardSource.KITSU, sourceId = "46474", year = 2023, season = Season.FALL, episodes = 28))
        assertEquals(listOf(2023, Season.FALL, 28), listOf(first.year, first.season, first.episodes))
        assertEquals(first.id, fails<DuplicateCardException> { create(NewCard("또", source = CardSource.KITSU, sourceId = "46474")) }.existingId)
        create(NewCard("다른 출처", source = CardSource.JIKAN, sourceId = "46474"))
        create(NewCard("같은 제목"))
        create(NewCard("같은 제목"))
        assertEquals(4, list().size)
    }

    @Test fun `목록은 최근에 만든 카드가 먼저다`() = check {
        listOf("1", "2", "3").forEach { create(NewCard(it)) }
        assertEquals(listOf("3", "2", "1"), list().map { it.titleOriginal })
    }

    @Test fun `수정하면 저장되고, 비운 칸은 지워진다`() = check {
        val c = create(NewCard("Frieren", synopsis = "마법사"))
        val edit = c.toEdit().copy(titleKorean = "프리렌", status = WatchStatus.WATCHING, rating = 4.5, oneLineReview = "여운", watchedAt = LocalDate.of(2026, 12, 1))
        val updated = update(c.id, edit)
        assertEquals(edit, updated.toEdit())
        assertEquals("마법사" to c.createdAt, updated.synopsis to updated.createdAt)
        assertEquals(updated, get(c.id))
        val cleared = update(c.id, edit.copy(rating = null, oneLineReview = " ", watchedAt = null, titleKorean = ""))
        assertEquals(listOf(null, null, null, null), listOf(cleared.rating, cleared.oneLineReview, cleared.watchedAt, cleared.titleKorean))
    }

    @Test fun `별점 0점은 없음과 다르고, 잘못된 별점은 거부한다`() = check {
        val c = create(NewCard("x"))
        assertEquals(0.0, update(c.id, c.toEdit().copy(rating = 0.0)).rating!!, 0.0)
        for (bad in listOf(5.5, -0.5, 3.3, Double.NaN)) fails<CardValidationException> { update(c.id, c.toEdit().copy(rating = bad)) }
        fails<CardValidationException> { update(c.id, c.toEdit().copy(titleOriginal = "")) }
    }

    @Test fun `없는 카드는 get은 null, update는 오류, delete는 조용히 지나간다`() = check {
        val c = create(NewCard("x"))
        delete(c.id)
        delete(c.id)
        assertNull(get(c.id))
        assertEquals(emptyList<AnimeCard>(), list())
        fails<CardNotFoundException> { update(c.id, c.toEdit()) }
    }
}

class InMemoryCardRepositoryTest : CardRepositoryContract() {
    override suspend fun open() = InMemoryCardRepository()
}

/** 테스트용 새 계정으로 실제 서버에 붙는다. ANIME_SERVER_URL 이 없으면 테스트를 건너뛴다. */
internal object TestServer {
    val api by lazy { ApiClient(FixedServerAddress(System.getenv("ANIME_SERVER_URL").orEmpty()), JdkTransport) }
    val auth by lazy { HttpAuthRepository(api) }

    fun email() = "t-${UUID.randomUUID()}@example.com"

    suspend fun newUser(): AuthorizedApi {
        assumeTrue("ANIME_SERVER_URL 이 없어 건너뜀", !System.getenv("ANIME_SERVER_URL").isNullOrEmpty())
        val token = auth.signUp(email(), "password123")
        return AuthorizedApi(api, { token }, {})
    }
}

/** 실제 서버에 붙어 같은 약속을 확인한다. */
class HttpCardRepositoryTest : CardRepositoryContract() {
    override suspend fun open(): CardRepository = HttpCardRepository(TestServer.newUser())

    @Test fun `가입, 로그인, 로그아웃이 되고 로그아웃한 토큰은 거절된다`() = runBlocking {
        TestServer.newUser() // 서버가 없으면 여기서 건너뛴다.
        val auth = TestServer.auth
        val email = TestServer.email()
        auth.signUp(email, "password123")
        val token = auth.logIn(email, "password123")
        val rejected = mutableListOf<String>()
        val cards = HttpCardRepository(AuthorizedApi(TestServer.api, { token }, rejected::add))
        assertEquals(0, cards.list().size)
        auth.logOut(token)
        val e = runCatching { cards.list() }.exceptionOrNull()
        assertEquals(401, (e as ApiException).status)
        assertEquals(listOf(token), rejected)
        assertEquals("이메일 또는 비밀번호가 맞지 않습니다.", runCatching { auth.logIn(email, "wrong-password") }.exceptionOrNull()?.message)
    }

    /** 서버가 진짜 Kitsu 에 물어본다. 인터넷이 되는 곳에서만 ANIME_LIVE_SEARCH=1 로 켠다. */
    @Test fun `작품을 검색해 카드로 담는다`() = runBlocking {
        assumeTrue("ANIME_LIVE_SEARCH 가 없어 건너뜀", System.getenv("ANIME_LIVE_SEARCH") == "1")
        val authorized = TestServer.newUser()
        val found = HttpAnimeRepository(authorized).search("Sousou no Frieren").first()
        val card = HttpCardRepository(authorized).create(found.toNewCard())
        assertEquals(listOf(found.sourceId, found.posterUrl, 2023, Season.FALL), listOf(card.sourceId, card.posterUrl, card.year, card.season))
    }

    @Test fun `다른 사용자의 카드는 보이지 않는다`() = runBlocking {
        val mine = open().create(NewCard("비밀"))
        val other = open()
        assertNull(other.get(mine.id)?.takeIf { it.titleOriginal == "비밀" })
        assertEquals(0, other.list().size)
    }
}

/** PC 의 자바는 HttpURLConnection 으로 PATCH 를 못 보내서(안드로이드는 된다) 테스트에서만 다른 구현을 끼운다. */
private object JdkTransport : HttpTransport {
    private val client = HttpClient.newHttpClient()

    override fun send(request: HttpRequest): HttpResponse {
        val b = java.net.http.HttpRequest.newBuilder(URI(request.url))
            .method(request.method, request.body?.let(BodyPublishers::ofString) ?: BodyPublishers.noBody())
        request.headers.forEach(b::header)
        val res = client.send(b.build(), BodyHandlers.ofString())
        return HttpResponse(res.statusCode(), res.body())
    }
}
