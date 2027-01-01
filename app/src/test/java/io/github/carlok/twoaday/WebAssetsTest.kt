package io.github.carlok.twoaday

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File

/** What the WebView may load: the files in assets/web, under one address, and nothing else. */
class WebAssetsTest {

    private fun path(path: String?, host: String? = WebAssets.HOST, scheme: String? = "https") =
        WebAssets.pathOf(scheme, host, path)

    @Test
    fun `our own files open`() {
        assertEquals("moves.js", path("/moves.js"))
        assertEquals("fonts/fonts.css", path("/fonts/fonts.css"))
    }

    @Test
    fun `no path means the first page`() {
        for (empty in listOf(null, "", "/")) assertEquals("index.html", path(empty))
    }

    @Test
    fun `no other site, and no plain http`() {
        assertNull(path("/index.html", host = "example.com"))
        assertNull(path("/index.html", host = "evil." + WebAssets.HOST))
        assertNull(path("/index.html", host = null))
        assertNull(path("/index.html", scheme = "http"))
        assertNull(path("/index.html", scheme = "file"))
        assertNull(path("/index.html", scheme = null))
    }

    @Test
    fun `no climbing out of the folder`() {
        for (up in listOf("/../secret", "/fonts/../../secret", "..")) assertNull(path(up))
    }

    @Test
    fun `every file in the folder has the right type`() {
        val text = mapOf("html" to "text/html", "js" to "text/javascript", "css" to "text/css")
        File("src/main/assets/web").walk().filter { it.isFile }.forEach {
            val (type, charset) = WebAssets.typeOf(it.name)
            assertEquals(it.name, text[it.extension] ?: "text/plain", type)
            assertEquals(it.name, "utf-8", charset)
        }
        assertEquals("font/woff2" to null, WebAssets.typeOf("a.woff2"))
        assertEquals("text/plain" to "utf-8", WebAssets.typeOf("LICENSE"))
    }

    @Test
    fun `it starts on a page that it can open`() {
        assertEquals("index.html", path(WebAssets.START.removePrefix("https://" + WebAssets.HOST)))
    }
}
