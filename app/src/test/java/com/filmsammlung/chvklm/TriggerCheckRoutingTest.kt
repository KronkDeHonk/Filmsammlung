package com.filmsammlung.chvklm

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class TriggerCheckRoutingTest {

  private fun invokeDtddPickItem(
    items: JSONArray,
    year: Int,
    mediaType: String
  ): JSONObject? {
    val service = Robolectric.buildService(TriggerCheckForegroundService::class.java).get()
    val method = TriggerCheckForegroundService::class.java.getDeclaredMethod(
      "dtddPickItem",
      JSONArray::class.java,
      Int::class.javaPrimitiveType,
      String::class.java
    )
    method.isAccessible = true
    return method.invoke(service, items, year, mediaType) as JSONObject?
  }

  @Test
  fun dtddPickItemRoutesTvSeriesVsMovieAndMatchesReleaseYear() {
    val items = JSONArray().apply {
      put(JSONObject().apply {
        put("id", 1001)
        put("itemType", JSONObject().apply { put("name", "Movie") })
        put("releaseYear", 2022)
      })
      put(JSONObject().apply {
        put("id", 2002)
        put("itemType", JSONObject().apply { put("name", "TV Show") })
        put("releaseYear", 2022)
      })
      put(JSONObject().apply {
        put("id", 2003)
        put("itemType", "tv series")
        put("releaseYear", 2024)
      })
    }

    val pickedTv2024 = invokeDtddPickItem(items, 2024, "tv")
    assertNotNull(pickedTv2024)
    assertEquals(2003, pickedTv2024!!.getInt("id"))

    val pickedTv2022 = invokeDtddPickItem(items, 2022, "tv")
    assertNotNull(pickedTv2022)
    assertEquals(2002, pickedTv2022!!.getInt("id"))

    val pickedMovie = invokeDtddPickItem(items, 2022, "movie")
    assertNotNull(pickedMovie)
    assertEquals(1001, pickedMovie!!.getInt("id"))
  }

  @Test
  fun triggerServiceSourceRoutesTvEndpointAndTitleFields() {
    val srcFile = listOf(
      File("src/main/java/com/filmsammlung/chvklm/TriggerCheckForegroundService.kt"),
      File("app/src/main/java/com/filmsammlung/chvklm/TriggerCheckForegroundService.kt")
    ).first { it.exists() }
    val source = srcFile.readText(Charsets.UTF_8)
    assertTrue(
      "TriggerCheckForegroundService must switch endpoint between tv and movie",
      source.contains("""val endpoint = if (isTv) "tv" else "movie"""") &&
        source.contains("""/3/${'$'}endpoint/${'$'}tmdbId?language=en-US&append_to_response=external_ids""")
    )
    assertTrue(
      "TV series branch must prefer name/original_name before title",
      source.contains("""d.optString("name", "").ifBlank { d.optString("original_name", "") }""")
    )
  }
}
