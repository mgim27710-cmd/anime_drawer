package com.mgim27710cmd.anime_drawer

import android.graphics.Bitmap
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.v2.createComposeRule
import com.mgim27710cmd.anime_drawer.data.FixedServerAddress
import com.mgim27710cmd.anime_drawer.data.InMemoryCardRepository
import com.mgim27710cmd.anime_drawer.data.InMemoryCollectionRepository
import com.mgim27710cmd.anime_drawer.data.PosterLoader
import com.mgim27710cmd.anime_drawer.domain.*
import com.mgim27710cmd.anime_drawer.ui.AppRoot
import com.mgim27710cmd.anime_drawer.ui.AppTheme
import com.mgim27710cmd.anime_drawer.ui.CollectionViewModel
import com.mgim27710cmd.anime_drawer.ui.HomeViewModel
import com.mgim27710cmd.anime_drawer.ui.LocalPosterLoader
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

private object FakeAnime : AnimeRepository {
    private val frieren = Anime(
        CardSource.KITSU, "46474", "Sousou no Frieren", "Frieren: Beyond Journey's End", null,
        "https://example.com/p.jpg", 2023, Season.FALL, 28, "The adventure is over but life goes on for an elf mage.",
    )

    override suspend fun search(query: String) = when (query) {
        "장애" -> throw AppException("지금은 검색할 수 없어요")
        "frieren" -> listOf(frieren, frieren.copy(sourceId = "2", titleEnglish = null, titleOriginal = "Sousou no Frieren 2", posterUrl = null, year = 2026, season = null, episodes = null))
        else -> emptyList()
    }
}

private object FakePosters : PosterLoader {
    private val image = Bitmap.createBitmap(20, 30, Bitmap.Config.ARGB_8888).apply { eraseColor(0xFF7FB3A6.toInt()) }
    override fun cached(url: String) = image
    override suspend fun load(url: String) = image
}

