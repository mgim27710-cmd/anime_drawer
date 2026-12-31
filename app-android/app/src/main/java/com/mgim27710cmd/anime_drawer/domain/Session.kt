package com.mgim27710cmd.anime_drawer.domain

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** 지금 로그인한 상태. [token] 이 null 이면 로그인 화면을 보여 준다. */
class Session(private val auth: AuthRepository, private val store: TokenStore) {
    private val _token = MutableStateFlow(store.read())
    val token: StateFlow<String?> = _token.asStateFlow()

    suspend fun signUp(email: String, password: String) = start(auth.signUp(email, password))

    suspend fun logIn(email: String, password: String) = start(auth.logIn(email, password))

    suspend fun logOut() {
        val current = _token.value ?: return
        try {
            auth.logOut(current)
        } catch (_: AppException) {
            // 서버에 연결이 안 돼도 이 기기에서는 로그아웃한다.
        } finally {
            expire(current)
        }
    }

    /** 서버가 [rejected] 토큰을 거절했을 때. 그 사이 새로 로그인했다면 건드리지 않는다. */
    fun expire(rejected: String) {
        if (_token.compareAndSet(rejected, null)) store.clear()
    }

    private fun start(token: String) {
        store.write(token)
        _token.value = token
    }
}
