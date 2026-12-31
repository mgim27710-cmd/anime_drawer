package com.mgim27710cmd.anime_drawer.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.mgim27710cmd.anime_drawer.domain.Anime

/** 작품을 찾아 카드로 담는 화면. 찾지 못해도 언제나 직접 입력으로 넘어갈 수 있다. */
@Composable
fun SearchScreen(vm: SearchViewModel, onOpenCard: (Int) -> Unit, onManual: () -> Unit, onBack: () -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    val focus = LocalFocusManager.current
    LaunchedEffect(s.openCardId) { s.openCardId?.let(onOpenCard) }
    val search = {
        focus.clearFocus()
        vm.search()
    }

    Scaffold(topBar = { TopBar("작품 추가", onBack) { TextButton(onManual) { Text("직접 입력") } } }) { insets ->
        Column(Modifier.fillMaxSize().padding(insets).consumeWindowInsets(insets).imePadding()) {
            OutlinedTextField(
                s.query, vm::setQuery, Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                label = { Text("작품 제목") }, singleLine = true,
                supportingText = { Text("한국어로 안 나오면 영어나 로마자 제목으로 찾아 보세요.") },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions { search() },
                trailingIcon = { TextButton(search, enabled = !s.busy && s.query.isNotBlank()) { Text("검색") } },
            )
            if (s.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            s.error?.let { ErrorText(it, Modifier.padding(16.dp)) }

            val results = s.results ?: return@Column
            if (results.isEmpty()) {
                Centered {
                    Text("찾은 작품이 없어요", fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("영어 제목으로 다시 찾거나 직접 입력해 보세요.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Button(onManual) { Text("직접 입력하기") }
                }
                return@Column
            }
            LazyColumn(contentPadding = PaddingValues(bottom = 24.dp)) {
                items(results, key = { "${it.source}-${it.sourceId}" }) { ResultRow(it, enabled = !s.busy) { vm.add(it) } }
                item {
                    Text(
                        "작품 정보와 포스터: ${results.map { it.source.label }.distinct().joinToString()}",
                        Modifier.padding(16.dp),
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
private fun ResultRow(anime: Anime, enabled: Boolean, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(enabled, onClickLabel = "카드로 담기", onClick = onClick).padding(16.dp, 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        val title = anime.titleKorean ?: anime.titleEnglish ?: anime.titleOriginal
        val muted = MaterialTheme.colorScheme.onSurfaceVariant
        Poster(anime.posterUrl, "", Modifier.width(56.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (title != anime.titleOriginal) Text(anime.titleOriginal, fontSize = 13.sp, color = muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(airingText(anime.year, anime.season, anime.episodes), fontSize = 13.sp, color = muted)
        }
    }
}
