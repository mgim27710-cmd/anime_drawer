package com.mgim27710cmd.anime_drawer

import android.app.Application
import com.mgim27710cmd.anime_drawer.data.*
import com.mgim27710cmd.anime_drawer.domain.AnimeRepository
import com.mgim27710cmd.anime_drawer.domain.CardRepository
import com.mgim27710cmd.anime_drawer.domain.CollectionRepository
import com.mgim27710cmd.anime_drawer.domain.ServerAddress
import com.mgim27710cmd.anime_drawer.domain.Session
import java.io.File

/** 화면이 필요로 하는 것들. 테스트에서는 메모리 구현을 넣어 만든다. */
class AppContainer(
    val session: Session,
    val cards: CardRepository,
    val collections: CollectionRepository,
    val anime: AnimeRepository,
    val posters: PosterLoader,
    val server: ServerAddress,
    val canEditServer: Boolean,
)

class AnimeDrawerApp : Application() {
    /** 어떤 구현을 쓸지 고르는 유일한 곳(의존 역전). */
    val container by lazy {
        val server = if (BuildConfig.DEBUG) EditableServerAddress(this, BuildConfig.SERVER_URL) else FixedServerAddress(BuildConfig.SERVER_URL)
        val api = ApiClient(server, UrlConnectionTransport())
        val session = Session(HttpAuthRepository(api), KeystoreTokenStore(this))
        val authorized = AuthorizedApi(api, { session.token.value }, session::expire)
        AppContainer(
            session = session,
            cards = HttpCardRepository(authorized),
            collections = HttpCollectionRepository(authorized),
            anime = HttpAnimeRepository(authorized),
            posters = CachingPosterLoader(File(cacheDir, "posters")),
            server = server,
            canEditServer = BuildConfig.DEBUG,
        )
    }
}
