package com.mgim27710cmd.anime_drawer.data

import com.mgim27710cmd.anime_drawer.domain.AppException
import com.mgim27710cmd.anime_drawer.domain.NetworkException
import com.mgim27710cmd.anime_drawer.domain.ServerAddress
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException

/** 서버가 거절한 요청. [code] 는 서버가 정한 오류 이름(validation, duplicate 등). */
class ApiException(val status: Int, val code: String, message: String, val body: JSONObject) : AppException(message)

/** 서버와 JSON 을 주고받는다. 2xx 가 아니면 [ApiException], 연결이 안 되면 [NetworkException]. */
class ApiClient(
    private val server: ServerAddress,
    private val transport: HttpTransport,
    private val io: CoroutineDispatcher = Dispatchers.IO,
) {
    suspend fun send(method: String, path: String, body: JSONObject? = null, token: String? = null): JSONObject {
        val base = server.get()
        val headers = buildMap {
            if (body != null) put("Content-Type", "application/json; charset=utf-8")
            if (token != null) put("Authorization", "Bearer $token")
        }
        val res = try {
            withContext(io) { transport.send(HttpRequest(method, base + path, headers, body?.toString())) }
        } catch (_: IOException) {
            throw NetworkException(base)
        }
        val json = try {
            if (res.body.isBlank()) JSONObject() else JSONObject(res.body)
        } catch (_: JSONException) {
            throw ApiException(res.status, "bad_response", "서버 응답을 읽을 수 없어요.", JSONObject())
        }
        if (res.status !in 200..299) {
            throw ApiException(res.status, json.optString("error"), json.optString("message").ifEmpty { "요청에 실패했어요." }, json)
        }
        return json
    }
}
