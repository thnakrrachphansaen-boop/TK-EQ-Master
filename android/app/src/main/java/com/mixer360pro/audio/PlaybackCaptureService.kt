package com.mixer360pro.audio

import android.app.Notification
import android.app.NotificationChannel
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log

class PlaybackCaptureService : Service() {

    private data class SessionKey(val sessionId: String, val generation: Long)
    private data class ForegroundOwner(
        val instanceToken: Any,
        val key: SessionKey
    )

    companion object {
        const val CHANNEL_ID = "tk_eq_playback_capture_channel"
        const val NOTIFICATION_ID = 3601
        private const val ACTION_START = "com.mixer360pro.audio.action.START_CAPTURE"
        private const val ACTION_STOP = "com.mixer360pro.audio.action.STOP_CAPTURE"
        private const val EXTRA_SESSION_ID = "capture_session_id"
        private const val EXTRA_GENERATION = "capture_generation"
        private const val TAG = "PlaybackCaptureService"

        private val sessionLock = Any()
        private var desiredSession: SessionKey? = null
        private var foregroundOwner: ForegroundOwner? = null
        private var foregroundCallback: Pair<SessionKey, (String, Long) -> Unit>? = null

        fun registerForegroundCallback(
            sessionId: String,
            generation: Long,
            callback: (String, Long) -> Unit
        ) {
            require(sessionId.isNotBlank())
            synchronized(sessionLock) {
                val key = SessionKey(sessionId, generation)
                desiredSession = key
                foregroundCallback = key to callback
            }
        }

        fun startSession(context: Context, sessionId: String, generation: Long) {
            val key = SessionKey(sessionId, generation)
            val requested = synchronized(sessionLock) { desiredSession == key }
            if (!requested) return
            val intent = Intent(context, PlaybackCaptureService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_SESSION_ID, sessionId)
                putExtra(EXTRA_GENERATION, generation)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stopSession(context: Context, sessionId: String, generation: Long) {
            val key = SessionKey(sessionId, generation)
            val requested = synchronized(sessionLock) { desiredSession == key }
            if (!requested) return
            val intent = Intent(context, PlaybackCaptureService::class.java).apply {
                action = ACTION_STOP
                putExtra(EXTRA_SESSION_ID, sessionId)
                putExtra(EXTRA_GENERATION, generation)
            }
            try {
                context.startService(intent)
            } catch (e: Exception) {
                Log.w(TAG, "Session-scoped STOP delivery failed: " + e.message)
            }
        }
    }

    private val instanceToken = Any()
    private var serviceSessionKey: SessionKey? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val command = intent?.action ?: return START_NOT_STICKY
        val sessionId = intent.getStringExtra(EXTRA_SESSION_ID)
        val generation = intent.getLongExtra(EXTRA_GENERATION, Long.MIN_VALUE)
        if (sessionId.isNullOrBlank() || generation == Long.MIN_VALUE) {
            return START_NOT_STICKY
        }
        val key = SessionKey(sessionId, generation)

        when (command) {
            ACTION_START -> {
                ensureNotificationChannel()
                val notification = buildCaptureNotification()
                var callback: ((String, Long) -> Unit)? = null

                // Serialize desired-session changes, foreground ownership and
                // startForeground so an old instance cannot publish over a new one.
                synchronized(sessionLock) {
                    if (desiredSession != key) return START_NOT_STICKY

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        startForeground(
                            NOTIFICATION_ID,
                            notification,
                            ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                        )
                    } else {
                        startForeground(NOTIFICATION_ID, notification)
                    }

                    serviceSessionKey = key
                    foregroundOwner = ForegroundOwner(instanceToken, key)
                    if (foregroundCallback?.first == key) {
                        callback = foregroundCallback?.second
                        foregroundCallback = null
                    }
                }

                try {
                    callback?.invoke(sessionId, generation)
                } catch (e: Exception) {
                    Log.e(TAG, "Foreground-ready callback failed: " + e.message, e)
                }
            }

            ACTION_STOP -> {
                val stopped = synchronized(sessionLock) {
                    // A stale STOP must not remove a newer Session's notification.
                    if (desiredSession != key || serviceSessionKey != key) {
                        false
                    } else {
                        val owner = foregroundOwner
                        if (owner?.instanceToken === instanceToken && owner.key == key) {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                                stopForeground(STOP_FOREGROUND_REMOVE)
                            } else {
                                @Suppress("DEPRECATION")
                                stopForeground(true)
                            }
                            foregroundOwner = null
                        }
                        serviceSessionKey = null
                        desiredSession = null
                        if (foregroundCallback?.first == key) foregroundCallback = null
                        true
                    }
                }
                if (stopped) stopSelfResult(startId)
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        synchronized(sessionLock) {
            val key = serviceSessionKey
            val owner = foregroundOwner
            // The old Service instance may destroy only its own foreground owner.
            if (key != null &&
                owner?.instanceToken === instanceToken &&
                owner.key == key
            ) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    stopForeground(STOP_FOREGROUND_REMOVE)
                } else {
                    @Suppress("DEPRECATION")
                    stopForeground(true)
                }
                foregroundOwner = null
            }

            if (key != null) {
                if (desiredSession == key) desiredSession = null
                if (foregroundCallback?.first == key) foregroundCallback = null
            }
            serviceSessionKey = null
        }
        super.onDestroy()
    }

    private fun buildCaptureNotification(): Notification {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
                .setContentTitle("TK EQ Master • Live DSP Capture")
                .setContentText("Processing system audio through 30-band DSP")
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setOngoing(true)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setContentTitle("TK EQ Master • Live DSP Capture")
                .setContentText("Processing system audio through 30-band DSP")
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setOngoing(true)
                .build()
        }
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(android.app.NotificationManager::class.java) ?: return
            if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "TK EQ Master Audio Capture",
                    android.app.NotificationManager.IMPORTANCE_LOW
                )
                channel.description = "Allows live DSP capture from other audio apps"
                manager.createNotificationChannel(channel)
            }
        }
    }
}