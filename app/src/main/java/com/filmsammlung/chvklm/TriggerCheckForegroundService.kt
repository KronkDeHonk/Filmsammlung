package com.filmsammlung.chvklm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.coroutines.coroutineContext

class TriggerCheckForegroundService : Service() {

    companion object {
        const val ACTION_START = "com.filmsammlung.chvklm.ACTION_START_TRIGGER_CHECK"
        const val ACTION_STOP = "com.filmsammlung.chvklm.ACTION_STOP_TRIGGER_CHECK"
        const val ACTION_PROGRESS = "com.filmsammlung.chvklm.ACTION_TRIGGER_CHECK_PROGRESS"

        private const val CHANNEL_ID = "trigger_check_channel"
        private const val NOTIFICATION_ID = 4102
        private const val DONE_NOTIFICATION_ID = 4103

        private const val TMDB_WORKER_URL = "https://tmdb.luca-mathias.workers.dev/?path="
        private const val DTDD_WORKER_URL = "https://ddd-proxy.luca-mathias.workers.dev/?url="
        private const val DTDD_BASE_URL = "https://www.doesthedogdie.com"
        private const val LOCAL_ORIGIN = "https://filmsammlung.local"
        private const val HTTP_TIMEOUT_MS = 15_000

        @Volatile
        private var activeInstance: TriggerCheckForegroundService? = null

        fun startCheck(context: Context, payloadJson: String) {
            TriggerCheckStore.saveNewJobPayload(context, payloadJson)
            val intent = Intent(context, TriggerCheckForegroundService::class.java).apply {
                action = ACTION_START
            }
            ContextCompat.startForegroundService(context, intent)
        }

        fun stopCheck(context: Context) {
            val appCtx = context.applicationContext
            TriggerCheckStore.setStopRequested(appCtx, true)
            val inst = activeInstance
            if (inst != null) {
                inst.requestStopNow()
                return
            }
            // No live service instance (e.g. OS stopped it or start hasn't completed):
            // clear any stale running state and cancel notification immediately.
            TriggerCheckStore.markStoppedIfStale(appCtx)
            runCatching {
                val nm = appCtx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                nm?.cancel(NOTIFICATION_ID)
            }
            appCtx.sendBroadcast(Intent(ACTION_PROGRESS).apply { setPackage(appCtx.packageName) })
            runCatching {
                val intent = Intent(appCtx, TriggerCheckForegroundService::class.java).apply {
                    action = ACTION_STOP
                }
                appCtx.stopService(intent)
            }
        }
    }

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var activeJob: Job? = null
    private val jobTokenSeq = AtomicLong(0L)
    @Volatile
    private var activeJobToken = 0L
    private val activeConnection = AtomicReference<HttpURLConnection?>(null)
    private var wakeLock: PowerManager.WakeLock? = null
    @Volatile
    private var stopRequested = false

    private fun disconnectActiveHttpAsync() {
        val conn = activeConnection.getAndSet(null) ?: return
        Thread {
            runCatching { conn.disconnect() }
        }.start()
    }

