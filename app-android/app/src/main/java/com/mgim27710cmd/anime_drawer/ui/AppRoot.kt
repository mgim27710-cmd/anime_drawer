package com.mgim27710cmd.anime_drawer.ui

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.mgim27710cmd.anime_drawer.AppContainer

private const val LIST = 0
private const val NEW = -1
private const val SEARCH = -2

/**
 * 화면이 몇 개뿐이라 이동 라이브러리 없이 번호 하나로 다룬다(0 목록, -1 직접 입력, -2 검색, 양수 카드 번호).
 * ViewModel 은 화면을 열 때마다 새 이름(visit)으로 만들어서, 앞서 보던 내용이나 다른 계정의 카드가 남지 않게 한다.
 */
@Composable
fun AppRoot(container: AppContainer) {
    val token by container.session.token.collectAsStateWithLifecycle()
    if (token == null) {
        LoginScreen(viewModel { LoginViewModel(container.session) }, container.server.takeIf { container.canEditServer })
        return
    }

    key(token) {
        var screen by rememberSaveable { mutableIntStateOf(LIST) }
        var visit by rememberSaveable { mutableIntStateOf(0) }
        val open = { next: Int ->
            visit++
            screen = next
        }
        BackHandler(enabled = screen != LIST) { open(LIST) }

        when (screen) {
            LIST -> CardListScreen(
                viewModel(key = "list-$token") { CardListViewModel(container.cards, container.session) },
                onOpen = open,
                onAdd = { open(SEARCH) },
            )
            SEARCH -> SearchScreen(
                viewModel(key = "search-$token-$visit") { SearchViewModel(container.anime, container.cards) },
                onOpenCard = open,
                onManual = { open(NEW) },
                onBack = { open(LIST) },
            )
            NEW -> NewCardScreen(
                viewModel(key = "new-$token-$visit") { NewCardViewModel(container.cards) },
                onCreated = open,
                onBack = { open(LIST) },
            )
            else -> {
                val id = screen
                CardDetailScreen(
                    viewModel(key = "card-$token-$visit") { CardDetailViewModel(container.cards, id) },
                    onBack = { open(LIST) },
                )
            }
        }
    }
}
