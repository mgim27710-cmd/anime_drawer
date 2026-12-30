package com.mgim27710cmd.anime_drawer.data

import com.mgim27710cmd.anime_drawer.domain.*
import org.json.JSONObject
import java.net.URLEncoder

class HttpAuthRepository(private val api: ApiClient) : AuthRepository {
    override suspend fun signUp(email: String, password: String) = tokenFrom("/auth/signup", email, password)

    override suspend fun logIn(email: String, password: String) = tokenFrom("/auth/login", email, password)

    override suspend fun logOut(token: String) {
        api.send("POST", "/auth/logout", token = token)
    }

    private suspend fun tokenFrom(path: String, email: String, password: String): String =
        api.send("POST", path, JSONObject().put("email", email).put("password", password)).getString("token")
}

/** 로그인 토큰을 붙여 보낸다. 서버가 토큰을 거절하면(401) [onUnauthorized] 로 알린다. */
class AuthorizedApi(
    private val api: ApiClient,
    private val token: () -> String?,
    private val onUnauthorized: (rejectedToken: String) -> Unit,
) {
    suspend fun send(method: String, path: String, body: JSONObject? = null): JSONObject {
        val used = token()
        try {
            return api.send(method, path, body, used)
        } catch (e: ApiException) {
            if (e.status == 401 && used != null) onUnauthorized(used)
            throw e
        }
    }
}

class HttpAnimeRepository(private val api: AuthorizedApi) : AnimeRepository {
    override suspend fun search(query: String): List<Anime> {
        val found = api.send("GET", "/anime?q=" + URLEncoder.encode(query.trim(), "UTF-8")).getJSONArray("anime")
        return List(found.length()) { found.getJSONObject(it).toAnime() }
    }
}

/** 서버에 카드를 저장한다. 서버 오류를 도메인 오류로 바꿔서 화면은 저장 방식을 몰라도 된다. */
class HttpCardRepository(private val api: AuthorizedApi) : CardRepository {
    override suspend fun get(id: Int): AnimeCard? = try {
        send("GET", "/cards/$id").getJSONObject("card").toCard()
    } catch (_: CardNotFoundException) {
        null
    }

    override suspend fun list(): List<AnimeCard> {
        val cards = send("GET", "/cards").getJSONArray("cards")
        return List(cards.length()) { cards.getJSONObject(it).toCard() }
    }

    override suspend fun create(card: NewCard) =
        send("POST", "/cards", CardRules.prepare(card).toJson()).getJSONObject("card").toCard()

    override suspend fun update(id: Int, edit: CardEdit) =
        send("PATCH", "/cards/$id", CardRules.prepare(edit).toJson()).getJSONObject("card").toCard()

    override suspend fun delete(id: Int) {
        send("DELETE", "/cards/$id")
    }

    private suspend fun send(method: String, path: String, body: JSONObject? = null): JSONObject {
        try {
            return api.send(method, path, body)
        } catch (e: ApiException) {
            throw when (e.code) {
                "validation" -> CardValidationException(e.message)
                "duplicate" -> DuplicateCardException(e.body.optInt("existingId"))
                "card_not_found" -> CardNotFoundException()
                else -> e
            }
        }
    }
}
