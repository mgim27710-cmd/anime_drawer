package com.mgim27710cmd.anime_drawer.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.setValue

enum class Route { HOME, SEARCH, NEW_CARD, CARD, COLLECTION }

/** 열어 둔 화면 하나. [visit] 는 열 때마다 달라서, 같은 카드를 다시 열어도 새 화면이 된다. */
data class Screen(val visit: Int, val route: Route, val id: Int = 0) {
    val key get() = "$visit-$route-$id"
}

/** 화면이 몇 개뿐이라 이동 라이브러리 없이 쌓아 둔 목록으로 다룬다. 맨 아래는 항상 홈이다. */
class Navigator(stack: List<Screen> = listOf(Screen(0, Route.HOME)), private var nextVisit: Int = 1) {
    var stack by mutableStateOf(stack)
        private set
    val current get() = stack.last()
    val canGoBack get() = stack.size > 1

    fun open(route: Route, id: Int = 0) {
        stack = stack + Screen(nextVisit++, route, id)
    }

    /** 지금 화면을 대신한다. 카드를 만든 뒤 "뒤로"가 입력 화면으로 돌아가지 않게 할 때 쓴다. */
    fun replace(route: Route, id: Int = 0) {
        stack = stack.dropLast(1) + Screen(nextVisit++, route, id)
    }

    fun back() {
        if (canGoBack) stack = stack.dropLast(1)
    }

    companion object {
        /** 화면을 돌리거나 앱이 잠시 정리돼도 보던 화면으로 돌아온다. */
        val Saver = listSaver<Navigator, Any>(
            save = { n -> listOf<Any>(n.nextVisit) + n.stack.flatMap { listOf(it.visit, it.route.name, it.id) } },
            restore = { saved ->
                val stack = saved.drop(1).chunked(3) { (visit, route, id) -> Screen(visit as Int, Route.valueOf(route as String), id as Int) }
                Navigator(stack, saved.first() as Int)
            },
        )
    }
}
