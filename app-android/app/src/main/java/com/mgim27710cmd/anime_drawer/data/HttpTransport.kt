package com.mgim27710cmd.anime_drawer.data

import java.net.HttpURLConnection
import java.net.URL

data class HttpRequest(val method: String, val url: String, val headers: Map<String, String>, val body: String?)
data class HttpResponse(val status: Int, val body: String)

/** 요청 하나를 보내고 답을 받는다. 연결에 실패하면 IOException. */
fun interface HttpTransport {
    fun send(request: HttpRequest): HttpResponse
}

/** 안드로이드에 들어 있는 HttpURLConnection 을 쓴다(추가 라이브러리 없음). */
class UrlConnectionTransport(private val timeoutMs: Int = 10_000) : HttpTransport {
    override fun send(request: HttpRequest): HttpResponse {
        val conn = URL(request.url).openConnection() as HttpURLConnection
        try {
            conn.requestMethod = request.method
            conn.connectTimeout = timeoutMs
            conn.readTimeout = timeoutMs
            // 토큰이 다른 주소로 따라가지 않도록 자동 이동을 끈다.
            conn.instanceFollowRedirects = false
            request.headers.forEach(conn::setRequestProperty)
            request.body?.let { body ->
                conn.doOutput = true
                conn.outputStream.use { it.write(body.toByteArray()) }
            }
            val status = conn.responseCode
            val stream = if (status >= 400) conn.errorStream else conn.inputStream
            return HttpResponse(status, stream?.use { it.readBytes().decodeToString() }.orEmpty())
        } finally {
            conn.disconnect()
        }
    }
}
