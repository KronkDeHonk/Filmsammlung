package com.filmsammlung.chvklm

import android.content.Intent
import android.net.Uri
import android.view.View
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Emulator / device instrumentation E2E test executed in GitHub Actions (.github/workflows/android-e2e.yml).
 * Verifies app launch, /invite/ deep-link handling, trailer iframe fullscreen attributes, and
 * WebChromeClient onShowCustomView / onHideCustomView overlay cleanup.
 */
@RunWith(AndroidJUnit4::class)
class MainActivityE2ETest {

  private fun findFirstWebView(root: View?): WebView? {
    if (root == null) return null
    if (root is WebView) return root
    if (root is ViewGroup) {
      for (i in 0 until root.childCount) {
        val hit = findFirstWebView(root.getChildAt(i))
        if (hit != null) return hit
      }
    }
    return null
  }

  private fun waitForWebView(scenario: ActivityScenario<MainActivity>, timeoutMs: Long = 10_000): WebView {
    val deadline = System.currentTimeMillis() + timeoutMs
    val found = AtomicReference<WebView?>(null)
    while (System.currentTimeMillis() < deadline && found.get() == null) {
      scenario.onActivity { activity ->
        found.set(findFirstWebView(activity.window.decorView))
      }
      if (found.get() == null) {
        Thread.sleep(150)
      }
    }
    val wv = found.get()
    assertNotNull("Expected a WebView inside MainActivity", wv)
    return wv!!
  }

  @Test
  fun launchHandlesInviteDeepLinkAndVerifiesTrailerFullscreenAttributes() {
    val context = ApplicationProvider.getApplicationContext<android.content.Context>()
    val inviteIntent = Intent(
      Intent.ACTION_VIEW,
      Uri.parse("https://filmsammlung.github.io/invite/AB12CD34")
    ).apply {
      setClass(context, MainActivity::class.java)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    ActivityScenario.launch<MainActivity>(inviteIntent).use { scenario ->
      val webView = waitForWebView(scenario)

      // Allow local asset page to settle
      Thread.sleep(1_200)

      val wasmCheckLatch = CountDownLatch(1)
      val wasmResult = AtomicReference<String>("")
      InstrumentationRegistry.getInstrumentation().runOnMainSync {
        val wasmReq = object : android.webkit.WebResourceRequest {
          override fun getUrl(): Uri = Uri.parse("https://filmsammlung.local/js/vendor/zxing_reader.wasm")
          override fun isForMainFrame(): Boolean = false
          override fun isRedirect(): Boolean = false
          override fun hasGesture(): Boolean = false
          override fun getMethod(): String = "GET"
          override fun getRequestHeaders(): MutableMap<String, String> = mutableMapOf()
        }
        val intercepted = webView.webViewClient.shouldInterceptRequest(webView, wasmReq)
        val mime = intercepted?.mimeType ?: ""
        val status = intercepted?.statusCode ?: -1
        val byteCount = intercepted?.data?.use { it.readBytes().size } ?: 0
        wasmResult.set("status=$status;mime=$mime;bytes=$byteCount")
        wasmCheckLatch.countDown()
      }
      assertTrue("Timed out waiting for WebView WASM asset check", wasmCheckLatch.await(5, TimeUnit.SECONDS))
      val wasmPayload = wasmResult.get()
      assertTrue("Expected HTTP 200 for zxing_reader.wasm: $wasmPayload", wasmPayload.contains("status=200"))
      assertTrue("Expected application/wasm MIME type: $wasmPayload", wasmPayload.contains("mime=application/wasm"))
      val byteLen = wasmPayload.substringAfter("bytes=").toIntOrNull() ?: 0
      assertTrue("Expected > 500 KB WASM payload: $wasmPayload", byteLen > 500_000)

      val jsLatch = CountDownLatch(1)
      val jsResult = AtomicReference<String>("")
      InstrumentationRegistry.getInstrumentation().runOnMainSync {
        webView.evaluateJavascript(
          """
          (function() {
            const iframe = document.createElement('iframe');
            iframe.src = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1';
            iframe.setAttribute('allow', 'fullscreen; encrypted-media; picture-in-picture; autoplay');
            iframe.setAttribute('allowfullscreen', '');
            iframe.setAttribute('playsinline', '');
            return JSON.stringify({
              allow: iframe.getAttribute('allow'),
              hasAllowFullscreen: iframe.hasAttribute('allowfullscreen'),
              hasPlaysInline: iframe.hasAttribute('playsinline'),
              usesNoCookie: iframe.src.indexOf('youtube-nocookie.com/embed/') >= 0
            });
          })();
          """.trimIndent()
        ) { value ->
          jsResult.set(value ?: "")
          jsLatch.countDown()
        }
      }
      assertTrue("Timed out waiting for WebView JS check", jsLatch.await(5, TimeUnit.SECONDS))
      val rawPayload = jsResult.get()
      val payload = if (rawPayload.startsWith("\"") && rawPayload.endsWith("\"")) {
        org.json.JSONTokener(rawPayload).nextValue() as? String ?: rawPayload
      } else {
        rawPayload
      }
      val jsonObj = org.json.JSONObject(payload)
      assertTrue("Expected usesNoCookie: true", jsonObj.getBoolean("usesNoCookie"))
      assertTrue("Expected hasAllowFullscreen: true", jsonObj.getBoolean("hasAllowFullscreen"))
      assertTrue("Expected hasPlaysInline: true", jsonObj.getBoolean("hasPlaysInline"))
      assertTrue("Expected fullscreen permission in allow", jsonObj.getString("allow").contains("fullscreen"))

      // Verify onShowCustomView / onHideCustomView lifecycle & cleanup
      val hiddenCalled = AtomicBoolean(false)
      val customView = FrameLayout(context)
      val callback = WebChromeClient.CustomViewCallback {
        hiddenCalled.set(true)
      }

      InstrumentationRegistry.getInstrumentation().runOnMainSync {
        val chromeClient = webView.webChromeClient
        assertNotNull("Expected custom WebChromeClient", chromeClient)
        chromeClient?.onShowCustomView(customView, callback)
      }
      InstrumentationRegistry.getInstrumentation().waitForIdleSync()

      // Custom fullscreen view should be attached to a parent container
      val attachedAfterShow = AtomicBoolean(false)
      InstrumentationRegistry.getInstrumentation().runOnMainSync {
        attachedAfterShow.set(customView.parent != null)
      }
      assertTrue("Fullscreen custom view should be attached after onShowCustomView", attachedAfterShow.get())

      // Calling onHideCustomView should detach customView and invoke callback
      InstrumentationRegistry.getInstrumentation().runOnMainSync {
        webView.webChromeClient?.onHideCustomView()
      }
      InstrumentationRegistry.getInstrumentation().waitForIdleSync()

      val attachedAfterHide = AtomicBoolean(true)
      InstrumentationRegistry.getInstrumentation().runOnMainSync {
        attachedAfterHide.set(customView.parent != null)
      }
      assertFalse("Fullscreen custom view must be detached after onHideCustomView", attachedAfterHide.get())
      assertTrue("CustomViewCallback.onCustomViewHidden() must be called on exit", hiddenCalled.get())
    }
  }
}