/** 메모리 저장소를 끼워 화면 전체 흐름을 확인한다. SCREENSHOT_DIR 을 주면 화면 그림도 남긴다. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], application = android.app.Application::class, qualifiers = "w400dp-h860dp-420dpi")
class AppFlowTest {
    @get:Rule val rule = createComposeRule()
    private val cards = InMemoryCardRepository()
    private val store = FakeTokenStore()

    private fun shot(name: String) {
        val dir = System.getenv("SCREENSHOT_DIR") ?: return
        val image = rule.onRoot().captureToImage().asAndroidBitmap()
        File(dir, "$name.png").outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun tap(text: String) = rule.onNodeWithText(text).performClick()

    private fun searchFor(query: String) {
        rule.onNodeWithText("작품 제목").performTextReplacement(query)
        tap("검색")
    }

    private fun searchAndAdd() {
        searchFor("없는 작품")
        rule.onNodeWithText("찾은 작품이 없어요").assertIsDisplayed()
        searchFor("장애")
        rule.onNodeWithText("지금은 검색할 수 없어요").assertIsDisplayed()
        searchFor("frieren")
        shot("5-search")
        rule.onNodeWithText("2023년 가을 · 28화").performClick()
        rule.onNodeWithText("작품 정보: Kitsu").assertIsDisplayed()
        shot("6-found-card")
        rule.onNodeWithContentDescription("뒤로").performClick()

        // 같은 작품을 또 고르면 새 카드를 만들지 않고 원래 카드를 연다.
        rule.onNodeWithContentDescription("카드 추가").performClick()
        searchFor("frieren")
        rule.onNodeWithText("2023년 가을 · 28화").performClick()
        rule.onNodeWithText("작품 정보: Kitsu").assertIsDisplayed()
        rule.onNodeWithContentDescription("뒤로").performClick()
        assertEquals(1, runBlocking { cards.list().size })
    }

    @Test fun `로그인부터 카드 추가, 편집, 삭제, 로그아웃까지`() {
        val container = AppContainer(Session(FakeAuth(), store), cards, InMemoryCollectionRepository(cards), FakeAnime, FakePosters, FixedServerAddress("http://localhost:3000"), canEditServer = true)
        rule.setContent { AppTheme { CompositionLocalProvider(LocalPosterLoader provides FakePosters) { AppRoot(container) } } }

        shot("1-login")
        rule.onNodeWithText("이메일").performTextInput("me@example.com")
        rule.onNodeWithText("비밀번호").performTextInput("wrong")
        tap("로그인")
        rule.onNodeWithText("이메일 또는 비밀번호가 맞지 않습니다.").assertIsDisplayed()
        rule.onNodeWithText("비밀번호").performTextReplacement("password123")
        tap("로그인")

        rule.onNodeWithText("서랍이 비어 있어요").assertIsDisplayed()
        rule.onNodeWithContentDescription("카드 추가").performClick()
        searchAndAdd()

        rule.onNodeWithContentDescription("카드 추가").performClick()
        tap("직접 입력")
        rule.onNodeWithText("저장").assertIsNotEnabled()
        rule.onNodeWithText("제목 (필수)").performTextInput("Kaguya-sama")
        rule.onNodeWithText("한국어 제목").performTextInput("카구야 님")
        shot("2-new")
        tap("저장")

        rule.onNodeWithContentDescription("4.5점").performClick()
        tap("보는 중")
        rule.onNodeWithText("한 줄 감상").performTextInput("여운이 오래 남는다")
        rule.onNodeWithText("시청 완료일").performTextInput("2026-02-30")
        rule.onNodeWithText("저장").performScrollTo().assertIsNotEnabled()
        rule.onNodeWithText("시청 완료일").performTextReplacement("2026-12-01")
        shot("3-detail")
        rule.onNodeWithText("저장").performScrollTo().performClick()
        rule.onNodeWithText("저장됨").assertExists()
        val saved = runBlocking { cards.list().first() }
        assertEquals(listOf(4.5, WatchStatus.WATCHING, "여운이 오래 남는다", "2026-12-01"), listOf(saved.rating, saved.status, saved.oneLineReview, saved.watchedAt.toString()))

        rule.onNodeWithContentDescription("뒤로").performClick()
        rule.onNodeWithText("★ 4.5").assertIsDisplayed()
        shot("4-list")

        rule.onNodeWithText("★ 4.5").performClick()
        rule.onNodeWithText("카드 삭제").performScrollTo().performClick()
        tap("삭제")
        rule.onNodeWithText("★ 4.5").assertDoesNotExist()

        tap("로그아웃")
        rule.onAllNodesWithText("로그아웃")[2].performClick() // 상단 버튼, 제목 다음의 확인 버튼
        rule.onNodeWithText("내 서랍 열기").assertIsDisplayed()
        assertEquals(null, store.saved)
    }

    @Test fun `컬렉션을 만들어 담고, 순서를 바꾸고, 카드 목록을 거른다`() {
        runBlocking {
            for (t in listOf("가", "나", "다")) {
                val c = cards.create(NewCard(t, posterUrl = "https://example.com/$t.jpg".takeIf { t != "나" }))
                cards.update(c.id, c.toEdit().copy(rating = if (t == "나") null else 4.5))
            }
        }
        store.saved = "t"
        val collections = InMemoryCollectionRepository(cards)
        val container = AppContainer(Session(FakeAuth(), store), cards, collections, FakeAnime, FakePosters, FixedServerAddress("http://x"), canEditServer = false)
        rule.setContent { AppTheme { CompositionLocalProvider(LocalPosterLoader provides FakePosters) { AppRoot(container) } } }
        fun saved() = runBlocking { collections.list().single() }

        tap("컬렉션")
        rule.onNodeWithText("컬렉션이 없어요").assertIsDisplayed()
        rule.onNodeWithContentDescription("컬렉션 만들기").assertIsDisplayed()
        // 입력칸이 있는 대화창을 띄우면 Robolectric 이 멈춰서(기본 입력칸도 같다) 저장소로 만들고 다시 들어온다.
        runBlocking { collections.create("인생 애니") }
        tap("카드")
        rule.onNodeWithContentDescription("카드 추가").performClick()
        rule.onNodeWithContentDescription("뒤로").performClick()
        tap("컬렉션")
        tap("인생 애니")

        tap("카드 고르기")
        tap("다")
        tap("가")
        tap("나")
        tap("나") // 다시 누르면 빠진다
        shot("7-pick")
        tap("저장")
        assertEquals(listOf(3, 1), saved().cardIds)

        // 저장하지 않고 뒤로 가면 원래대로다.
        rule.onNodeWithContentDescription("더 보기").performClick()
        tap("순서 바꾸기")
        rule.onNodeWithContentDescription("가 앞으로").performClick()
        rule.onNodeWithContentDescription("뒤로").performClick()
        assertEquals(listOf(3, 1), saved().cardIds)

        rule.onNodeWithContentDescription("더 보기").performClick()
        tap("순서 바꾸기")
        rule.onNodeWithContentDescription("가 앞으로").performClick()
        shot("8-order")
        tap("저장")
        assertEquals(listOf(1, 3), saved().cardIds)

        // 컬렉션에서 카드를 열었다가 뒤로 가면 컬렉션으로, 한 번 더 가면 컬렉션 탭으로 돌아온다.
        tap("다")
        rule.onNodeWithContentDescription("뒤로").performClick()
        rule.onNodeWithText("인생 애니").assertIsDisplayed()
        rule.onNodeWithContentDescription("뒤로").performClick()
        rule.onNodeWithText("2장").assertIsDisplayed()
        shot("9-collections")

        tap("카드")
        tap("컬렉션 ▾")
        rule.onNode(hasText("인생 애니") and hasClickAction()).performClick()
        rule.onNodeWithText("나").assertDoesNotExist()
        shot("10-filter")
        rule.onNodeWithText("내 카드에서 제목 찾기").performTextInput("없음")
        tap("필터 풀기")
        rule.onAllNodesWithText("나").onFirst().assertIsDisplayed()

        tap("컬렉션")
        tap("인생 애니")
        rule.onNodeWithContentDescription("더 보기").performClick()
        tap("컬렉션 삭제")
        tap("삭제")
        rule.onNodeWithText("컬렉션이 없어요").assertIsDisplayed()
        assertEquals(3, runBlocking { cards.list().size })
    }

    /** 화면 테스트로 못 여는 이름 입력 뒤의 동작을 ViewModel 로 확인한다. */
    @Test fun `컬렉션 만들기와 이름 바꾸기, 오류 안내`() {
        val collections = InMemoryCollectionRepository(cards)
        val home = HomeViewModel(cards, collections, Session(FakeAuth(), store))
        home.load()
        home.createCollection(" 올해 최고작 ")
        rule.waitForIdle()
        val id = home.state.value.createdCollectionId!!
        assertEquals("올해 최고작", home.state.value.collections.single().name)

        val vm = CollectionViewModel(cards, collections, id)
        vm.load()
        vm.rename("인생 애니")
        rule.waitForIdle()
        assertEquals("인생 애니", vm.state.value.collection?.name)
        vm.rename("  ")
        rule.waitForIdle()
        assertEquals("인생 애니", vm.state.value.collection?.name)
        assertNotNull(vm.state.value.error)
    }
}
