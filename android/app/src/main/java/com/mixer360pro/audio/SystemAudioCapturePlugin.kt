package com.mixer360pro.audio

import android.app.Activity
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.util.Base64
import android.util.Log
import com.getcapacitor.ActivityCallback
import com.getcapacitor.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "SystemAudioCapturePlugin")
class SystemAudioCapturePlugin : Plugin() {
    companion object {
        private const val TAG = "SystemAudioCapture"
        private const val SAMPLE_RATE = 48000
        private const val FRAMES_PER_CHUNK = 2048
    }

    @Volatile private var running = false
    @Volatile private var captureThread: Thread? = null
    private var projection: MediaProjection? = null
    private var recorder: AudioRecord? = null

    @PluginMethod
    fun startSystemAudioCapture(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.resolve(JSObject().put("started", false).put("supported", false)
                .put("message", "System audio capture requires Android 10 or later."))
            return
        }
        if (running) {
            call.resolve(JSObject().put("started", true).put("supported", true)
                .put("message", "System audio capture is already active."))
            return
        }
        try {
            val manager = context.getSystemService(MediaProjectionManager::class.java)
            startActivityForResult(call, manager.createScreenCaptureIntent(), "onProjectionConsentResult")
        } catch (e: Exception) {
            Log.e(TAG, "Unable to request MediaProjection consent", e)
            call.reject("Unable to request Android screen/audio capture consent: ${e.message}")
        }
    }

    @ActivityCallback
    private fun onProjectionConsentResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
            call.resolve(JSObject().put("started", false).put("supported", true)
                .put("permissionGranted", false).put("message", "MediaProjection permission was not granted."))
            return
        }
        try {
            val manager = context.getSystemService(MediaProjectionManager::class.java)
            val mediaProjection = manager.getMediaProjection(result.resultCode, result.data!!)
                ?: throw IllegalStateException("Android did not provide a MediaProjection session")
            projection = mediaProjection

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
                SAMPLE_RATE, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_16BIT
            )
            if (minBytes <= 0) throw IllegalStateException("Android reports no compatible playback-capture buffer")
            val bufferBytes = maxOf(minBytes * 2, FRAMES_PER_CHUNK * 2 * 2)
            val audioRecord = AudioRecord.Builder()
                .setAudioFormat(format)
                .setBufferSizeInBytes(bufferBytes)
                .setAudioPlaybackCaptureConfig(config)
                .build()
            if (audioRecord.state != AudioRecord.STATE_INITIALIZED) {
                audioRecord.release()
                throw IllegalStateException("Android could not initialize playback capture")
            }
            recorder = audioRecord
            mediaProjection.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() {
                    stopCapture("projection_stopped")
                }
            }, null)
            audioRecord.startRecording()
            if (audioRecord.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
                throw IllegalStateException("Android did not start the playback capture recorder")
            }
            running = true
            startReadLoop(audioRecord)
            call.resolve(JSObject().put("started", true).put("supported", true)
                .put("permissionGranted", true)
                .put("message", "Permission granted. Waiting for audio that the source app allows Android to capture."))
            notifyListeners("systemAudioState", JSObject().put("state", "waiting_for_audio"))
        } catch (e: Exception) {
            Log.e(TAG, "System playback capture failed to start", e)
            stopCapture("start_failed")
            call.resolve(JSObject().put("started", false).put("supported", true)
                .put("permissionGranted", true).put("message",
                    "Capture could not start on this device: ${e.message ?: "unknown error"}"))
        }
    }

    private fun startReadLoop(audioRecord: AudioRecord) {
        val worker = Thread({
            val bytes = ByteArray(FRAMES_PER_CHUNK * 2 * 2)
            while (running && !Thread.currentThread().isInterrupted) {
                val count = try {
                    audioRecord.read(bytes, 0, bytes.size, AudioRecord.READ_BLOCKING)
                } catch (e: Exception) {
                    Log.e(TAG, "Playback capture read failed", e)
                    -1
                }
                if (count > 0) {
                    val usable = count - (count % 4)
                    if (usable > 0) {
                        var sum = 0.0
                        var samples = 0
                        var i = 0
                        while (i + 1 < usable) {
                            val value = ((bytes[i + 1].toInt() shl 8) or (bytes[i].toInt() and 0xff)).toShort().toInt()
                            val normalized = value / 32768.0
                            sum += normalized * normalized
                            samples++
                            i += 2
                        }
                        val rms = if (samples > 0) kotlin.math.sqrt(sum / samples) else 0.0
                        val payload = JSObject()
                            .put("pcm16", Base64.encodeToString(bytes.copyOf(usable), Base64.NO_WRAP))
                            .put("sampleRate", SAMPLE_RATE)
                            .put("channels", 2)
                            .put("rms", rms)
                        notifyListeners("systemAudioPcm", payload)
                    }
                } else if (count < 0) {
                    Log.w(TAG, "AudioRecord returned error code $count")
                    notifyListeners("systemAudioState", JSObject().put("state", "read_error").put("code", count))
                    break
                }
            }
            if (running) stopCapture("capture_ended")
        }, "TKSystemAudioCapture")
        worker.priority = Thread.NORM_PRIORITY
        captureThread = worker
        worker.start()
    }

    @PluginMethod
    fun stopSystemAudioCapture(call: PluginCall) {
        stopCapture("stopped_by_user")
        call.resolve(JSObject().put("stopped", true))
    }

    private fun stopCapture(reason: String) {
        running = false
        val currentRecorder = recorder
        recorder = null
        try { currentRecorder?.stop() } catch (_: Exception) { }
        try { currentRecorder?.release() } catch (_: Exception) { }
        val currentProjection = projection
        projection = null
        try { currentProjection?.stop() } catch (_: Exception) { }
        captureThread = null
        notifyListeners("systemAudioState", JSObject().put("state", reason))
    }

    override fun handleOnDestroy() {
        stopCapture("plugin_destroyed")
        super.handleOnDestroy()
    }
}