    private fun requestStopNow() {
        stopRequested = true
        TriggerCheckStore.setStopRequested(this, true)
        disconnectActiveHttpAsync()
        val job = activeJob
        if (job != null && job.isActive) {
            job.cancel()
        } else {
            // No active coroutine (stale service or stop tapped before start finished): finalize right away.
            TriggerCheckStore.markStoppedIfStale(this)
            runCatching {
                val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                nm?.cancel(NOTIFICATION_ID)
            }
            notifyProgressBroadcast()
            releaseWakeLock()
            runCatching { ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE) }
            stopSelf()
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        activeInstance = this
        ensureNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                requestStopNow()
                return START_NOT_STICKY
            }
            ACTION_START -> {
                startTriggerCheckJob()
                return START_NOT_STICKY
            }
            else -> {
                stopSelf()
                return START_NOT_STICKY
            }
        }
    }

    override fun onDestroy() {
        if (activeInstance === this) {
            activeInstance = null
        }
        stopRequested = true
        disconnectActiveHttpAsync()
        releaseWakeLock()
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun startTriggerCheckJob() {
        activeJob?.cancel()
        disconnectActiveHttpAsync()
        val myToken = jobTokenSeq.incrementAndGet()
        activeJobToken = myToken
        stopRequested = TriggerCheckStore.isStopRequested(this)

        val rawPayload = TriggerCheckStore.getJobPayload(this)
        val payload = runCatching { JSONObject(rawPayload ?: "{}") }.getOrElse { JSONObject() }
        val todo = payload.optJSONArray("todo") ?: JSONArray()
        val lang = payload.optString("lang", "de-CH")
        val perMinute = payload.optInt("perMinute", 10).coerceIn(1, 60)
        val remainingMonthly = payload.optInt("remainingMonthly", 0).coerceAtLeast(0)

        val isEn = lang == "en"
        val initialTitle = if (isEn) "Checking trigger warnings…" else "Triggerwarnungen werden geprüft…"
        val initialText = if (isEn) "Preparing ${todo.length()} movies…" else "Bereite ${todo.length()} Filme vor…"
        ServiceCompat.startForeground(
            this,
            NOTIFICATION_ID,
            buildProgressNotification(initialTitle, initialText, 0, todo.length().coerceAtLeast(1)),
            ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
        )

        if (stopRequested || todo.length() == 0) {
            TriggerCheckStore.updateProgress(
                this,
                running = false,
                done = 0,
                total = todo.length(),
                currentTitle = "",
                stopReason = if (stopRequested) "cancelled" else "",
                finishedAt = System.currentTimeMillis()
            )
            notifyProgressBroadcast()
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
            stopSelf()
            return
        }

        val minIntervalMs = 60_000L / perMinute
        val maxWakeMs = ((todo.length().toLong() * minIntervalMs * 4L) + 300_000L).coerceIn(120_000L, 4 * 3_600_000L)
        acquireWakeLock(maxWakeMs)

        activeJob = serviceScope.launch {
            var checked = 0
            var stopReason = ""
            var lastDtddRequestAt = 0L
            var usedBudget = 0

            try {
                for (i in 0 until todo.length()) {
                    if (!isActive || stopRequested || TriggerCheckStore.isStopRequested(this@TriggerCheckForegroundService)) {
                        stopReason = "cancelled"
                        break
                    }

                    val movie = todo.optJSONObject(i) ?: continue
                    val title = movie.optString("title", "")
                    val originalTitle = movie.optString("originalTitle", "")
                    val initialEnglishTitle = movie.optString("englishTitle", "")
                    val year = if (movie.has("year") && !movie.isNull("year")) movie.optInt("year", 0) else 0
                    val clientKey = movie.optString("clientKey", "")

                    TriggerCheckStore.updateProgress(
                        this@TriggerCheckForegroundService,
                        running = true,
                        done = i,
                        total = todo.length(),
                        currentTitle = title
                    )
                    updateProgressNotification(
                        if (isEn) "Checking trigger warnings (${i + 1}/${todo.length()})"
                        else "Trigger-Check (${i + 1}/${todo.length()})",
                        title,
                        i,
                        todo.length()
                    )
                    notifyProgressBroadcast()

                    var imdbId = movie.optString("imdbId", "").trim()
                    var englishTitle = initialEnglishTitle.trim()
                    val tmdbId = movie.optString("id", "").toIntOrNull() ?: 0
                    val mediaType = movie.optString("mediaType", "movie").lowercase(Locale.US).let {
                        if (it == "tv" || it == "series" || it == "show") "tv" else "movie"
                    }

                    if (tmdbId > 0 && (imdbId.isBlank() || englishTitle.isBlank())) {
                        val resolved = resolveEnglishIds(tmdbId, mediaType)
                        if (stopRequested || !isActive) {
                            stopReason = "cancelled"
                            break
                        }
                        if (imdbId.isBlank() && resolved.first.isNotBlank()) imdbId = resolved.first
                        if (englishTitle.isBlank() && resolved.second.isNotBlank()) englishTitle = resolved.second
                    }

                    val dtddOutcome = fetchDtddForMovie(
                        title = title,
                        originalTitle = originalTitle,
                        englishTitle = englishTitle,
                        imdbId = imdbId,
                        year = year,
                        mediaType = mediaType,
                        existingMediaId = movie.optString("dtddMediaId", "").trim(),
                        minIntervalMs = minIntervalMs,
                        lastRequestAtProvider = { lastDtddRequestAt },
                        onRequestStart = {
                            lastDtddRequestAt = System.currentTimeMillis()
                            usedBudget += 1
                            TriggerCheckStore.recordRequestUsed(this@TriggerCheckForegroundService, 1)
                        },
                        canSendRequest = { usedBudget < remainingMonthly }
                    )

                    val reason = dtddOutcome.optString("reason", "error")
                    if (reason == "cancelled" || stopRequested || !isActive) {
                        stopReason = "cancelled"
                        break
                    }
                    if (reason == "monthly_limit" || reason == "rate_limited" || reason == "proxy_unavailable") {
                        stopReason = reason
                        break
                    }

                    dtddOutcome.put("clientKey", clientKey)
                    dtddOutcome.put("imdbId", imdbId)
                    dtddOutcome.put("englishTitle", englishTitle)
                    TriggerCheckStore.appendResult(this@TriggerCheckForegroundService, dtddOutcome)
                    checked += 1

                    TriggerCheckStore.updateProgress(
                        this@TriggerCheckForegroundService,
                        running = true,
                        done = checked,
                        total = todo.length(),
                        currentTitle = title
                    )
                    notifyProgressBroadcast()
                }
            } catch (_: CancellationException) {
                stopReason = "cancelled"
            } catch (_: Throwable) {
                stopReason = if (stopRequested) "cancelled" else "error"
            } finally {
                withContext(NonCancellable) {
                    if (myToken != activeJobToken) return@withContext
                    if (stopRequested && stopReason.isBlank()) {
                        stopReason = "cancelled"
                    }
                    val finishedAt = System.currentTimeMillis()
                    TriggerCheckStore.updateProgress(
                        this@TriggerCheckForegroundService,
                        running = false,
                        done = checked,
                        total = todo.length(),
                        currentTitle = "",
                        stopReason = stopReason,
                        finishedAt = finishedAt
                    )
                    notifyProgressBroadcast()
                    runCatching {
                        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                        nm?.cancel(NOTIFICATION_ID)
                    }
                    runCatching { showCompletionNotification(isEn, checked, todo.length(), stopReason) }
                    releaseWakeLock()
                    runCatching {
                        ServiceCompat.stopForeground(this@TriggerCheckForegroundService, ServiceCompat.STOP_FOREGROUND_REMOVE)
                    }
                    stopSelf()
                }
            }
        }
    }

    private fun acquireWakeLock(timeoutMs: Long) {
        try {
            releaseWakeLock()
            val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Filmsammlung:TriggerCheckLock").apply {
                setReferenceCounted(false)
                acquire(timeoutMs)
            }
        } catch (_: Exception) {}
    }

    private fun releaseWakeLock() {
        try {
            if (wakeLock?.isHeld == true) {
                wakeLock?.release()
            }
        } catch (_: Exception) {}
        wakeLock = null
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.trigger_check_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = getString(R.string.trigger_check_channel_desc)
                setShowBadge(false)
            }
            nm.createNotificationChannel(channel)
        }
    }

    private fun contentPendingIntent(): PendingIntent {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun stopPendingIntent(): PendingIntent {
        val stopIntent = Intent(this, TriggerCheckForegroundService::class.java).apply {
            action = ACTION_STOP
        }
        return PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun buildProgressNotification(title: String, text: String, done: Int, total: Int): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(title)
            .setContentText(text)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setProgress(total.coerceAtLeast(1), done.coerceAtLeast(0), false)
            .setContentIntent(contentPendingIntent())
            .addAction(
                android.R.drawable.ic_media_pause,
                getString(R.string.trigger_check_stop_action),
                stopPendingIntent()
            )
            .build()
    }

    private fun updateProgressNotification(title: String, text: String, done: Int, total: Int) {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        nm.notify(NOTIFICATION_ID, buildProgressNotification(title, text, done, total))
    }

    private fun showCompletionNotification(isEn: Boolean, checked: Int, total: Int, stopReason: String) {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val title = when {
            stopReason == "cancelled" -> if (isEn) "Trigger check stopped" else "Trigger-Check gestoppt"
            stopReason.isNotBlank() -> if (isEn) "Trigger check paused" else "Trigger-Check unterbrochen"
            else -> if (isEn) "Trigger check complete" else "Trigger-Check abgeschlossen"
        }
        val body = if (isEn) {
            "$checked of $total movies checked."
        } else {
            "$checked von $total Filmen geprüft."
        }
        val n = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(contentPendingIntent())
            .build()
        nm.notify(DONE_NOTIFICATION_ID, n)
    }

    private fun notifyProgressBroadcast() {
        val intent = Intent(ACTION_PROGRESS).apply {
            setPackage(packageName)
        }
        sendBroadcast(intent)
    }

    private fun urlEncode(value: String): String =
        URLEncoder.encode(value, "UTF-8").replace("+", "%20")

    private fun isoNow(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    private fun httpGet(urlString: String): Triple<Int, String?, Map<String, String>> {
        if (stopRequested) return Triple(-2, null, emptyMap())
        var conn: HttpURLConnection? = null
        return try {
            val url = URL(urlString)
            if (url.protocol != "https") return Triple(-1, null, emptyMap())
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = HTTP_TIMEOUT_MS
                readTimeout = HTTP_TIMEOUT_MS
                instanceFollowRedirects = false
                useCaches = false
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Origin", LOCAL_ORIGIN)
                setRequestProperty("Referer", "$LOCAL_ORIGIN/")
            }
            activeConnection.set(conn)
            if (stopRequested) {
                return Triple(-2, null, emptyMap())
            }
            val code = conn.responseCode
            val headers = mutableMapOf<String, String>()
            conn.getHeaderField("Retry-After")?.let { headers["retry-after"] = it }
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use { it.readText() }
            if (stopRequested) Triple(-2, null, emptyMap()) else Triple(code, body, headers)
        } catch (_: Exception) {
            if (stopRequested) Triple(-2, null, emptyMap()) else Triple(-1, null, emptyMap())
        } finally {
            if (conn != null) {
                activeConnection.compareAndSet(conn, null)
                runCatching { conn.disconnect() }
            }
        }
    }

    private fun resolveEnglishIds(tmdbId: Int, mediaType: String = "movie"): Pair<String, String> {
        val isTv = mediaType == "tv"
        val endpoint = if (isTv) "tv" else "movie"
        val path = "/3/$endpoint/$tmdbId?language=en-US&append_to_response=external_ids"
        val workerUrl = TMDB_WORKER_URL + urlEncode(path)
        val (code, body, _) = httpGet(workerUrl)
        if (code !in 200..299 || body.isNullOrBlank()) return "" to ""
        return runCatching {
            val d = JSONObject(body)
            val ext = d.optJSONObject("external_ids")
            val imdb = d.optString("imdb_id", "").ifBlank { ext?.optString("imdb_id", "") ?: "" }
            val enTitle = if (isTv) {
                d.optString("name", "").ifBlank { d.optString("original_name", "") }.ifBlank { d.optString("title", "") }
            } else {
                d.optString("title", "").ifBlank { d.optString("original_title", "") }
            }
            imdb to enTitle
        }.getOrElse { "" to "" }
    }

    private sealed class DtddCallResult {
        data class Ok(val json: JSONObject) : DtddCallResult()
        data class Err(val reason: String) : DtddCallResult()
    }

    private suspend fun dtddGet(
        path: String,
        minIntervalMs: Long,
        lastRequestAtProvider: () -> Long,
        onRequestStart: () -> Unit,
        canSendRequest: () -> Boolean
    ): DtddCallResult {
        if (!canSendRequest()) return DtddCallResult.Err("monthly_limit")

        val waitMs = lastRequestAtProvider() + minIntervalMs - System.currentTimeMillis()
        if (waitMs > 0L) delay(waitMs)

        for (attempt in 0..1) {
            if (!coroutineContext.isActive || stopRequested) {
                return DtddCallResult.Err("cancelled")
            }
            if (!canSendRequest()) return DtddCallResult.Err("monthly_limit")

            onRequestStart()
            val targetUrl = "$DTDD_BASE_URL$path"
            val workerUrl = DTDD_WORKER_URL + urlEncode(targetUrl)
            val (code, body, headers) = httpGet(workerUrl)
            when {
                code == -2 || stopRequested || !coroutineContext.isActive -> return DtddCallResult.Err("cancelled")
                code == -1 -> return DtddCallResult.Err("proxy_unavailable")
                code == 429 -> {
                    if (attempt == 0) {
                        val ra = headers["retry-after"]?.trim()?.toDoubleOrNull()
                        val backoffSec = if (ra != null && ra.isFinite()) ra.toLong().coerceIn(1L, 120L) else 60L
                        delay(backoffSec * 1000L)
                        continue
                    }
                    return DtddCallResult.Err("rate_limited")
                }
                code == 401 || code == 403 -> return DtddCallResult.Err("invalid_api_key")
                code !in 200..299 || body.isNullOrBlank() -> return DtddCallResult.Err("error")
                else -> {
                    val parsed = runCatching { JSONObject(body) }.getOrNull()
                        ?: return DtddCallResult.Err("error")
                    return DtddCallResult.Ok(parsed)
                }
            }
        }
        return DtddCallResult.Err("error")
    }

    private fun dtddPickItem(items: JSONArray?, year: Int, mediaType: String = "movie"): JSONObject? {
        if (items == null || items.length() == 0) return null
        val all = (0 until items.length()).mapNotNull { items.optJSONObject(it) }
        if (all.isEmpty()) return null
        val isTv = mediaType == "tv"
        val matchingType = all.filter { item ->
            val typeStr = when (val t = item.opt("itemType")) {
                is String -> t
                is JSONObject -> t.optString("name", "")
                else -> ""
            }.lowercase(Locale.US)
            if (isTv) {
                typeStr.contains("tv") || typeStr.contains("show") || typeStr.contains("series")
            } else {
                typeStr.contains("movie") || typeStr.contains("film")
            }
        }
        val pool = matchingType.ifEmpty { all }
        if (year > 0) {
            pool.firstOrNull { it.optInt("releaseYear", -1) == year }?.let { return it }
        }
        return pool.first()
    }

    private suspend fun fetchDtddForMovie(
        title: String,
        originalTitle: String,
        englishTitle: String,
        imdbId: String,
        year: Int,
        mediaType: String = "movie",
        existingMediaId: String,
        minIntervalMs: Long,
        lastRequestAtProvider: () -> Long,
        onRequestStart: () -> Unit,
        canSendRequest: () -> Boolean
    ): JSONObject {
        val searchQuery = englishTitle.ifBlank { originalTitle }.ifBlank { title }
        val searchUrl = "$DTDD_BASE_URL/dddsearch?q=${urlEncode(searchQuery)}"
        val base = JSONObject().apply {
            put("found", false)
            put("mediaId", JSONObject.NULL)
            put("url", JSONObject.NULL)
            put("searchUrl", searchUrl)
            put("triggers", JSONArray())
            put("reason", "error")
            put("fetchedAt", isoNow())
        }

        var mediaId = existingMediaId
        if (mediaId.isBlank()) {
            var item: JSONObject? = null
            if (imdbId.isNotBlank()) {
                when (val r = dtddGet("/dddsearch?imdb=${urlEncode(imdbId)}", minIntervalMs, lastRequestAtProvider, onRequestStart, canSendRequest)) {
                    is DtddCallResult.Ok -> item = dtddPickItem(r.json.optJSONArray("items"), year, mediaType)
                    is DtddCallResult.Err -> if (r.reason in listOf("monthly_limit", "rate_limited", "invalid_api_key", "proxy_unavailable", "cancelled")) {
                        base.put("reason", r.reason)
                        return base
                    }
                }
            }
            val enTitle = englishTitle.ifBlank { originalTitle }.ifBlank { title }
            if (item == null && enTitle.isNotBlank()) {
                when (val r = dtddGet("/dddsearch?q=${urlEncode(enTitle)}", minIntervalMs, lastRequestAtProvider, onRequestStart, canSendRequest)) {
                    is DtddCallResult.Ok -> item = dtddPickItem(r.json.optJSONArray("items"), year, mediaType)
                    is DtddCallResult.Err -> {
                        base.put("reason", r.reason)
                        return base
                    }
                }
            }
            if (item == null && originalTitle.isNotBlank() && originalTitle != enTitle) {
                when (val r = dtddGet("/dddsearch?q=${urlEncode(originalTitle)}", minIntervalMs, lastRequestAtProvider, onRequestStart, canSendRequest)) {
                    is DtddCallResult.Ok -> item = dtddPickItem(r.json.optJSONArray("items"), year, mediaType)
                    is DtddCallResult.Err -> {
                        base.put("reason", r.reason)
                        return base
                    }
                }
            }
            if (item == null) {
                base.put("reason", "not_found")
                return base
            }
            mediaId = item.optString("id", "").trim()
            if (mediaId.isBlank()) {
                base.put("reason", "not_found")
                return base
            }
        }

        val mediaRes = dtddGet("/media/${urlEncode(mediaId)}", minIntervalMs, lastRequestAtProvider, onRequestStart, canSendRequest)
        val mediaJson = when (mediaRes) {
            is DtddCallResult.Ok -> mediaRes.json
            is DtddCallResult.Err -> {
                base.put("reason", mediaRes.reason)
                return base
            }
        }

        val stats = mediaJson.optJSONArray("topicItemStats") ?: JSONArray()
        val triggersOut = JSONArray()
        for (idx in 0 until stats.length()) {
            val s = stats.optJSONObject(idx) ?: continue
            val yesVotes = s.optInt("yesSum", 0)
            val noVotes = s.optInt("noSum", 0)
            if (yesVotes <= noVotes) continue

            val topic = s.optJSONObject("topic") ?: JSONObject()
            val comments = s.optJSONArray("comments")
            var bestComment = ""
            var bestVote = Int.MIN_VALUE
            if (comments != null) {
                for (ci in 0 until comments.length()) {
                    val c = comments.optJSONObject(ci) ?: continue
                    val txt = c.optString("comment", "")
                    val voteSum = c.optInt("voteSum", 0)
                    if (txt.isNotBlank() && voteSum > bestVote) {
                        bestVote = voteSum
                        bestComment = txt
                    }
                }
            }
            if (bestComment.isBlank()) {
                bestComment = s.optString("comment", "")
            }

            val enName = topic.optString("doesName", "")
                .ifBlank { topic.optString("smmwDescription", "") }
                .ifBlank { topic.optString("name", "") }
            val enQuestion = topic.optString("name", "")
            val enShort = topic.optString("smmwDescription", "")
            val topicIdVal: Any = if (topic.has("id") && !topic.isNull("id")) {
                topic.get("id")
            } else if (s.has("topicId") && !s.isNull("topicId")) {
                s.get("topicId")
            } else {
                JSONObject.NULL
            }

            triggersOut.put(JSONObject().apply {
                put("topicId", topicIdVal)
                put("enName", enName.ifBlank { enQuestion }.ifBlank { enShort })
                put("enShort", enShort)
                put("enQuestion", enQuestion)
                put("yesVotes", yesVotes)
                put("noVotes", noVotes)
                put("comment", bestComment.take(500))
                put("enabled", true)
            })
        }

        val numId = mediaId.toLongOrNull()
        return JSONObject().apply {
            put("found", true)
            put("mediaId", numId ?: mediaId)
            put("url", "$DTDD_BASE_URL/media/$mediaId")
            put("searchUrl", searchUrl)
            put("triggers", triggersOut)
            put("reason", "ok")
            put("fetchedAt", isoNow())
        }
    }
}
