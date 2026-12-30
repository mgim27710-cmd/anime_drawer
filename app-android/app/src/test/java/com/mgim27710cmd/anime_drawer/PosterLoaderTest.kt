package com.mgim27710cmd.anime_drawer

import android.graphics.Bitmap
import com.mgim27710cmd.anime_drawer.data.CachingPosterLoader
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.ByteArrayOutputStream
import java.io.IOException

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], application = android.app.Application::class)
class PosterLoaderTest {
    @get:Rule val folder = TemporaryFolder()

    private val png = ByteArrayOutputStream().also {
        Bitmap.createBitmap(1000, 1500, Bitmap.Config.ARGB_8888).compress(Bitmap.CompressFormat.PNG, 100, it)
    }.toByteArray()

    @Test fun `한 번 받은 포스터는 앱을 다시 켜도 인터넷 없이 보이고, 큰 그림은 줄인다`() = runBlocking {
        var downloads = 0
        val first = CachingPosterLoader(folder.root) { downloads++; png }
        assertNull(first.cached("u"))
        assertEquals(500, first.load("u")!!.width)
        assertNotNull(first.cached("u"))
        assertNotNull(CachingPosterLoader(folder.root) { throw IOException() }.load("u"))
        assertEquals(1, downloads)
    }

    @Test fun `받지 못하거나 그림이 아니면 null 이고 파일을 남기지 않는다`() = runBlocking {
        assertNull(CachingPosterLoader(folder.root) { throw IOException() }.load("u"))
        assertNull(CachingPosterLoader(folder.root) { "<html>".toByteArray() }.load("u"))
        assertNull(CachingPosterLoader(folder.root).load("http://example.com/a.jpg"))
        assertEquals(0, folder.root.list()!!.size)
    }
}
