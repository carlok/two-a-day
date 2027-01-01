package io.github.carlok.twoaday

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedDispatcher

/** The whole Android side: a full-screen WebView showing assets/web, offline. */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private var insets = 0 to 0
    private var running = false

    @SuppressLint("SetJavaScriptEnabled") // the only pages it can load are the ones in the APK
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Debug builds can be inspected, which is how the emulator test drives the page.
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        val files = WebAssets(assets)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // the log and the settings live in localStorage
            settings.mediaPlaybackRequiresUserGesture = false // the clock's beeps
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.textZoom = (resources.configuration.fontScale * 100).toInt().coerceIn(85, 130)
            setBackgroundColor(Color.TRANSPARENT)
            overScrollMode = View.OVER_SCROLL_NEVER
            addJavascriptInterface(Host(), "Host")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) = files.open(request.url)

                // Links (site, source code) open in the browser.
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == WebAssets.HOST) return false
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    } catch (_: ActivityNotFoundException) {
                        // No browser on this device: nothing to do.
                    }
                    return true
                }

                override fun onPageFinished(view: WebView, url: String) = sendInsets()

                // If Android reclaims the page's process, start it again: the session is saved.
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    recreate()
                    return true
                }
            }
        }
        setContentView(web)
        edgeToEdge()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { back() }
        }
        web.loadUrl(WebAssets.START)
    }

    /** Draws behind the system bars and tells the page how tall they are. */
    @Suppress("DEPRECATION")
    private fun edgeToEdge() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
        } else {
            window.decorView.systemUiVisibility =
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        }
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        web.setOnApplyWindowInsetsListener { view, all ->
            val top: Int
            val bottom: Int
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val bars = all.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                val keyboard = all.getInsets(WindowInsets.Type.ime()).bottom
                top = bars.top
                bottom = if (keyboard > 0) 0 else bars.bottom
                (view.layoutParams as? android.widget.FrameLayout.LayoutParams)?.let {
                    if (it.bottomMargin != keyboard || it.leftMargin != bars.left || it.rightMargin != bars.right) {
                        it.setMargins(bars.left, 0, bars.right, keyboard)
                        view.layoutParams = it
                    }
                }
            } else {
                top = all.systemWindowInsetTop
                bottom = all.systemWindowInsetBottom
            }
            val density = resources.displayMetrics.density
            insets = (top / density).toInt() to (bottom / density).toInt()
            sendInsets()
            all
        }
    }

    private fun sendInsets() = web.evaluateJavascript("window.setInsets?.(${insets.first},${insets.second})", null)

    /** Back steps through the page first and leaves the app only from the first screen. */
    private fun back() = web.evaluateJavascript("window.goBack ? goBack() : false") { handled ->
        if (handled != "true") moveTaskToBack(true)
    }

    // Android 13 and newer use the callback registered in onCreate; lint looks only at this method.
    @SuppressLint("GestureBackNavigation")
    @Deprecated("Android 12 and older still deliver Back here")
    override fun onBackPressed() = back()

    /** While the session clock runs it keeps running, so switching to a music app is fine. */
    override fun onPause() {
        super.onPause()
        if (!running) web.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    /** What the page may ask of Android. Called on a WebView thread, hence runOnUiThread. */
    inner class Host {
        /** The session clock started or stopped: keep the screen on while it runs. */
        @JavascriptInterface
        fun awake(on: Boolean) = runOnUiThread {
            running = on
            if (on) {
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }

        /** Dark status bar icons on the orange morning, light ones on the violet evening. */
        @Suppress("DEPRECATION")
        @JavascriptInterface
        fun slot(slot: String) = runOnUiThread {
            val dark = slot == "am"
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val flag = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                window.insetsController?.setSystemBarsAppearance(if (dark) flag else 0, flag)
            } else {
                val flag = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                val now = window.decorView.systemUiVisibility
                window.decorView.systemUiVisibility = if (dark) now or flag else now and flag.inv()
            }
        }

        /** Hands a text, and a PNG in base64 when there is one, to whichever app the user picks. */
        @JavascriptInterface
        fun share(text: String, png: String) {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            if (png.isNotEmpty()) {
                SharedPicture.file(this@MainActivity).writeBytes(Base64.decode(png, Base64.DEFAULT))
                val uri = SharedPicture.uri(this@MainActivity)
                send.setType("image/png").putExtra(Intent.EXTRA_STREAM, uri)
                send.clipData = ClipData.newRawUri(null, uri)
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread { startActivity(Intent.createChooser(send, null)) }
        }

        @JavascriptInterface
        fun version(): String = packageManager.getPackageInfo(packageName, 0).versionName.orEmpty()
    }
}
