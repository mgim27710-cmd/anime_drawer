package com.mgim27710cmd.anime_drawer.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mgim27710cmd.anime_drawer.domain.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeParseException

data class LoginState(
    val signUp: Boolean = false,
    val email: String = "",
    val password: String = "",
    val busy: Boolean = false,
    val error: String? = null,
) {
    val canSubmit get() = !busy && email.isNotBlank() && password.isNotEmpty()
}

class LoginViewModel(private val session: Session) : ViewModel() {
    private val _state = MutableStateFlow(LoginState())
    val state: StateFlow<LoginState> = _state.asStateFlow()

    fun setEmail(v: String) = _state.update { it.copy(email = v) }
    fun setPassword(v: String) = _state.update { it.copy(password = v) }
    fun toggleMode() = _state.update { it.copy(signUp = !it.signUp, error = null) }

    fun submit() {
        val s = _state.value
        if (!s.canSubmit) return
        _state.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            try {
                if (s.signUp) session.signUp(s.email, s.password) else session.logIn(s.email, s.password)
                _state.value = LoginState() // 비밀번호를 메모리에 남기지 않는다.
            } catch (e: AppException) {
                _state.update { it.copy(busy = false, error = e.message) }
            }
        }
    }
}

/** [cards] 가 null 이면 아직 한 번도 못 읽은 상태. */
data class CardListState(val cards: List<AnimeCard>? = null, val error: String? = null)

/** 목록은 읽기만 하므로 [CardReader] 에만 의존한다. */
class CardListViewModel(private val cards: CardReader, private val session: Session) : ViewModel() {
    private val _state = MutableStateFlow(CardListState())
    val state: StateFlow<CardListState> = _state.asStateFlow()

    fun load() {
        viewModelScope.launch {
            try {
                _state.value = CardListState(cards.list())
            } catch (e: AppException) {
                _state.update { it.copy(error = e.message) }
            }
        }
    }

    fun logOut() {
        viewModelScope.launch { session.logOut() }
    }
}

data class NewCardState(
    val title: String = "",
    val titleKorean: String = "",
    val saving: Boolean = false,
    val error: String? = null,
    val createdId: Int? = null,
) {
    val canSave get() = !saving && title.isNotBlank()
}

class NewCardViewModel(private val cards: CardWriter) : ViewModel() {
    private val _state = MutableStateFlow(NewCardState())
    val state: StateFlow<NewCardState> = _state.asStateFlow()

    fun setTitle(v: String) = _state.update { it.copy(title = v) }
    fun setTitleKorean(v: String) = _state.update { it.copy(titleKorean = v) }

    fun save() {
        val s = _state.value
        if (!s.canSave) return
        _state.update { it.copy(saving = true, error = null) }
        viewModelScope.launch {
            try {
                val card = cards.create(NewCard(titleOriginal = s.title, titleKorean = s.titleKorean))
                _state.update { it.copy(createdId = card.id) }
            } catch (e: AppException) {
                _state.update { it.copy(saving = false, error = e.message) }
            }
        }
    }
}

/** 편집 중인 값. 날짜는 다 적기 전까지 틀린 글자일 수 있어서 문자열로 들고 있는다. */
data class CardDraft(
    val titleOriginal: String,
    val titleKorean: String,
    val status: WatchStatus,
    val rating: Double?,
    val oneLineReview: String,
    val watchedAt: String,
) {
    constructor(c: AnimeCard) : this(
        c.titleOriginal, c.titleKorean.orEmpty(), c.status, c.rating, c.oneLineReview.orEmpty(), c.watchedAt?.toString().orEmpty(),
    )

    private val dateOrNull: LocalDate?
        get() = try {
            LocalDate.parse(watchedAt.trim())
        } catch (_: DateTimeParseException) {
            null
        }

    val dateInvalid get() = watchedAt.isNotBlank() && dateOrNull == null

    fun toEdit() = CardEdit(titleOriginal, titleKorean, status, rating, oneLineReview, dateOrNull)
}

data class CardDetailState(
    val card: AnimeCard? = null,
    val draft: CardDraft? = null,
    val busy: Boolean = false,
    val error: String? = null,
    val closed: Boolean = false,
) {
    val dirty get() = card != null && draft != null && draft != CardDraft(card)
    val canSave get() = dirty && !busy && draft?.dateInvalid == false && draft.titleOriginal.isNotBlank()
}

class CardDetailViewModel(private val cards: CardRepository, private val id: Int) : ViewModel() {
    private val _state = MutableStateFlow(CardDetailState())
    val state: StateFlow<CardDetailState> = _state.asStateFlow()

    init {
        load()
    }

    fun load() = run {
        val card = cards.get(id) ?: throw CardNotFoundException()
        _state.update { CardDetailState(card, CardDraft(card)) }
    }

    fun edit(change: CardDraft.() -> CardDraft) = _state.update { it.copy(draft = it.draft?.change()) }

    fun save() {
        val s = _state.value
        if (!s.canSave) return
        run {
            val saved = cards.update(id, s.draft!!.toEdit())
            _state.update { CardDetailState(saved, CardDraft(saved)) }
        }
    }

    fun delete() = run {
        cards.delete(id)
        _state.update { it.copy(closed = true) }
    }

    private fun run(work: suspend () -> Unit) {
        if (_state.value.busy) return
        _state.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            try {
                work()
                _state.update { it.copy(busy = false) }
            } catch (e: AppException) {
                _state.update { it.copy(busy = false, error = e.message) }
            }
        }
    }
}
