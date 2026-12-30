package com.mgim27710cmd.anime_drawer

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.v2.createComposeRule
import com.mgim27710cmd.anime_drawer.data.FixedServerAddress
import com.mgim27710cmd.anime_drawer.data.InMemoryCardRepository
import com.mgim27710cmd.anime_drawer.domain.Session
import com.mgim27710cmd.anime_drawer.domain.WatchStatus
import com.mgim27710cmd.anime_drawer.ui.AppRoot
import com.mgim27710cmd.anime_drawer.ui.AppTheme
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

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

    @Test fun `로그인부터 카드 추가, 편집, 삭제, 로그아웃까지`() {
        val container = AppContainer(Session(FakeAuth(), store), cards, FixedServerAddress("http://localhost:3000"), canEditServer = true)
        rule.setContent { AppTheme { AppRoot(container) } }

        shot("1-login")
        rule.onNodeWithText("이메일").performTextInput("me@example.com")
        rule.onNodeWithText("비밀번호").performTextInput("wrong")
        tap("로그인")
        rule.onNodeWithText("이메일 또는 비밀번호가 맞지 않습니다.").assertIsDisplayed()
        rule.onNodeWithText("비밀번호").performTextReplacement("password123")
        tap("로그인")

        rule.onNodeWithText("서랍이 비어 있어요").assertIsDisplayed()
        rule.onNodeWithContentDescription("카드 추가").performClick()
        rule.onNodeWithText("저장").assertIsNotEnabled()
        rule.onNodeWithText("제목 (필수)").performTextInput("Sousou no Frieren")
        rule.onNodeWithText("한국어 제목").performTextInput("장송의 프리렌")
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
        val saved = runBlocking { cards.list().single() }
        assertEquals(listOf(4.5, WatchStatus.WATCHING, "여운이 오래 남는다", "2026-12-01"), listOf(saved.rating, saved.status, saved.oneLineReview, saved.watchedAt.toString()))

        rule.onNodeWithContentDescription("뒤로").performClick()
        rule.onNodeWithText("★ 4.5").assertIsDisplayed()
        shot("4-list")

        rule.onNodeWithText("★ 4.5").performClick()
        rule.onNodeWithText("카드 삭제").performScrollTo().performClick()
        tap("삭제")
        rule.onNodeWithText("서랍이 비어 있어요").assertIsDisplayed()

        tap("로그아웃")
        rule.onAllNodesWithText("로그아웃")[2].performClick() // 상단 버튼, 제목 다음의 확인 버튼
        rule.onNodeWithText("내 서랍 열기").assertIsDisplayed()
        assertEquals(null, store.saved)
    }
}
