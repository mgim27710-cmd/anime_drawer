package com.mgim27710cmd.anime_drawer.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.mgim27710cmd.anime_drawer.domain.*

private const val CARDS = 0
private const val COLLECTIONS = 1

@Composable
fun HomeScreen(vm: HomeViewModel, onOpenCard: (Int) -> Unit, onAddCard: () -> Unit, onOpenCollection: (Int) -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable { mutableIntStateOf(CARDS) }
    var askLogOut by remember { mutableStateOf(false) }
    var askName by remember { mutableStateOf(false) }
    LaunchedEffect(vm) { vm.load() } // 다른 화면에서 돌아올 때마다 다시 읽는다.
    LaunchedEffect(s.createdCollectionId) {
        s.createdCollectionId?.let {
            vm.consumeCreated()
            onOpenCollection(it)
        }
    }

    Scaffold(
        topBar = { TopBar("애니 서랍") { TextButton({ askLogOut = true }) { Text("로그아웃") } } },
        floatingActionButton = {
            val label = if (tab == CARDS) "카드 추가" else "컬렉션 만들기"
            FloatingActionButton({ if (tab == CARDS) onAddCard() else askName = true }, Modifier.semantics { contentDescription = label }) {
                Text("＋", fontSize = 24.sp)
            }
        },
    ) { insets ->
        Column(Modifier.fillMaxSize().padding(insets)) {
            PrimaryTabRow(tab) {
                Tab(tab == CARDS, { tab = CARDS }, text = { Text("카드") })
                Tab(tab == COLLECTIONS, { tab = COLLECTIONS }, text = { Text("컬렉션") })
            }
            s.error?.let {
                Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    ErrorText(it)
                    TextButton({ vm.load() }) { Text("다시 시도") }
                }
            }
            when {
                s.cards == null -> if (s.error == null) Centered { CircularProgressIndicator() }
                tab == CARDS -> CardsTab(s, vm::setQuery, onOpenCard)
                else -> CollectionsTab(s, onOpenCollection)
            }
        }
    }
    if (askLogOut) ConfirmDialog("로그아웃", "이 기기에서 로그아웃할까요?", "로그아웃", vm::logOut) { askLogOut = false }
    if (askName) NameDialog("새 컬렉션", "", "만들기", { vm.createCollection(it) }) { askName = false }
}

@Composable
private fun CardsTab(s: HomeState, setQuery: (CardQuery.() -> CardQuery) -> Unit, onOpen: (Int) -> Unit) {
    if (s.cards.isNullOrEmpty()) {
        EmptyMessage("서랍이 비어 있어요", "아래 + 버튼으로 첫 카드를 만들어 보세요.")
        return
    }
    val q = s.query
    // 한글을 조합하는 중에 글자가 깨지지 않게 입력 중인 글자는 화면이 직접 들고 있는다.
    var text by remember { mutableStateOf(q.text) }
    val search = { v: String ->
        text = v
        setQuery { copy(text = v) }
    }
    OutlinedTextField(
        text, search, Modifier.fillMaxWidth().padding(16.dp, 8.dp),
        placeholder = { Text("내 카드에서 제목 찾기") }, singleLine = true,
        trailingIcon = if (text.isEmpty()) null else ({ TextButton({ search("") }) { Text("지우기") } }),
    )
    Row(
        Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        ChoiceChip("정렬", CardSort.entries.map { it to it.label }, q.sort, active = q.sort != CardSort.NEWEST) { setQuery { copy(sort = it) } }
        ChoiceChip("상태", listOf(null to "모든 상태") + WatchStatus.entries.map { it to it.label }, q.status) { setQuery { copy(status = it) } }
        ChoiceChip("별점", listOf(null to "모든 별점") + listOf(4.5, 4.0, 3.0, 2.0).map { it to "★ $it 이상" }, q.minRating) { setQuery { copy(minRating = it) } }
        if (s.collections.isNotEmpty()) {
            ChoiceChip("컬렉션", listOf(null to "모든 컬렉션") + s.collections.map { it.id to it.name }, q.collectionId) { setQuery { copy(collectionId = it) } }
        }
    }
    if (s.visibleCards.isEmpty()) {
        EmptyMessage("조건에 맞는 카드가 없어요", "필터를 바꾸거나 풀어 보세요.") {
            Button({ text = ""; setQuery { CardQuery(sort = sort) } }) { Text("필터 풀기") }
        }
        return
    }
    if (q.isFiltering) {
        Text("${s.visibleCards.size}장", Modifier.padding(horizontal = 16.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    CardGrid(s.visibleCards, onOpen)
}

private val CardSort.label
    get() = when (this) {
        CardSort.NEWEST -> "최근 추가순"
        CardSort.RATING -> "별점 높은순"
        CardSort.TITLE -> "제목순"
        CardSort.WATCHED -> "최근 시청순"
    }

/** 누르면 목록이 펼쳐지는 필터 하나. 고른 값이 있으면 그 이름을, 없으면 [name] 을 보여 준다. */
@Composable
private fun <T> ChoiceChip(name: String, options: List<Pair<T, String>>, value: T, active: Boolean = value != null, onChange: (T) -> Unit) {
    var open by remember { mutableStateOf(false) }
    val label = options.find { it.first == value }?.second.takeIf { active } ?: name
    Box {
        FilterChip(active, { open = true }, label = { Text("$label ▾") })
        DropdownMenu(open, { open = false }) {
            options.forEach { (option, text) ->
                DropdownMenuItem(
                    text = { Text(text, fontWeight = if (option == value) FontWeight.Bold else null) },
                    onClick = {
                        open = false
                        onChange(option)
                    },
                )
            }
        }
    }
}

@Composable
private fun CollectionsTab(s: HomeState, onOpen: (Int) -> Unit) {
    if (s.collections.isEmpty()) {
        EmptyMessage("컬렉션이 없어요", "아래 + 버튼으로 \"올해 최고작\" 같은 묶음을 만들어 보세요.")
        return
    }
    LazyColumn(contentPadding = PaddingValues(top = 8.dp, bottom = 96.dp)) {
        items(s.collections, key = CardCollection::id) { c ->
            val cards = remember(c, s.cards) { c.cardsFrom(s.cards.orEmpty()) }
            Column(Modifier.fillMaxWidth().clickable { onOpen(c.id) }.padding(16.dp, 10.dp)) {
                Text(c.name, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text("${cards.size}장", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (cards.isNotEmpty()) {
                    Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        cards.take(4).forEach { Poster(it.posterUrl, it.displayTitle, Modifier.weight(1f)) }
                        repeat(4 - cards.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
        }
    }
}
