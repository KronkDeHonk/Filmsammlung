package com.filmsammlung.chvklm

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object TriggerCheckStore {
    private const val PREFS_NAME = "trigger_check_bg_store"
    private const val KEY_PAYLOAD = "job_payload"
    private const val KEY_RUNNING = "is_running"
    private const val KEY_DONE = "done_count"
    private const val KEY_TOTAL = "total_count"
    private const val KEY_CURRENT_TITLE = "current_title"
    private const val KEY_STOP_REASON = "stop_reason"
    private const val KEY_FINISHED_AT = "finished_at"
    private const val KEY_LANG = "lang"
    private const val KEY_REQUESTS_USED = "pending_requests_used"
    private const val KEY_PENDING_RESULTS = "pending_results"
    private const val KEY_STOP_REQUESTED = "stop_requested"

    val lock = Any()

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveNewJobPayload(context: Context, payloadJson: String) {
        synchronized(lock) {
            val obj = runCatching { JSONObject(payloadJson) }.getOrNull() ?: JSONObject()
            val todo = obj.optJSONArray("todo") ?: JSONArray()
            val lang = obj.optString("lang", "de-CH")
            prefs(context).edit()
                .putString(KEY_PAYLOAD, payloadJson)
                .putBoolean(KEY_RUNNING, todo.length() > 0)
                .putBoolean(KEY_STOP_REQUESTED, false)
                .putInt(KEY_DONE, 0)
                .putInt(KEY_TOTAL, todo.length())
                .putString(KEY_CURRENT_TITLE, "")
                .putString(KEY_STOP_REASON, "")
                .putLong(KEY_FINISHED_AT, 0L)
                .putString(KEY_LANG, lang)
                .apply()
        }
    }

    fun setStopRequested(context: Context, requested: Boolean) {
        synchronized(lock) {
            prefs(context).edit().putBoolean(KEY_STOP_REQUESTED, requested).apply()
        }
    }

    fun isStopRequested(context: Context): Boolean {
        synchronized(lock) {
            return prefs(context).getBoolean(KEY_STOP_REQUESTED, false)
        }
    }

    fun markStoppedIfStale(context: Context) {
        synchronized(lock) {
            val p = prefs(context)
            p.edit()
                .putBoolean(KEY_RUNNING, false)
                .putBoolean(KEY_STOP_REQUESTED, false)
                .putString(KEY_CURRENT_TITLE, "")
                .putString(KEY_STOP_REASON, "cancelled")
                .putLong(KEY_FINISHED_AT, System.currentTimeMillis())
                .apply()
        }
    }

    fun getJobPayload(context: Context): String? {
        synchronized(lock) {
            return prefs(context).getString(KEY_PAYLOAD, null)
        }
    }

    fun updateProgress(
        context: Context,
        running: Boolean,
        done: Int,
        total: Int,
        currentTitle: String,
        stopReason: String = "",
        finishedAt: Long = 0L
    ) {
        synchronized(lock) {
            val editor = prefs(context).edit()
                .putBoolean(KEY_RUNNING, running)
                .putInt(KEY_DONE, done)
                .putInt(KEY_TOTAL, total)
                .putString(KEY_CURRENT_TITLE, currentTitle)
                .putString(KEY_STOP_REASON, stopReason)
                .putLong(KEY_FINISHED_AT, finishedAt)
            if (!running) {
                editor.putBoolean(KEY_STOP_REQUESTED, false)
            }
            editor.apply()
        }
    }

    fun recordRequestUsed(context: Context, count: Int = 1) {
        if (count <= 0) return
        synchronized(lock) {
            val p = prefs(context)
            val prev = p.getInt(KEY_REQUESTS_USED, 0)
            p.edit().putInt(KEY_REQUESTS_USED, prev + count).apply()
        }
    }

    fun appendResult(context: Context, resultObj: JSONObject) {
        synchronized(lock) {
            val p = prefs(context)
            val arr = runCatching {
                JSONArray(p.getString(KEY_PENDING_RESULTS, "[]") ?: "[]")
            }.getOrElse { JSONArray() }
            arr.put(resultObj)
            p.edit().putString(KEY_PENDING_RESULTS, arr.toString()).apply()
        }
    }

    fun getStatusJson(context: Context): String {
        synchronized(lock) {
            val p = prefs(context)
            val pendingArr = runCatching {
                JSONArray(p.getString(KEY_PENDING_RESULTS, "[]") ?: "[]")
            }.getOrElse { JSONArray() }
            return JSONObject().apply {
                put("running", p.getBoolean(KEY_RUNNING, false))
                put("stopRequested", p.getBoolean(KEY_STOP_REQUESTED, false))
                put("done", p.getInt(KEY_DONE, 0))
                put("total", p.getInt(KEY_TOTAL, 0))
                put("currentTitle", p.getString(KEY_CURRENT_TITLE, "") ?: "")
                put("stopReason", p.getString(KEY_STOP_REASON, "") ?: "")
                put("finishedAt", p.getLong(KEY_FINISHED_AT, 0L))
                put("lang", p.getString(KEY_LANG, "de-CH") ?: "de-CH")
                put("pendingCount", pendingArr.length())
                put("requestsUsed", p.getInt(KEY_REQUESTS_USED, 0))
            }.toString()
        }
    }

    fun drainPendingResultsJson(context: Context): String {
        synchronized(lock) {
            val p = prefs(context)
            val pendingArr = runCatching {
                JSONArray(p.getString(KEY_PENDING_RESULTS, "[]") ?: "[]")
            }.getOrElse { JSONArray() }
            val used = p.getInt(KEY_REQUESTS_USED, 0)
            val statusObj = JSONObject().apply {
                put("running", p.getBoolean(KEY_RUNNING, false))
                put("stopRequested", p.getBoolean(KEY_STOP_REQUESTED, false))
                put("done", p.getInt(KEY_DONE, 0))
                put("total", p.getInt(KEY_TOTAL, 0))
                put("currentTitle", p.getString(KEY_CURRENT_TITLE, "") ?: "")
                put("stopReason", p.getString(KEY_STOP_REASON, "") ?: "")
                put("finishedAt", p.getLong(KEY_FINISHED_AT, 0L))
                put("lang", p.getString(KEY_LANG, "de-CH") ?: "de-CH")
            }
            p.edit()
                .putString(KEY_PENDING_RESULTS, "[]")
                .putInt(KEY_REQUESTS_USED, 0)
                .apply()
            return JSONObject().apply {
                put("status", statusObj)
                put("requestsUsed", used)
                put("results", pendingArr)
            }.toString()
        }
    }
}
