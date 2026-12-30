package com.mgim27710cmd.anime_drawer.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.mgim27710cmd.anime_drawer.domain.AnimeCard
import com.mgim27710cmd.anime_drawer.domain.CardSource
import java.time.LocalDate

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun TopBar(title: String, onBack: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {}) = TopAppBar(
    title = { Text(title, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis) },
    navigationIcon = {
        if (onBack != null) TextButton(onBack, Modifier.semantics { contentDescription = "뒤로" }) { Text("←", fontSize = 22.sp) }
    },
    actions = actions,
)

@Composable
fun CardListScreen(vm: CardListViewModel, onOpen: (Int) -> Unit, onAdd: () -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    var askLogOut by remember { mutableStateOf(false) }
    LaunchedEffect(vm) { vm.load() } // 추가·편집하고 돌아올 때마다 다시 읽는다.

    Scaffold(
        topBar = { TopBar("애니 서랍") { TextButton({ askLogOut = true }) { Text("로그아웃") } } },
        floatingActionButton = {
            FloatingActionButton(onAdd, Modifier.semantics { contentDescription = "카드 추가" }) { Text("＋", fontSize = 24.sp) }
        },
    ) { insets ->
        Column(Modifier.fillMaxSize().padding(insets)) {
            s.error?.let {
                Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    ErrorText(it)
                    TextButton(vm::load) { Text("다시 시도") }
                }
            }
            val cards = s.cards
            when {
                cards == null -> if (s.error == null) Centered { CircularProgressIndicator() }
                cards.isEmpty() -> Centered {
                    Text("서랍이 비어 있어요", fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("아래 + 버튼으로 첫 카드를 만들어 보세요.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                else -> LazyVerticalGrid(
                    GridCells.Fixed(3),
                    contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 96.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    items(cards, key = AnimeCard::id) { CardCell(it) { onOpen(it.id) } }
                }
            }
        }
    }
    if (askLogOut) ConfirmDialog("로그아웃", "이 기기에서 로그아웃할까요?", "로그아웃", vm::logOut) { askLogOut = false }
}

@Composable
private fun CardCell(card: AnimeCard, onClick: () -> Unit) {
    Column(Modifier.clickable(onClick = onClick)) {
        Poster(card.posterUrl, card.displayTitle, Modifier.fillMaxWidth())
        Text(card.displayTitle, Modifier.padding(top = 4.dp), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(
            card.rating?.let { "★ $it" } ?: card.status.label,
            fontSize = 12.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
internal fun Centered(content: @Composable ColumnScope.() -> Unit) = Column(
    Modifier.fillMaxSize().padding(24.dp),
    verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically),
    horizontalAlignment = Alignment.CenterHorizontally,
    content = content,
)

@Composable
private fun FormColumn(insets: PaddingValues, content: @Composable ColumnScope.() -> Unit) = Column(
    Modifier
        .fillMaxSize()
        .padding(insets)
        .consumeWindowInsets(insets)
        .imePadding()
        .verticalScroll(rememberScrollState())
        .padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
    content = content,
)

/** 검색에 없는 작품을 직접 넣는 화면. 별점과 감상은 저장한 뒤 상세 화면에서 채운다. */
@Composable
fun NewCardScreen(vm: NewCardViewModel, onCreated: (Int) -> Unit, onBack: () -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    LaunchedEffect(s.createdId) { s.createdId?.let(onCreated) }

    Scaffold(topBar = { TopBar("직접 입력", onBack) }) { insets ->
        FormColumn(insets) {
            OutlinedTextField(s.title, vm::setTitle, Modifier.fillMaxWidth(), label = { Text("제목 (필수)") }, singleLine = true)
            OutlinedTextField(s.titleKorean, vm::setTitleKorean, Modifier.fillMaxWidth(), label = { Text("한국어 제목") }, singleLine = true)
            s.error?.let { ErrorText(it) }
            Button(vm::save, Modifier.fillMaxWidth().height(50.dp), enabled = s.canSave) { Text("저장") }
        }
    }
}

@Composable
fun CardDetailScreen(vm: CardDetailViewModel, onBack: () -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    var askDelete by remember { mutableStateOf(false) }
    LaunchedEffect(s.closed) { if (s.closed) onBack() }

    val card = s.card
    val d = s.draft
    Scaffold(topBar = { TopBar(card?.displayTitle ?: "카드", onBack) }) { insets ->
        if (card == null || d == null) {
            Column(Modifier.padding(insets)) {
                Centered {
                    val error = s.error
                    if (error == null) CircularProgressIndicator() else {
                        ErrorText(error)
                        TextButton(vm::load) { Text("다시 시도") }
                    }
                }
            }
            return@Scaffold
        }
        FormColumn(insets) {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Poster(card.posterUrl, card.displayTitle, Modifier.width(110.dp))
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(card.displayTitle, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    val muted = MaterialTheme.colorScheme.onSurfaceVariant
                    if (card.displayTitle != card.titleOriginal) Text(card.titleOriginal, color = muted)
                    airingText(card.year, card.season, card.episodes).let { if (it.isNotEmpty()) Text(it, color = muted) }
                    if (card.source != CardSource.MANUAL) Text("작품 정보: ${card.source.label}", color = muted, fontSize = 12.sp)
                }
            }
            FieldLabel("별점")
            RatingInput(d.rating) { vm.edit { copy(rating = it) } }
            FieldLabel("시청 상태")
            StatusPicker(d.status) { vm.edit { copy(status = it) } }
            OutlinedTextField(
                d.oneLineReview, { v -> vm.edit { copy(oneLineReview = v.take(200)) } }, Modifier.fillMaxWidth(),
                label = { Text("한 줄 감상") }, singleLine = true,
            )
            OutlinedTextField(
                d.watchedAt, { v -> vm.edit { copy(watchedAt = v.take(10)) } }, Modifier.fillMaxWidth(),
                label = { Text("시청 완료일") }, singleLine = true, isError = d.dateInvalid,
                placeholder = { Text("2026-12-30") },
                supportingText = if (d.dateInvalid) ({ Text("2026-12-30 같은 형식으로 적어 주세요.") }) else null,
                trailingIcon = { TextButton({ vm.edit { copy(watchedAt = LocalDate.now().toString()) } }) { Text("오늘") } },
            )
            OutlinedTextField(d.titleOriginal, { v -> vm.edit { copy(titleOriginal = v) } }, Modifier.fillMaxWidth(), label = { Text("제목") }, singleLine = true)
            OutlinedTextField(d.titleKorean, { v -> vm.edit { copy(titleKorean = v) } }, Modifier.fillMaxWidth(), label = { Text("한국어 제목") }, singleLine = true)
            card.synopsis?.let {
                FieldLabel("줄거리")
                Text(it, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            s.error?.let { ErrorText(it) }
            Button(vm::save, Modifier.fillMaxWidth().height(50.dp), enabled = s.canSave) { Text(if (s.dirty) "저장" else "저장됨") }
            TextButton({ askDelete = true }, Modifier.fillMaxWidth(), enabled = !s.busy) {
                Text("카드 삭제", color = MaterialTheme.colorScheme.error)
            }
        }
    }
    if (askDelete) {
        ConfirmDialog("카드 삭제", "\"${card?.displayTitle}\" 카드를 지울까요? 되돌릴 수 없어요.", "삭제", { vm.delete() }) { askDelete = false }
    }
}
