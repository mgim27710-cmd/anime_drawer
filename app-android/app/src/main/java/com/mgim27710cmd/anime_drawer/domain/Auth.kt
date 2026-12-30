package com.mgim27710cmd.anime_drawer.domain

/** 가입·로그인하면 로그인 토큰을 돌려준다. */
interface AuthRepository {
    suspend fun signUp(email: String, password: String): String
    suspend fun logIn(email: String, password: String): String
    suspend fun logOut(token: String)
}

/** 기기에 로그인 토큰을 보관한다. */
interface TokenStore {
    fun read(): String?
    fun write(token: String)
    fun clear()
}

/** 접속할 서버 주소. 개발용 앱에서만 바꿀 수 있다. */
interface ServerAddress {
    fun get(): String
    fun set(url: String)
}
