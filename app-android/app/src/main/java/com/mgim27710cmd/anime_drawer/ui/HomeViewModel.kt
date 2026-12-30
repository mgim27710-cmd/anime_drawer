package com.mgim27710cmd.anime_drawer.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mgim27710cmd.anime_drawer.domain.*
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** [cards] 가 null 이면 아직 한 번도 못 읽은 상태. */
data class HomeState(
    val cards: List<AnimeCard>? = null,
    val collections: List<CardCollection> = emptyList(),
    val query: CardQuery = CardQuery(),
    val error: String? = null,
    val createdCollectionId: Int? = null,
) {
    val visibleCards: List<AnimeCard> by lazy { query.applyTo(cards.orEmpty(), collections) }
}

class HomeViewModel(
    private val cards: CardReader,
    private val collections: CollectionRepository,
    private val session: Session,
) : ViewModel() {
    private val _state = MutableStateFlow(HomeState())
    val state: StateFlow<HomeState> = _state.asStateFlow()

    fun load() = launchSafely {
        coroutineScope {
            val c = async { cards.list() }
            val g = async { collections.list() }
            val (newCards, newCollections) = c.await() to g.await()
            _state.update { s ->
                // 고른 컬렉션이 지워졌으면 필터도 푼다.
                val gone = newCollections.none { it.id == s.query.collectionId }
                s.copy(cards = newCards, collections = newCollections, error = null, query = if (gone) s.query.copy(collectionId = null) else s.query)
            }
        }
    }

    fun setQuery(change: CardQuery.() -> CardQuery) = _state.update { it.copy(query = it.query.change()) }

    fun createCollection(name: String) = launchSafely {
        val made = collections.create(name)
        _state.update { it.copy(collections = listOf(made) + it.collections, error = null, createdCollectionId = made.id) }
    }

    fun consumeCreated() = _state.update { it.copy(createdCollectionId = null) }

    fun logOut() {
        viewModelScope.launch { session.logOut() }
    }

    private fun launchSafely(work: suspend () -> Unit) {
        viewModelScope.launch {
            try {
                work()
            } catch (e: AppException) {
                _state.update { it.copy(error = e.message) }
            }
        }
    }
}
