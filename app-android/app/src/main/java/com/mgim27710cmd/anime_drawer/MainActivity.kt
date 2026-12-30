package com.mgim27710cmd.anime_drawer

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.mgim27710cmd.anime_drawer.ui.AppRoot
import com.mgim27710cmd.anime_drawer.ui.AppTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val container = (application as AnimeDrawerApp).container
        setContent { AppTheme { AppRoot(container) } }
    }
}
