package com.mgim27710cmd.anime_drawer.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.content.edit
import com.mgim27710cmd.anime_drawer.domain.ServerAddress
import com.mgim27710cmd.anime_drawer.domain.TokenStore
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val PREFS = "anime_drawer"

/** 토큰을 Android Keystore 의 키로 암호화(AES-GCM)해서 보관한다. 키는 기기 밖으로 꺼낼 수 없다. */
class KeystoreTokenStore(context: Context) : TokenStore {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    override fun read(): String? {
        val saved = prefs.getString(KEY, null) ?: return null
        return try {
            val bytes = Base64.decode(saved, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes, 0, IV_SIZE))
            cipher.doFinal(bytes, IV_SIZE, bytes.size - IV_SIZE).decodeToString()
        } catch (_: GeneralSecurityException) {
            clear() // 키가 사라졌거나 값이 깨졌다. 다시 로그인하면 된다.
            null
        } catch (_: IllegalArgumentException) {
            clear()
            null
        }
    }

    override fun write(token: String) {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val bytes = cipher.iv + cipher.doFinal(token.toByteArray())
        prefs.edit { putString(KEY, Base64.encodeToString(bytes, Base64.NO_WRAP)) }
    }

    override fun clear() = prefs.edit { remove(KEY) }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(spec) }.generateKey()
    }

    private companion object {
        const val KEY = "token"
        const val ALIAS = "session_token"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val IV_SIZE = 12
    }
}

/** 출시용 앱: 빌드할 때 정한 주소만 쓴다. */
class FixedServerAddress(private val url: String) : ServerAddress {
    override fun get() = url
    override fun set(url: String) = Unit
}

/** 개발용 앱: 로그인 화면에서 PC 주소로 바꿀 수 있다. */
class EditableServerAddress(context: Context, private val default: String) : ServerAddress {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    override fun get(): String = prefs.getString("server_url", null) ?: default

    override fun set(url: String) = prefs.edit { putString("server_url", normalizeServerUrl(url)) }
}

/** '192.168.0.5:3000' 처럼 적어도 되게 앞뒤를 정리한다. */
internal fun normalizeServerUrl(raw: String): String? {
    val url = raw.trim().trimEnd('/')
    return when {
        url.isEmpty() -> null
        "://" in url -> url
        else -> "http://$url"
    }
}
