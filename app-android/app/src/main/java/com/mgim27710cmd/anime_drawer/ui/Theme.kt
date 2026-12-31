package com.mgim27710cmd.anime_drawer.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val StarColor = Color(0xFFFFB400)
val StarEmptyColor = Color(0xFFD9D9DE)

/** 밝은 테마 하나, 포인트 색 하나만 쓴다. */
private val Colors = lightColorScheme(
    primary = Color(0xFFFF6B4A),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFFF6B4A),
    onPrimaryContainer = Color.White,
    secondaryContainer = Color(0xFFFF6B4A),
    onSecondaryContainer = Color.White,
    background = Color.White,
    onBackground = Color(0xFF16161A),
    surface = Color.White,
    onSurface = Color(0xFF16161A),
    surfaceVariant = Color(0xFFF4F4F6),
    onSurfaceVariant = Color(0xFF6B6B76),
    outline = Color(0xFFC9C9D1),
    error = Color(0xFFD93B3B),
)

@Composable
fun AppTheme(content: @Composable () -> Unit) = MaterialTheme(colorScheme = Colors, content = content)
