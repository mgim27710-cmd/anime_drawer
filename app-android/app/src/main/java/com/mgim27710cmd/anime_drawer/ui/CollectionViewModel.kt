package com.mgim27710cmd.anime_drawer.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mgim27710cmd.anime_drawer.domain.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class CollectionMode { VIEW, PICK, ORDER }

data class CollectionState(
    val collection: CardCollection? = null,
    val allCards: List<AnimeCard> = emptyList(),
    val mode: CollectionMode = CollectionMode.VIEW,
    /** 고르기·순서 바꾸기 중인 목록. 저장을 눌러야 서버에 반영된다. */
    val draft: List<Int> = emptyList(),
    val busy: Boolean = false,
    val error: String? = null,
    val closed: Boolean = false,
) {
    val cards: List<AnimeCard> by lazy { collection?.cardsFrom(allCards).orEmpty() }
    val draftCards: List<AnimeCard> by lazy { collection?.copy(cardIds = draft)?.cardsFrom(allCards).orEmpty() }
    val dirty get() = draft != collection?.cardIds
}

class CollectionViewModel(
    private val cards: CardReader,
    private val collections: CollectionRepository,
    private val id: Int,
) : ViewModel() {
    private val _state = MutableStateFlow(CollectionState())
    val state: StateFlow<CollectionState> = _state.asStateFlow()

    fun load() = run {
        val found = collections.list().find { it.id == id } ?: throw CollectionNotFoundException()
        val all = cards.list()
        _state.update { it.copy(collection = found, allCards = all) }
    }

    fun startEdit(mode: CollectionMode) = _state.update { s ->
        // 지워진 카드 번호가 섞이면 서버가 거절하므로, 지금 보이는 카드로 시작한다.
        s.copy(mode = mode, draft = s.cards.map(AnimeCard::id), error = null)
    }

    fun cancelEdit() = _state.update { it.copy(mode = CollectionMode.VIEW, error = null) }

    /** 고르면 맨 뒤에 담고, 다시 누르면 뺀다. */
    fun toggle(cardId: Int) = _state.update {
        it.copy(draft = if (cardId in it.draft) it.draft - cardId else it.draft + cardId)
    }

    /** 한 칸 앞(-1)이나 뒤(+1)로 옮긴다. */
    fun move(cardId: Int, by: Int) = _state.update { s ->
        val from = s.draft.indexOf(cardId)
        val to = from + by
        if (from < 0 || to !in s.draft.indices) return@update s
        s.copy(draft = s.draft.toMutableList().apply { add(to, removeAt(from)) })
    }

    fun saveEdit() = run {
        val saved = collections.setCards(id, _state.value.draft)
        _state.update { it.copy(collection = saved, mode = CollectionMode.VIEW) }
    }

    fun rename(name: String) = run {
        val saved = collections.rename(id, name)
        _state.update { it.copy(collection = saved) }
    }

    fun delete() = run {
        collections.delete(id)
        _state.update { it.copy(closed = true) }
    }

    private fun run(work: suspend () -> Unit) {
        if (_state.value.busy) return
        _state.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            try {
                work()
            } catch (e: AppException) {
                _state.update { it.copy(error = e.message) }
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }
}
