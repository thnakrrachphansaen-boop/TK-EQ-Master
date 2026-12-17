package com.mixer360pro.audio

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.sqrt

@CapacitorPlugin(
    name = "SystemAudioCapturePlugin",
    permissions = [
        Permission(
            alias = "audio",
            strings = [
                Manifest.permission.RECORD_AUDIO,
                Manifest.permission.MODIFY_AUDIO_SETTINGS
            ]
        )
    ]
)
class SystemAudioCapturePlugin : Plugin() {
    companion object {
        private const val TAG = "SystemAudioCapture"
        private const val SAMPLE_RATE = 48000
        private const val FRAMES_PER_CHUNK = 1024
    }

    @Volatile private var running = false
    @Volatile private var status: String = "idle"
    @Volatile private var captureThread: Thread? = null
    private var projection: MediaProjection? = null
    private var recorder: AudioRecord? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private val captureSessionLock = Any()
    private var captureSessionId: String? = null
    private var captureSessionGeneration: Long = 0L

    private fun isCurrentCaptureSession(sessionId: String, generation: Long): Boolean =
        synchronized(captureSessionLock) {
            captureSessionId == sessionId && captureSessionGeneration == generation
        }

    @PluginMethod
    fun isSupported(call: PluginCall) {
        val supported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
        call.resolve(
            JSObject()
                .put("supported", supported)
                .put("sdkInt", Build.VERSION.SDK_INT)
                .put("native", true)
        )
    }

    @PluginMethod
    fun checkCapturePermissions(call: PluginCall) {
        val supported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
        val hasRecordAudio = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        call.resolve(
            JSObject()
                .put("supported", supported)
                .put("recordAudioGranted", hasRecordAudio)
                .put("running", running)
                .put("status", status)
        )
    }

    @PluginMethod
    fun getSystemCaptureStatus(call: PluginCall) {
        call.resolve(
            JSObject()
                .put("status", status)
                .put("active", running && status == "active")
                .put("supported", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        )
    }

    @PluginMethod
    fun startSystemAudioCapture(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            emitState("restricted_browser", "AudioPlaybackCapture requires Android 10 (API 29) or later.")
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("supported", false)
                    .put("permissionGranted", false)
                    .put("status", "restricted_browser")
                    .put("message", "System audio capture requires Android 10 (API 29) or later.")
            )
            return
        }

        if (running && recorder != null && projection != null) {
            emitState("active", "System audio capture is already active.")
            call.resolve(
                JSObject()
                    .put("started", true)
                    .put("supported", true)
                    .put("permissionGranted", true)
                    .put("status", "active")
                    .put("message", "System audio capture is already active.")
            )
            return
        }

        if (getPermissionState("audio") != PermissionState.GRANTED &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissionForAlias("audio", call, "onAudioPermissionResult")
            return
        }

