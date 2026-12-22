package com.filmsammlung.chvklm

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class TrailerAndFullscreenTest {

  @Test
  fun manifestDeclaresNoCameraPermission() {
    val manifestFile = listOf(
      File("src/main/AndroidManifest.xml"),
      File("app/src/main/AndroidManifest.xml")
    ).first { it.exists() }
    val text = manifestFile.readText(Charsets.UTF_8)
    assertFalse(
      "AndroidManifest.xml must not declare android.permission.CAMERA",
      text.contains("android.permission.CAMERA")
    )
  }

  @Test
  fun bundledAssetsContainWasmAndFullscreenTrailerIframeAttributes() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val wasmSize = context.assets.open("js/vendor/zxing_reader.wasm").use { it.readBytes().size }
    assertTrue("zxing_reader.wasm should be bundled (> 500 KB), was $wasmSize", wasmSize > 500_000)

    val appJs = context.assets.open("js/app.js").bufferedReader(Charsets.UTF_8).use { it.readText() }
    assertTrue(
      "Trailer embed must keep opt-in youtube-nocookie.com",
      appJs.contains("youtube-nocookie.com/embed/")
    )
    assertTrue(
      "Trailer iframe must allow fullscreen, encrypted-media, picture-in-picture",
      appJs.contains("""allow="fullscreen; encrypted-media; picture-in-picture; autoplay"""")
    )
    assertTrue(
      "Trailer iframe must declare allowfullscreen and playsinline",
      appJs.contains("allowfullscreen playsinline")
    )
  }

  @Test
  fun mainActivityHandlesHttpsInviteAndCustomSchemeDeepLinks() {
    val httpsIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://filmsammlung.github.io/invite/AB12CD34"))
    val httpsController = Robolectric.buildActivity(MainActivity::class.java, httpsIntent).create()
    assertTrue("MainActivity should stay alive for HTTPS invite deep link", !httpsController.get().isFinishing)
    httpsController.destroy()

    val schemeIntent = Intent(Intent.ACTION_VIEW, Uri.parse("filmsammlung://join?code=XY98ZW76"))
    val schemeController = Robolectric.buildActivity(MainActivity::class.java, schemeIntent).create()
    assertTrue("MainActivity should stay alive for custom scheme invite link", !schemeController.get().isFinishing)
    schemeController.destroy()
  }
}
