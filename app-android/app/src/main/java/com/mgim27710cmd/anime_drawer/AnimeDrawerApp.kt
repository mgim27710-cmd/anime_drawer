package com.mgim27710cmd.anime_drawer

import android.app.Application
import com.mgim27710cmd.anime_drawer.data.*
import com.mgim27710cmd.anime_drawer.domain.CardRepository
import com.mgim27710cmd.anime_drawer.domain.ServerAddress
import com.mgim27710cmd.anime_drawer.domain.Session

/** 화면이 필요로 하는 것들. 테스트에서는 메모리 구현을 넣어 만든다. */
class AppContainer(val session: Session, val cards: CardRepository, val server: ServerAddress, val canEditServer: Boolean)

class AnimeDrawerApp : Application() {
    /** 어떤 구현을 쓸지 고르는 유일한 곳(의존 역전). */
    val container by lazy {
        val server = if (BuildConfig.DEBUG) EditableServerAddress(this, BuildConfig.SERVER_URL) else FixedServerAddress(BuildConfig.SERVER_URL)
        val api = ApiClient(server, UrlConnectionTransport())
        val session = Session(HttpAuthRepository(api), KeystoreTokenStore(this))
        AppContainer(session, HttpCardRepository(api, { session.token.value }, session::expire), server, BuildConfig.DEBUG)
    }
}
