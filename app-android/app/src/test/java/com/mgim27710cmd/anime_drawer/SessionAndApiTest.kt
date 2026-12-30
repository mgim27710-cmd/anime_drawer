package com.mgim27710cmd.anime_drawer

import com.mgim27710cmd.anime_drawer.data.*
import com.mgim27710cmd.anime_drawer.domain.*
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import java.io.IOException

class FakeAuth(var offline: Boolean = false) : AuthRepository {
    var next = 1
    override suspend fun signUp(email: String, password: String) = logIn(email, password)
    override suspend fun logIn(email: String, password: String): String {
        if (offline) throw NetworkException("test")
        if (password != "password123") throw CardValidationException("이메일 또는 비밀번호가 맞지 않습니다.")
        return "token-${next++}"
    }
    override suspend fun logOut(token: String) {
        if (offline) throw NetworkException("test")
    }
}

class FakeTokenStore(var saved: String? = null) : TokenStore {
    override fun read() = saved
    override fun write(token: String) { saved = token }
    override fun clear() { saved = null }
}

class SessionAndApiTest {
    @Test fun `로그인하면 토큰을 보관하고, 앱을 다시 켜도 유지된다`() = runBlocking {
        val store = FakeTokenStore()
        Session(FakeAuth(), store).logIn("a@b.c", "password123")
        assertEquals("token-1", Session(FakeAuth(), store).token.value)
    }

    @Test fun `서버에 연결이 안 돼도 이 기기에서는 로그아웃된다`() = runBlocking {
        val store = FakeTokenStore("t")
        val session = Session(FakeAuth(offline = true), store)
        session.logOut()
        assertNull(session.token.value)
        assertNull(store.saved)
    }

    @Test fun `옛 토큰이 거절돼도 새 로그인은 풀리지 않는다`() = runBlocking {
        val session = Session(FakeAuth(), FakeTokenStore("old"))
        session.logIn("a@b.c", "password123")
        session.expire("old")
        assertEquals("token-1", session.token.value)
    }

    @Test fun `연결 실패와 깨진 응답을 구분한다`() = runBlocking {
        fun api(t: HttpTransport) = ApiClient(FixedServerAddress("http://x"), t)
        assertTrue(runCatching { api { throw IOException() }.send("GET", "/") }.exceptionOrNull() is NetworkException)
        val broken = runCatching { api { HttpResponse(502, "<html>") }.send("GET", "/") }.exceptionOrNull() as ApiException
        assertEquals("bad_response", broken.code)
    }

    @Test fun `서버 주소를 정리한다`() {
        assertEquals("http://192.168.0.5:3000", normalizeServerUrl(" 192.168.0.5:3000/ "))
        assertEquals("https://a.b", normalizeServerUrl("https://a.b"))
        assertNull(normalizeServerUrl("  "))
    }
}
