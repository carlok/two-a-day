package io.github.carlok.twoaday

import android.content.res.AssetManager
import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.IOException

/**
 * Serves assets/web under a fixed https origin. A real origin (rather than file://) gives the page
 * working localStorage, and nothing else can be reached: every other request gets an empty 404.
 * appassets.androidplatform.net is the name Google reserves for exactly this use.
 */
class WebAssets(private val assets: AssetManager) {

    fun open(url: Uri): WebResourceResponse {
        val path = pathOf(url.scheme, url.host, url.path) ?: return missing()
        return try {
            val (type, charset) = typeOf(path)
            WebResourceResponse(type, charset, assets.open("web/$path"))
        } catch (_: IOException) {
            missing()
        }
    }

    private fun missing() = WebResourceResponse(
        "text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)),
    )

    companion object {
        const val HOST = "appassets.androidplatform.net"
        const val START = "https://$HOST/index.html"

        /** The file under assets/web that an address stands for, or null when it is not one of ours. */
        fun pathOf(scheme: String?, host: String?, path: String?): String? {
            if (scheme != "https" || host != HOST) return null
            return path.orEmpty().removePrefix("/").ifEmpty { "index.html" }.takeUnless { ".." in it }
        }

        fun typeOf(path: String): Pair<String, String?> = when (path.substringAfterLast('.')) {
            "html" -> "text/html" to "utf-8"
            "js" -> "text/javascript" to "utf-8"
            "css" -> "text/css" to "utf-8"
            "woff2" -> "font/woff2" to null
            else -> "text/plain" to "utf-8"
        }
    }
}
