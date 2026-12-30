package com.mgim27710cmd.anime_drawer

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.CompositionLocalProvider
import com.mgim27710cmd.anime_drawer.ui.AppRoot
import com.mgim27710cmd.anime_drawer.ui.AppTheme
import com.mgim27710cmd.anime_drawer.ui.LocalPosterLoader

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val container = (application as AnimeDrawerApp).container
        setContent {
            AppTheme {
                CompositionLocalProvider(LocalPosterLoader provides container.posters) { AppRoot(container) }
            }
        }
    }
}
