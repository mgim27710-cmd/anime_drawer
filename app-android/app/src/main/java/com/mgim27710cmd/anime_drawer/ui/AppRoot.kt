package com.mgim27710cmd.anime_drawer.ui

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.mgim27710cmd.anime_drawer.AppContainer

/** 로그인 여부와 지금 화면에 맞춰 화면을 고른다. ViewModel 은 이름에 토큰을 넣어 다른 계정의 내용이 남지 않게 한다. */
@Composable
fun AppRoot(container: AppContainer) {
    val token by container.session.token.collectAsStateWithLifecycle()
    if (token == null) {
        LoginScreen(viewModel { LoginViewModel(container.session) }, container.server.takeIf { container.canEditServer })
        return
    }

    key(token) {
        val nav = rememberSaveable(saver = Navigator.Saver) { Navigator() }
        val holder = rememberSaveableStateHolder()
        BackHandler(enabled = nav.canGoBack, onBack = nav::back)

        val screen = nav.current
        val vmKey = "$token-${screen.key}"
        // 뒤로 돌아왔을 때 보던 탭과 스크롤 위치가 그대로 있게 한다.
        holder.SaveableStateProvider(screen.key) {
            when (screen.route) {
                Route.HOME -> HomeScreen(
                    viewModel(key = vmKey) { HomeViewModel(container.cards, container.collections, container.session) },
                    onOpenCard = { nav.open(Route.CARD, it) },
                    onAddCard = { nav.open(Route.SEARCH) },
                    onOpenCollection = { nav.open(Route.COLLECTION, it) },
                )
                Route.SEARCH -> SearchScreen(
                    viewModel(key = vmKey) { SearchViewModel(container.anime, container.cards) },
                    onOpenCard = { nav.replace(Route.CARD, it) },
                    onManual = { nav.replace(Route.NEW_CARD) },
                    onBack = nav::back,
                )
                Route.NEW_CARD -> NewCardScreen(
                    viewModel(key = vmKey) { NewCardViewModel(container.cards) },
                    onCreated = { nav.replace(Route.CARD, it) },
                    onBack = nav::back,
                )
                Route.CARD -> CardDetailScreen(
                    viewModel(key = vmKey) { CardDetailViewModel(container.cards, screen.id) },
                    onBack = nav::back,
                )
                Route.COLLECTION -> CollectionScreen(
                    viewModel(key = vmKey) { CollectionViewModel(container.cards, container.collections, screen.id) },
                    onOpenCard = { nav.open(Route.CARD, it) },
                    onBack = nav::back,
                )
            }
        }
    }
}
