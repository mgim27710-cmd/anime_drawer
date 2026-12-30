package com.mgim27710cmd.anime_drawer.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mgim27710cmd.anime_drawer.data.PosterLoader
import com.mgim27710cmd.anime_drawer.domain.CardCollection
import com.mgim27710cmd.anime_drawer.domain.CardSource
import com.mgim27710cmd.anime_drawer.domain.Season
import com.mgim27710cmd.anime_drawer.domain.WatchStatus

val WatchStatus.label
    get() = when (this) {
        WatchStatus.WATCHING -> "보는 중"
        WatchStatus.COMPLETED -> "완료"
        WatchStatus.WISHLIST -> "보고 싶음"
    }

val CardSource.label
    get() = when (this) {
        CardSource.MANUAL -> "직접 입력"
        CardSource.KITSU -> "Kitsu"
        CardSource.JIKAN -> "MyAnimeList (Jikan)"
    }

private val Season.label
    get() = when (this) {
        Season.WINTER -> "겨울"
        Season.SPRING -> "봄"
        Season.SUMMER -> "여름"
        Season.FALL -> "가을"
    }

/** 예: "2023년 가을 · 28화". 모르는 것은 뺀다. */
fun airingText(year: Int?, season: Season?, episodes: Int?): String {
    val aired = year?.let { y -> listOfNotNull("${y}년", season?.label).joinToString(" ") }
    return listOfNotNull(aired, episodes?.let { "${it}화" }).joinToString(" · ")
}

@Composable
fun ErrorText(message: String, modifier: Modifier = Modifier) =
    Text(message, modifier, color = MaterialTheme.colorScheme.error, fontSize = 13.sp)

/** 포스터를 어디서 가져올지는 앱 시작 지점에서 정해 넣어 준다. */
val LocalPosterLoader = staticCompositionLocalOf<PosterLoader?> { null }

/** 포스터. 그림이 없거나 못 가져오면 제목을 보여 준다. */
@Composable
fun Poster(url: String?, title: String, modifier: Modifier = Modifier) {
    val loader = LocalPosterLoader.current
    val image by produceState(url?.let { loader?.cached(it) }, url, loader) {
        value = url?.let { loader?.load(it) }
    }
    Box(
        modifier
            .aspectRatio(2f / 3f)
            .clip(RoundedCornerShape(10.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant),
        contentAlignment = Alignment.Center,
    ) {
        image?.let {
            Image(it.asImageBitmap(), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            return@Box
        }
        Text(
            title,
            Modifier.padding(8.dp).clearAndSetSemantics {}, // 바로 아래에 같은 제목이 있어서 두 번 읽지 않게 한다.
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center,
            maxLines = 4,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

/** 별 5개. 별의 왼쪽 반을 누르면 0.5점, 오른쪽 반을 누르면 1점 단위. */
@Composable
fun RatingInput(value: Double?, onChange: (Double?) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        for (star in 1..5) {
            val filled = ((value ?: 0.0) - (star - 1)).coerceIn(0.0, 1.0).toFloat()
            Box(Modifier.size(46.dp), contentAlignment = Alignment.Center) {
                Star(StarEmptyColor, 1f)
                Star(StarColor, filled)
                Row(Modifier.fillMaxSize()) {
                    for (score in listOf(star - 0.5, star.toDouble())) {
                        Box(
                            Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .semantics { contentDescription = "${score}점" }
                                .clickable { onChange(score) },
                        )
                    }
                }
            }
        }
        Spacer(Modifier.width(8.dp))
        Text(value?.toString() ?: "없음", fontWeight = FontWeight.SemiBold)
        if (value != null) TextButton(onClick = { onChange(null) }) { Text("지우기") }
    }
}

@Composable
private fun Star(color: Color, fraction: Float) = Text(
    "★",
    Modifier
        .clearAndSetSemantics {}
        .drawWithContent { clipRect(right = size.width * fraction) { this@drawWithContent.drawContent() } },
    color = color,
    fontSize = 36.sp,
)

@Composable
fun StatusPicker(value: WatchStatus, onChange: (WatchStatus) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        WatchStatus.entries.forEach { s ->
            FilterChip(selected = s == value, onClick = { onChange(s) }, label = { Text(s.label) })
        }
    }
}

@Composable
fun FieldLabel(text: String) =
    Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)

/** 컬렉션 이름을 묻는 창. */
@Composable
fun NameDialog(title: String, initial: String, action: String, onDone: (String) -> Unit, onDismiss: () -> Unit) {
    var name by rememberSaveable { mutableStateOf(initial) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(name, { name = it.take(CardCollection.MAX_NAME) }, label = { Text("컬렉션 이름") }, singleLine = true)
        },
        confirmButton = { TextButton({ onDismiss(); onDone(name) }, enabled = name.isNotBlank()) { Text(action) } },
        dismissButton = { TextButton(onDismiss) { Text("취소") } },
    )
}

@Composable
fun ConfirmDialog(title: String, body: String, action: String, onConfirm: () -> Unit, onDismiss: () -> Unit) = AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text(title) },
    text = { Text(body) },
    confirmButton = { TextButton(onClick = { onDismiss(); onConfirm() }) { Text(action) } },
    dismissButton = { TextButton(onClick = onDismiss) { Text("취소") } },
)
