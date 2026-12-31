package com.mgim27710cmd.anime_drawer.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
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

/** 컬렉션 하나. 보기, 카드 고르기, 순서 바꾸기를 한 화면에서 오간다. */
@Composable
fun CollectionScreen(vm: CollectionViewModel, onOpenCard: (Int) -> Unit, onBack: () -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    var askName by remember { mutableStateOf(false) }
    var askDelete by remember { mutableStateOf(false) }
    val editing = s.mode != CollectionMode.VIEW
    LaunchedEffect(vm) { vm.load() }
    LaunchedEffect(s.closed) { if (s.closed) onBack() }
    BackHandler(enabled = editing) { vm.cancelEdit() }

    val collection = s.collection
    val title = when (s.mode) {
        CollectionMode.VIEW -> collection?.name ?: "컬렉션"
        CollectionMode.PICK -> "카드 고르기"
        CollectionMode.ORDER -> "순서 바꾸기"
    }
    Scaffold(
        topBar = {
            TopBar(title, if (editing) vm::cancelEdit else onBack) {
                if (editing) {
                    TextButton({ vm.saveEdit() }, enabled = s.dirty && !s.busy) { Text("저장") }
                } else if (collection != null) {
                    if (s.allCards.isNotEmpty()) TextButton({ vm.startEdit(CollectionMode.PICK) }) { Text("고르기") }
                    MoreMenu(
                        buildList {
                            if (s.cards.size > 1) add("순서 바꾸기" to { vm.startEdit(CollectionMode.ORDER) })
                            add("이름 바꾸기" to { askName = true })
                            add("컬렉션 삭제" to { askDelete = true })
                        },
                    )
                }
            }
        },
    ) { insets ->
        Column(Modifier.fillMaxSize().padding(insets)) {
            s.error?.let {
                Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    ErrorText(it)
                    if (!editing) TextButton({ vm.load() }) { Text("다시 시도") }
                }
            }
            when {
                collection == null -> if (s.error == null) Centered { CircularProgressIndicator() }
                s.mode == CollectionMode.PICK -> {
                    Text(
                        "누른 순서대로 담겨요. 다시 누르면 빠져요.",
                        Modifier.padding(horizontal = 16.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    CardGrid(s.allCards, vm::toggle, badge = { card -> (s.draft.indexOf(card.id) + 1).takeIf { it > 0 } })
                }
                s.mode == CollectionMode.ORDER -> OrderList(s.draftCards, vm::move, vm::toggle)
                s.allCards.isEmpty() -> EmptyMessage("담을 카드가 없어요", "먼저 카드를 만든 뒤에 담아 주세요.")
                s.cards.isEmpty() -> EmptyMessage("아직 담은 카드가 없어요", "좋아하는 카드를 골라 담아 보세요.") {
                    Button({ vm.startEdit(CollectionMode.PICK) }) { Text("카드 고르기") }
                }
                else -> CardGrid(s.cards, onOpenCard)
            }
        }
    }
    if (askName && collection != null) NameDialog("이름 바꾸기", collection.name, "바꾸기", { vm.rename(it) }) { askName = false }
    if (askDelete) {
        ConfirmDialog("컬렉션 삭제", "\"${collection?.name}\" 컬렉션을 지울까요? 담긴 카드는 지워지지 않아요.", "삭제", { vm.delete() }) { askDelete = false }
    }
}

@Composable
private fun OrderList(cards: List<AnimeCard>, onMove: (Int, Int) -> Unit, onRemove: (Int) -> Unit) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        itemsIndexed(cards, key = { _, c -> c.id }) { i, card ->
            val title = card.displayTitle
            Row(Modifier.animateItem(), verticalAlignment = Alignment.CenterVertically) {
                Text("${i + 1}", Modifier.width(28.dp), fontWeight = FontWeight.Bold)
                Poster(card.posterUrl, "", Modifier.width(40.dp))
                Text(title, Modifier.weight(1f).padding(horizontal = 12.dp), maxLines = 2, overflow = TextOverflow.Ellipsis)
                TextButton({ onMove(card.id, -1) }, Modifier.semantics { contentDescription = "$title 앞으로" }, enabled = i > 0) { Text("▲") }
                TextButton({ onMove(card.id, 1) }, Modifier.semantics { contentDescription = "$title 뒤로" }, enabled = i < cards.lastIndex) { Text("▼") }
                TextButton({ onRemove(card.id) }, Modifier.semantics { contentDescription = "$title 빼기" }) { Text("빼기") }
            }
        }
    }
}

@Composable
private fun MoreMenu(items: List<Pair<String, () -> Unit>>) {
    var open by remember { mutableStateOf(false) }
    Box {
        TextButton({ open = true }, Modifier.semantics { contentDescription = "더 보기" }) { Text("⋮", fontSize = 20.sp) }
        DropdownMenu(open, { open = false }) {
            items.forEach { (text, action) ->
                DropdownMenuItem(text = { Text(text) }, onClick = {
                    open = false
                    action()
                })
            }
        }
    }
}