        launchMediaProjectionConsent(call)
    }

    @PermissionCallback
    private fun onAudioPermissionResult(call: PluginCall?) {
        if (call == null) return
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        if (!granted) {
            emitState("permission_denied", "RECORD_AUDIO permission was denied.")
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("supported", true)
                    .put("permissionGranted", false)
                    .put("status", "permission_denied")
                    .put("message", "Microphone / audio capture permission is required.")
            )
            return
        }

        launchMediaProjectionConsent(call)
    }

    private fun launchMediaProjectionConsent(call: PluginCall) {
        try {
            val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
            if (manager == null) {
                emitState("error", "MediaProjectionManager unavailable")
                call.resolve(
                    JSObject()
                        .put("started", false)
                        .put("supported", true)
                        .put("permissionGranted", false)
                        .put("status", "error")
                        .put("message", "Android MediaProjectionManager is unavailable.")
                )
                return
            }
            startActivityForResult(call, manager.createScreenCaptureIntent(), "onProjectionConsentResult")
        } catch (e: Exception) {
            Log.e(TAG, "Unable to request MediaProjection consent", e)
            emitState("error", e.message ?: "MediaProjection prompt error")
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("supported", true)
                    .put("permissionGranted", false)
                    .put("status", "error")
                    .put("message", "Unable to request Android capture consent: ${e.message}")
            )
        }
    }

    @ActivityCallback
    private fun onProjectionConsentResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val resultCode = result.resultCode
        val data = result.data

        if (resultCode != Activity.RESULT_OK || data == null) {
            emitState("permission_denied", "MediaProjection permission was not granted.")
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("supported", true)
                    .put("permissionGranted", false)
                    .put("status", "permission_denied")
                    .put("message", "MediaProjection permission was not granted.")
            )
            return
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            emitState("restricted_browser", "Requires Android 10+")
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("supported", false)
                    .put("permissionGranted", false)
                    .put("status", "restricted_browser")
                    .put("message", "Requires Android 10 (API 29) or later.")
            )
            return
        }

        stopCapture("restarting")

        // Use the shared Session-aware foreground service API.
        val sessionId = java.util.UUID.randomUUID().toString()
        val generation = System.nanoTime().coerceAtLeast(1L)
        synchronized(captureSessionLock) {
            captureSessionId = sessionId
            captureSessionGeneration = generation
        }
        PlaybackCaptureService.registerForegroundCallback(
            sessionId,
            generation
        ) { callbackSessionId, callbackGeneration ->
            if (callbackSessionId == sessionId &&
                callbackGeneration == generation &&
                isCurrentCaptureSession(sessionId, generation)
            ) {
                startPlaybackCapture(call, resultCode, data, sessionId, generation)
            }
        }
        PlaybackCaptureService.startSession(context, sessionId, generation)
    }

    @SuppressLint("MissingPermission")
    private fun startPlaybackCapture(
        call: PluginCall,
        resultCode: Int,
        data: Intent,
        sessionId: String,
        generation: Long
    ) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
            !isCurrentCaptureSession(sessionId, generation)
        ) {
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("supported", false)
                    .put("status", "restricted_browser")
                    .put("message", "Requires Android 10+")
            )
            return
        }

        try {
            val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val mediaProjection = manager.getMediaProjection(resultCode, data)
                ?: throw IllegalStateException("Android did not provide a MediaProjection session")

            val projectionAccepted = synchronized(captureSessionLock) {
                if (captureSessionId != sessionId ||
                    captureSessionGeneration != generation
                ) false else {
                    projection = mediaProjection
                    true
                }
            }
            if (!projectionAccepted) {
                mediaProjection.stop()
                call.resolve(JSObject().put("started", false).put("status", "stale_session"))
                return
            }
            mediaProjection.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() {
                    if (isCurrentCaptureSession(sessionId, generation) &&
                        projection === mediaProjection
                    ) {
                        stopCapture("projection_stopped", sessionId, generation)
                    }
                }
            }, mainHandler)

            val config = AudioPlaybackCaptureConfiguration.Builder(mediaProjection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build()

            val format = AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(SAMPLE_RATE)
                .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
                .build()

            val minBytes = AudioRecord.getMinBufferSize(
                SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_STEREO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            if (minBytes <= 0) {
                throw IllegalStateException("Android reports no compatible playback-capture buffer")
            }

            val bufferBytes = maxOf(minBytes * 2, FRAMES_PER_CHUNK * 4 * 2)
            val audioRecord = AudioRecord.Builder()
                .setAudioFormat(format)
                .setBufferSizeInBytes(bufferBytes)
                .setAudioPlaybackCaptureConfig(config)
                .build()

            if (audioRecord.state != AudioRecord.STATE_INITIALIZED) {
                audioRecord.release()
                throw IllegalStateException("Android could not initialize AudioRecord playback capture")
            }

            val recorderAccepted = synchronized(captureSessionLock) {
                if (captureSessionId != sessionId ||
                    captureSessionGeneration != generation ||
                    projection == null
                ) false else {
                    recorder = audioRecord
                    true
                }
            }
            if (!recorderAccepted) {
                audioRecord.release()
                mediaProjection.stop()
                call.resolve(JSObject().put("started", false).put("status", "stale_session"))
                return
            }
            audioRecord.startRecording()
            if (audioRecord.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
                throw IllegalStateException("AudioRecord failed to enter recording state")
            }

            synchronized(captureSessionLock) {
                if (captureSessionId != sessionId ||
                    captureSessionGeneration != generation
                ) {
                    audioRecord.release()
                    mediaProjection.stop()
                    call.resolve(JSObject().put("started", false).put("status", "stale_session"))
                    return
                }
                running = true
            }
            emitState("waiting_for_audio", "Capture active; waiting for media playback frames.")
            startReadLoop(audioRecord, sessionId, generation)

            call.resolve(
                JSObject()
                    .put("started", true)
                    .put("supported", true)
                    .put("permissionGranted", true)
                    .put("status", "active")
                    .put("message", "System audio capture active.")
            )
        } catch (e: Exception) {
            Log.e(TAG, "System playback capture failed to start", e)
            stopCapture("start_failed", sessionId, generation)
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("supported", true)
                    .put("permissionGranted", true)
                    .put("status", "error")
                    .put("message", "Capture could not start: ${e.message ?: "unknown error"}")
            )
        }
    }

    private fun startReadLoop(audioRecord: AudioRecord, sessionId: String, generation: Long) {
        captureThread = thread(start = true, name = "TKSystemAudioCapture-" + generation) {
            val bytes = ByteArray(FRAMES_PER_CHUNK * 4)
            var zeroChunks = 0
            var announcedBlocked = false
            var announcedActive = false

            while (running &&
                !Thread.currentThread().isInterrupted &&
                isCurrentCaptureSession(sessionId, generation) &&
                projection != null &&
                recorder === audioRecord
            ) {
                val count = try {
                    audioRecord.read(bytes, 0, bytes.size, AudioRecord.READ_BLOCKING)
                } catch (e: Exception) {
                    Log.e(TAG, "Playback capture read failed", e)
                    -1
                }

                if (!isCurrentCaptureSession(sessionId, generation) || recorder !== audioRecord) break
                if (count > 0) {
                    val usable = count - (count % 4)
                    if (usable > 0) {
                        var sum = 0.0
                        var samples = 0
                        var nonZero = false
                        var i = 0
                        while (i + 1 < usable) {
                            val value = ((bytes[i + 1].toInt() shl 8) or (bytes[i].toInt() and 0xff)).toShort().toInt()
                            if (abs(value) > 4) {
                                nonZero = true
                            }
                            val normalized = value / 32768.0
                            sum += normalized * normalized
                            samples++
                            i += 2
                        }

                        val rms = if (samples > 0) sqrt(sum / samples) else 0.0
                        val rmsDb = if (rms > 0.0001) 20.0 * log10(rms) else -60.0

                        if (!nonZero) {
                            zeroChunks++
                            if (zeroChunks >= 120 && !announcedBlocked && isExternalMediaPlaying()) {
                                announcedBlocked = true
                                announcedActive = false
                                emitState("blocked_by_app", "Source app blocks AudioPlaybackCapture (DRM or policy).")
                            }
                        } else {
                            zeroChunks = 0
                            if (!announcedActive || announcedBlocked) {
                                announcedBlocked = false
                                announcedActive = true
                                emitState("active", "Receiving live system audio frames.")
                            }
                        }

                        val b64 = Base64.encodeToString(bytes, 0, usable, Base64.NO_WRAP)
                        val payload = JSObject()
                            .put("sessionId", sessionId)
                            .put("generation", generation)
                            .put("pcm16", b64)
                            .put("pcmBase64", b64)
                            .put("sampleRate", SAMPLE_RATE)
                            .put("channels", 2)
                            .put("rms", rms)
                            .put("rmsDb", rmsDb)
                            .put("allZero", !nonZero)
                        notifyListeners("systemAudioPcm", payload)
                    }
                } else if (count < 0) {
                    Log.w(TAG, "AudioRecord returned error code $count")
                    emitState("read_error", "AudioRecord read error: $count", count)
                    break
                }
            }

            if (running && isCurrentCaptureSession(sessionId, generation)) {
                stopCapture("capture_ended", sessionId, generation)
            }
        }
    }

    private fun isExternalMediaPlaying(): Boolean {
        return try {
            val sessionManager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
            val componentName = ComponentName(context, "com.mixer360pro.audio.NotificationMediaService")
            val controllers = sessionManager?.getActiveSessions(componentName) ?: emptyList()
            controllers.any {
                it.packageName != context.packageName &&
                    it.playbackState?.state == PlaybackState.STATE_PLAYING
            }
        } catch (_: Exception) {
            false
        }
    }

    @PluginMethod
    fun resumeSystemCaptureIfAuthorized(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.resolve(JSObject().put("resumed", false).put("requiresPrompt", false).put("status", "idle"))
            return
        }
        val hasRecordAudio = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasRecordAudio || !running || recorder == null || projection == null) {
            call.resolve(JSObject().put("resumed", false).put("requiresPrompt", true).put("status", "idle"))
            return
        }
        emitState("active", "System audio capture active.")
        call.resolve(JSObject().put("resumed", true).put("requiresPrompt", false).put("status", "active"))
    }

    @PluginMethod
    fun stopSystemAudioCapture(call: PluginCall) {
        stopCapture("stopped_by_user")
        call.resolve(JSObject().put("stopped", true))
    }

    private fun emitState(newState: String, reason: String = "", code: Int? = null) {
        status = when (newState) {
            "active", "waiting_for_audio" -> "active"
            "blocked_by_app" -> "blocked_by_app"
            "permission_denied" -> "permission_denied"
            "restricted_browser" -> "restricted_browser"
            "read_error", "start_failed", "error" -> "error"
            else -> "idle"
        }
        val ev = JSObject()
            .put("state", newState)
            .put("status", status)
            .put("reason", reason)
        if (code != null) {
            ev.put("code", code)
        }
        notifyListeners("systemAudioState", ev)
    }

    private fun stopCapture(
        reason: String,
        expectedSessionId: String? = null,
        expectedGeneration: Long? = null
    ) {
        val detached = synchronized(captureSessionLock) {
            val currentId = captureSessionId
            val currentGeneration = captureSessionGeneration
            if (expectedSessionId != null &&
                (currentId != expectedSessionId || currentGeneration != expectedGeneration)
            ) return
            val resources = Triple(captureThread, recorder, projection)
            captureThread = null
            recorder = null
            projection = null
            captureSessionId = null
            captureSessionGeneration = 0L
            running = false
            resources to (currentId to currentGeneration)
        }

        val worker = detached.first.first
        val currentRecorder = detached.first.second
        val currentProjection = detached.first.third
        try {
            if (worker != null && worker !== Thread.currentThread()) worker.join(150)
        } catch (_: Exception) {}
        try { currentRecorder?.stop() } catch (_: Exception) {}
        try { currentRecorder?.release() } catch (_: Exception) {}
        try { currentProjection?.stop() } catch (_: Exception) {}

        val oldSessionId = detached.second.first
        val oldGeneration = detached.second.second
        if (oldSessionId != null) {
            PlaybackCaptureService.stopSession(context, oldSessionId, oldGeneration)
        }

        if (reason != "restarting") emitState(reason)
    }

    override fun handleOnDestroy() {
        stopCapture("plugin_destroyed")
        super.handleOnDestroy()
    }
}
