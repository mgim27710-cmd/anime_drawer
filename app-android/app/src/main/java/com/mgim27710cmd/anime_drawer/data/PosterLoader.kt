package com.mgim27710cmd.anime_drawer.data

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** 포스터 그림을 가져온다. 못 가져오면 null 이고, 화면은 제목을 대신 보여 준다. */
interface PosterLoader {
    /** 이미 메모리에 있으면 바로 돌려준다(목록을 넘길 때 깜빡이지 않게). */
    fun cached(url: String): Bitmap?
    suspend fun load(url: String): Bitmap?
}

/** 메모리 → 기기 파일 → 인터넷 순서로 찾는다. 파일은 캐시 폴더에 둬서 안드로이드가 필요할 때 지울 수 있다. */
class CachingPosterLoader(private val dir: File, private val download: (String) -> ByteArray = ::downloadHttps) : PosterLoader {
    private val memory = object : LruCache<String, Bitmap>((Runtime.getRuntime().maxMemory() / 8).toInt()) {
        override fun sizeOf(key: String, value: Bitmap) = value.byteCount
    }
    private val slots = Semaphore(4)

    override fun cached(url: String): Bitmap? = memory.get(url)

    override suspend fun load(url: String): Bitmap? = cached(url) ?: slots.withPermit {
        cached(url) ?: withContext(Dispatchers.IO) { fromFile(url) ?: fromNetwork(url) }?.also { memory.put(url, it) }
    }

    private fun fromFile(url: String): Bitmap? {
        val file = fileFor(url)
        if (!file.exists()) return null
        val bitmap = decode(file.readBytes())
        if (bitmap == null) file.delete() else file.setLastModified(System.currentTimeMillis())
        return bitmap
    }

    private fun fromNetwork(url: String): Bitmap? = try {
        val bytes = download(url)
        decode(bytes)?.also { save(url, bytes) }
    } catch (_: IOException) {
        null
    }

    private fun save(url: String, bytes: ByteArray) {
        dir.mkdirs()
        // 쓰다가 꺼져도 반쪽 파일이 남지 않게 다른 이름으로 쓴 뒤 바꾼다.
        val temp = File.createTempFile("poster", null, dir)
        temp.writeBytes(bytes)
        if (!temp.renameTo(fileFor(url))) temp.delete()
        trim()
    }

    private fun trim() {
        val files = dir.listFiles().orEmpty().sortedByDescending(File::lastModified)
        var total = 0L
        for (f in files) {
            total += f.length()
            if (total > MAX_DISK_BYTES) f.delete()
        }
    }

    private fun decode(bytes: ByteArray): Bitmap? {
        val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, size)
        var sample = 1
        while (size.outWidth / (sample * 2) >= TARGET_WIDTH) sample *= 2
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
    }

    private fun fileFor(url: String): File {
        val hash = MessageDigest.getInstance("SHA-256").digest(url.toByteArray())
        return File(dir, hash.joinToString("") { "%02x".format(it) })
    }

    private companion object {
        const val TARGET_WIDTH = 360
        const val MAX_DISK_BYTES = 50L * 1024 * 1024
    }
}

private const val MAX_POSTER_BYTES = 5 * 1024 * 1024

private fun downloadHttps(url: String): ByteArray {
    if (!url.startsWith("https://")) throw IOException("https 주소만 받는다")
    val conn = URL(url).openConnection() as HttpURLConnection
    try {
        conn.connectTimeout = 10_000
        conn.readTimeout = 10_000
        if (conn.responseCode != 200) throw IOException("응답 ${conn.responseCode}")
        // 길이를 알려 주지 않는 서버도 있어서, 실제로 읽으면서 크기를 제한한다.
        val out = java.io.ByteArrayOutputStream()
        conn.inputStream.use { input ->
            val buffer = ByteArray(16 * 1024)
            while (true) {
                val n = input.read(buffer)
                if (n < 0) break
                out.write(buffer, 0, n)
                if (out.size() > MAX_POSTER_BYTES) throw IOException("그림이 너무 크다")
            }
        }
        return out.toByteArray()
    } finally {
        conn.disconnect()
    }
}
