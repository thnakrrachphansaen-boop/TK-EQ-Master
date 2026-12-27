package com.mixer360pro.audio

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import java.io.File
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaMetadata
import android.media.audiofx.BassBoost
import android.media.audiofx.DynamicsProcessing
import android.media.audiofx.Equalizer
import android.media.audiofx.Virtualizer
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import android.util.Base64
import android.util.Log
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.sqrt
import kotlin.math.ln

@CapacitorPlugin(
    name = "AudioDspPlugin",
    permissions = [
        Permission(
            alias = "audio",
            strings = [Manifest.permission.RECORD_AUDIO, Manifest.permission.MODIFY_AUDIO_SETTINGS]
        )
    ]
)
class AudioDspPlugin : Plugin() {

    companion object {
        private const val TAG = "AudioDspPlugin"
        private const val AUDIO_SESSION_GLOBAL = 0
        private const val CAPTURE_SAMPLE_RATE = 48000
    }

    private var equalizer: Equalizer? = null
    private var bassBoost: BassBoost? = null
    private var virtualizer: Virtualizer? = null
    private var dynamicsProcessing: DynamicsProcessing? = null
    @Volatile private var nativeMbcEnabled = false

    // Session-0 Equalizer is a single stereo-linked system effect. Keep independent
    // UI L/R curves and map their average onto the device's actual native EQ bands.
    private val globalEqFrequenciesHz = doubleArrayOf(
        25.0, 31.5, 40.0, 50.0, 63.0, 80.0, 100.0, 125.0, 160.0, 200.0,
        250.0, 315.0, 400.0, 500.0, 630.0, 800.0, 1000.0, 1250.0, 1600.0, 2000.0,
        2500.0, 3150.0, 4000.0, 5000.0, 6300.0, 8000.0, 10000.0, 12500.0, 16000.0, 20000.0
    )
    private val globalEqBandsL = FloatArray(30)
    private val globalEqBandsR = FloatArray(30)

    private var isDspActive = true
    private var audioSessionId = AUDIO_SESSION_GLOBAL

    private data class CaptureSession(val sessionId: String, val generation: Long)
    private data class PendingCapture(val call: PluginCall, val session: CaptureSession)
    private data class CaptureResources(
        val session: CaptureSession,
        val record: AudioRecord?,
        val worker: Thread?,
        val projection: MediaProjection?
    )

    private val captureSessionLock = Any()
    @Volatile private var activeCaptureSessionId: String? = null
    @Volatile private var activeCaptureGeneration: Long = 0L
    private var captureGenerationCounter = 0L
    private var pendingCapture: PendingCapture? = null
    private var mediaProjection: MediaProjection? = null
    private var audioRecord: AudioRecord? = null
    @Volatile private var isCapturingSystemAudio = false
    @Volatile private var captureStatus: String = "idle"
    private var captureThread: Thread? = null

    override fun load() {
        super.load()
        Log.d(TAG, "AudioDspPlugin loaded into Capacitor bridge")
        initAudioEffects()
    }

    @PluginMethod
    fun getMonotonicClock(call: PluginCall) {
        call.resolve(JSObject().put("elapsedRealtimeNanos", SystemClock.elapsedRealtimeNanos()))
    }

    @PluginMethod
    fun exportDiagnosticsFile(call: PluginCall) {
        try {
            val json = call.getString("json") ?: throw IllegalArgumentException("Missing diagnostics JSON")
            val file = File(context.cacheDir, "TK-EQ-Master-audio-diagnostics-${System.currentTimeMillis()}.json")
            file.writeText(json, Charsets.UTF_8)
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "application/json"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(sendIntent, "Export TK EQ-Master diagnostics")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(chooser)
            call.resolve(JSObject().put("shared", true).put("filename", file.name))
        } catch (error: Exception) {
            call.reject("Could not export diagnostics file: ${error.message}", error)
        }
    }

    private fun initAudioEffects() {
        try {
            if (equalizer == null) {
                equalizer = Equalizer(0, audioSessionId).apply {
                    enabled = isDspActive
                }
                Log.d(TAG, "Native Equalizer initialized. Bands: ${equalizer?.numberOfBands}")
            }

            if (bassBoost == null) {
                bassBoost = BassBoost(0, audioSessionId).apply {
                    // Bass is processed by the shared Web Audio DSP graph.
                    // Keep the global Android effect disabled to prevent double processing.
                    enabled = false
                }
                Log.d(TAG, "Native BassBoost initialized. Strength supported: ${bassBoost?.strengthSupported}")
            }

            if (virtualizer == null) {
                virtualizer = Virtualizer(0, audioSessionId).apply {
                    // Stereo width is processed by AudioDspEngine; avoid a second native spatial stage.
                    enabled = false
                }
                Log.d(TAG, "Native Virtualizer initialized. Strength supported: ${virtualizer?.strengthSupported}")
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                if (dynamicsProcessing == null) {
                    try {
                        // Keep this existing Session-0 effect dedicated to MBC only.
                        // Pre-EQ, Post-EQ and Limiter remain owned by their existing app modules.
                        val dpConfig = DynamicsProcessing.Config.Builder(
                            0,
                            2,
                            false,
                            1,
                            true,
                            10,
                            false,
                            1,
                            false
                        ).build()

                        dynamicsProcessing = DynamicsProcessing(0, audioSessionId, dpConfig).apply {
                            // Compression and limiting are owned by the Web Audio DSP graph.
                            enabled = false
                        }
                        Log.d(TAG, "Native DynamicsProcessing (API 28+) initialized")
                    } catch (e: Exception) {
                        Log.e(TAG, "DynamicsProcessing initialization error: ${e.message}")
                    }
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error initializing Android audio effects: ${e.message}", e)
        }
    }

    @PluginMethod
    fun setMasterDsp(call: PluginCall) {
        val enabled = call.getBoolean("enabled", true) ?: true
        isDspActive = enabled

        try {
            equalizer?.enabled = enabled
            // Do not enable the global Android BassBoost: external PCM already passes
            // through the Web Audio bass shelf. Enabling both can cause pumping/phase artifacts.
            bassBoost?.enabled = false
            // Stereo width, compression and limiting are owned by AudioDspEngine.
            virtualizer?.enabled = false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                dynamicsProcessing?.enabled = enabled && nativeMbcEnabled
            }

            val ret = JSObject().apply {
                put("success", true)
                put("enabled", enabled)
            }
            call.resolve(ret)
        } catch (e: Exception) {
            Log.e(TAG, "setMasterDsp failure: ${e.message}")
            call.reject("Failed to toggle DSP: ${e.message}")
        }
    }

    @PluginMethod
    fun setBandGain(call: PluginCall) {
        val channel = call.getString("channel", "BOTH") ?: "BOTH"
        val bandIndex = call.getInt("bandIndex", 0) ?: 0
        val gainDb = call.getDouble("gainDb", 0.0)?.toFloat() ?: 0f
        if (bandIndex !in 0 until 30) {
            call.reject("Graphic EQ band index must be between 0 and 29")
            return
        }
        try {
            when (channel) {
                "L" -> globalEqBandsL[bandIndex] = gainDb
                "R" -> globalEqBandsR[bandIndex] = gainDb
                else -> {
                    globalEqBandsL[bandIndex] = gainDb
                    globalEqBandsR[bandIndex] = gainDb
                }
            }
            val applied = applyGlobalEqualizerCurve()
            call.resolve(JSObject().put("success", applied).put("globalSession", 0))
        } catch (e: Exception) {
            Log.e(TAG, "setBandGain failure: ${e.message}")
            call.reject("Failed to set band gain: ${e.message}")
        }
    }

    @PluginMethod
    fun setAllBands(call: PluginCall) {
        val gainsArray = call.getArray("gains")
        if (gainsArray == null) {
            call.reject("Gains array is required")
            return
        }
        val channel = call.getString("channel", "BOTH") ?: "BOTH"
        try {
            val count = minOf(30, gainsArray.length())
            for (i in 0 until count) {
                val gainDb = gainsArray.getDouble(i).toFloat()
                when (channel) {
                    "L" -> globalEqBandsL[i] = gainDb
                    "R" -> globalEqBandsR[i] = gainDb
                    else -> {
                        globalEqBandsL[i] = gainDb
                        globalEqBandsR[i] = gainDb
                    }
                }
            }
            val applied = applyGlobalEqualizerCurve()
            call.resolve(JSObject().put("success", applied).put("globalSession", 0))
        } catch (e: Exception) {
            Log.e(TAG, "setAllBands failure: ${e.message}")
            call.reject("Failed to set all bands: ${e.message}")
        }
    }

    private fun interpolateGlobalEqGain(freqHz: Double, gains: FloatArray): Float {
        val target = ln(freqHz.coerceIn(globalEqFrequenciesHz.first(), globalEqFrequenciesHz.last()))
        for (i in 0 until globalEqFrequenciesHz.lastIndex) {
            val lo = ln(globalEqFrequenciesHz[i])
            val hi = ln(globalEqFrequenciesHz[i + 1])
            if (target <= hi) {
                val fraction = ((target - lo) / (hi - lo)).toFloat().coerceIn(0f, 1f)
                return gains[i] + (gains[i + 1] - gains[i]) * fraction
            }
        }
        return gains.last()
    }

    private fun applyGlobalEqualizerCurve(): Boolean {
        val eq = equalizer ?: return false
        if (!eq.hasControl()) return false
        val range = eq.bandLevelRange
        val bandCount = eq.numberOfBands.toInt()
        for (band in 0 until bandCount) {
            val centerHz = eq.getCenterFreq(band.toShort()).toDouble() / 1000.0
            if (centerHz <= 0.0) continue
            // AudioEffect session 0 exposes one shared stereo curve, so average L/R
            // rather than letting the last channel update overwrite the other.
            val averaged = FloatArray(30) { i -> (globalEqBandsL[i] + globalEqBandsR[i]) * 0.5f }
            val gainDb = interpolateGlobalEqGain(centerHz, averaged)
            val milliBels = (gainDb * 100.0f).toInt()
                .coerceIn(range[0].toInt(), range[1].toInt()).toShort()
            eq.setBandLevel(band.toShort(), milliBels)
        }
        return true
    }

    @PluginMethod
    fun getGlobalDspStatus(call: PluginCall) {
        fun safeControl(effect: android.media.audiofx.AudioEffect?): Boolean {
            return try { effect?.hasControl() == true } catch (_: Exception) { false }
        }
        val eqControl = safeControl(equalizer)
        val bassControl = safeControl(bassBoost)
        val virtualizerControl = safeControl(virtualizer)
        val dynamicsControl = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            safeControl(dynamicsProcessing)
        } else false
        val eqEnabled = try { equalizer?.enabled == true } catch (_: Exception) { false }
        // This status describes only the session-0 EQ handle. Android does not
        // guarantee that session 0 receives every app's output audio.
        val controlOk = eqControl && eqEnabled
        call.resolve(
            JSObject()
                .put("sessionId", AUDIO_SESSION_GLOBAL)
                .put("global", true)
                .put("controlOk", controlOk)
                .put("systemWideGuaranteed", false)
                .put("equalizerControl", eqControl)
                .put("bassBoostControl", bassControl)
                .put("virtualizerControl", virtualizerControl)
                .put("dynamicsControl", dynamicsControl)
                .put("equalizerEnabled", eqEnabled)
                .put("dspEnabled", isDspActive)
                .put("nativeBandCount", try { equalizer?.numberOfBands?.toInt() ?: 0 } catch (_: Exception) { 0 })
                .put("note", if (controlOk) "Session-0 EQ control acquired; system-wide audio routing is not guaranteed" else "Session-0 EQ control unavailable or disabled")
        )
    }

    @PluginMethod
    fun setVolume(call: PluginCall) {
        val channel = call.getString("channel", "BOTH") ?: "BOTH"
        val gainDb = call.getDouble("gainDb", 0.0) ?: 0.0

        // Android AudioManager has no supported per-channel L/R gain API for the
        // global output mix. The real channel faders live in AudioDspEngine's
        // Web Audio graph and must not be reported as applied by this native stub.
        Log.d(TAG, "Native per-channel volume unavailable; channel=$channel gainDb=$gainDb")
        call.resolve(
            JSObject()
                .put("success", false)
                .put("applied", false)
                .put("scope", "web_audio_processed_monitor")
                .put("note", "Native global L/R volume is unavailable; AudioDspEngine owns processed-monitor channel gain")
        )
    }

    @PluginMethod
    fun setNativeMbc(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            call.resolve(
                JSObject()
                    .put("configured", false)
                    .put("active", false)
                    .put("mode", "native_unsupported_api")
                    .put("appDspFallbackAvailable", true)
                    .put("gainReductionAvailable", false)
                    .put("routingVerified", false)
            )
            return
        }

        val input = call.getArray("bands")
        if (input == null || input.length() != 10) {
            call.reject("Native MBC requires exactly 10 band configurations")
            return
        }

        val requestedEnabled = call.getBoolean("enabled", false) ?: false
        val effect = dynamicsProcessing
        if (effect == null) {
            nativeMbcEnabled = false
            call.resolve(
                JSObject()
                    .put("configured", false)
                    .put("active", false)
                    .put("mode", "native_effect_unavailable")
                    .put("routingVerified", false)
                    .put("gainReductionAvailable", false)
                    .put("reason", "Android DynamicsProcessing could not be created")
            )
            return
        }

        // Session 0 is OEM-dependent. Never claim Native MBC is usable unless
        // Android grants control of this exact DynamicsProcessing instance.
        val hasEffectControl = try { effect.hasControl() } catch (_: Exception) { false }
        if (!hasEffectControl) {
            nativeMbcEnabled = false
            try { effect.enabled = false } catch (_: Exception) {}
            call.resolve(
                JSObject()
                    .put("configured", false)
                    .put("active", false)
                    .put("mode", "native_effect_no_control")
                    .put("sessionId", audioSessionId)
                    .put("effectControl", false)
                    .put("routingVerified", false)
                    .put("gainReductionAvailable", false)
                    .put("appDspFallbackAvailable", true)
                    .put("reason", "Android did not grant control of the Session-0 DynamicsProcessing effect on this device")
            )
            return
        }

        try {
            val outputRate = (context.getSystemService(Context.AUDIO_SERVICE) as AudioManager)
                .getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE)
                ?.toIntOrNull() ?: CAPTURE_SAMPLE_RATE
            val nyquist = outputRate / 2f

            val bands = (0 until 10).map { index ->
                val item = input.getJSONObject(index)
                val enabled = item.getBoolean("enabled")
                val ratio = item.getDouble("ratio").toFloat()
                val threshold = item.getDouble("thresholdDb").toFloat()
                val makeup = item.optDouble("makeupGainDb", 0.0).toFloat()
                val cutoff = item.getDouble("cutoffHz").toFloat()
                val attack = item.getDouble("attackMs").toFloat()
                val release = item.getDouble("releaseMs").toFloat()
                val knee = item.optDouble("kneeDb", 6.0).toFloat()
                require(
                    cutoff.isFinite() && attack.isFinite() && release.isFinite() &&
                        ratio.isFinite() && threshold.isFinite() &&
                        makeup.isFinite() && knee.isFinite()
                ) { "MBC band contains a non-finite parameter at index " + index }
                require(attack > 0f && release > 0f) {
                    "MBC attack and release must be positive at index " + index
                }
                require(ratio >= 1f && ratio <= 20f) {
                    "MBC ratio out of range at index " + index
                }
                val band = DynamicsProcessing.MbcBand(
                    true,
                    cutoff,
                    attack,
                    release,
                    if (enabled) ratio else 1f,
                    if (enabled) threshold else 0f,
                    if (enabled) knee else 0f,
                    -80f,
                    1f,
                    0f,
                    if (enabled) makeup else 0f
                )
                band
            }

            val cutoffs = bands.map { it.cutoffFrequency }
            require(cutoffs.all { it > 0f && it < nyquist }) {
                "MBC cutoffs must be below output Nyquist ($nyquist Hz)"
            }
            require(cutoffs.zipWithNext().all { (a, b) -> b > a }) {
                "MBC cutoff frequencies must be strictly increasing"
            }

            val config = effect.config
            val channels = effect.getChannelCount()
            require(channels > 0)
            require(config.getMbcBandCount() == 10) {
                "Existing Native DynamicsProcessing instance does not contain 10 MBC bands"
            }

            // Configure every band on every channel of the existing Session-0 effect.
            for (channel in 0 until channels) {
                for (index in 0 until 10) {
                    effect.setMbcBandByChannelIndex(channel, index, bands[index])
                }
                val mbcStage = DynamicsProcessing.Mbc(
                    effect.getMbcByChannelIndex(channel)
                ).apply {
                    // Keep the stage enabled. Disabled bands are neutralized
                    // by ratio=1, threshold=0, knee=0 and makeup=0 above.
                    setEnabled(true)
                }
                effect.setMbcByChannelIndex(channel, mbcStage)
            }

            nativeMbcEnabled = requestedEnabled
            effect.enabled = isDspActive && nativeMbcEnabled

            // Re-check control after configuration; OEM effect arbitration can
            // revoke it while parameters are being applied.
            if (!effect.hasControl()) {
                nativeMbcEnabled = false
                try { effect.enabled = false } catch (_: Exception) {}
                call.resolve(
                    JSObject()
                        .put("configured", false)
                        .put("active", false)
                        .put("mode", "native_effect_control_lost")
                        .put("sessionId", audioSessionId)
                        .put("effectControl", false)
                        .put("routingVerified", false)
                        .put("gainReductionAvailable", false)
                        .put("appDspFallbackAvailable", true)
                        .put("reason", "Android revoked DynamicsProcessing control during configuration")
                )
                return
            }

            val readBack = effect.config
            val verified = (0 until channels).all { channel ->
                (0 until 10).all { index ->
                    val actual = readBack.getMbcBandByChannelIndex(channel, index)
                    val expected = bands[index]
                    kotlin.math.abs(actual.cutoffFrequency - expected.cutoffFrequency) < 0.5f &&
                        kotlin.math.abs(actual.threshold - expected.threshold) < 0.1f &&
                        kotlin.math.abs(actual.ratio - expected.ratio) < 0.01f &&
                        kotlin.math.abs(actual.attackTime - expected.attackTime) < 0.1f &&
                        kotlin.math.abs(actual.releaseTime - expected.releaseTime) < 0.1f &&
                        kotlin.math.abs(actual.kneeWidth - expected.kneeWidth) < 0.1f &&
                        kotlin.math.abs(actual.postGain - expected.postGain) < 0.1f
                }
            }

            if (!verified) {
                nativeMbcEnabled = false
                // Disable only the shared effect; never bypass individual MBC stages.
                effect.enabled = false
            }

            call.resolve(
                JSObject()
                    .put("configured", verified)
                    .put("active", effect.enabled && verified)
                    .put("mode", "native_session_0_mbc_10_band")
                    .put("sessionId", audioSessionId)
                    .put("effectControl", effect.hasControl())
                    .put("channelsConfigured", channels)
                    .put("bandsConfigured", 10)
                    .put("readBackVerified", verified)
                    .put("outputSampleRate", outputRate)
                    .put("gainReductionAvailable", false)
                    .put("routingVerified", false)
                    .put("appDspFallbackAvailable", true)
                    .put("note", "MBC parameters were read back from the Session-0 effect. Android does not confirm that this WebView playback stream is routed through Session 0.")
            )
        } catch (e: Exception) {
            nativeMbcEnabled = false
            try { effect.enabled = false } catch (_: Exception) {}
            Log.e(TAG, "setNativeMbc failed: ${e.message}", e)
            call.resolve(
                JSObject()
                    .put("configured", false)
                    .put("active", false)
                    .put("mode", "native_mbc_error")
                    .put("reason", e.message ?: "Unknown Native MBC error")
                    .put("gainReductionAvailable", false)
                    .put("routingVerified", false)
            )
        }
    }

    @PluginMethod
    fun setCompressor(call: PluginCall) {
        // Legacy broadband compressor endpoint retained for compatibility.
        // It must never toggle or overwrite the independent Native MBC stage.
        call.resolve(
            JSObject()
                .put("success", false)
                .put("applied", false)
                .put("scope", "legacy_broadband_not_used")
                .put("note", "Use the 10-band MBC endpoint; no single broadband compressor is applied here.")
        )
    }

    @PluginMethod
    fun setLimiter(call: PluginCall) {
        // Preserve the existing Web Audio limiter path. This method does not
        // modify the Native MBC stage or the DynamicsProcessing global enable flag.
        call.resolve(
            JSObject()
                .put("success", false)
                .put("applied", false)
                .put("scope", "web_audio_limiter")
                .put("note", "Existing app limiter remains authoritative; Native MBC state is unchanged.")
        )
    }

    @PluginMethod
    fun setBassBoost(call: PluginCall) {
        val enabled = call.getBoolean("enabled", true) ?: true
        val strength = call.getInt("strength", 500) ?: 500

        try {
            // Bass Boost is intentionally handled only by AudioDspEngine's shared
            // Web Audio graph. The Android session-0 effect is global and would stack
            // a second bass processor on the processed-monitor output.
            bassBoost?.enabled = false
            call.resolve(
                JSObject()
                    .put("success", false)
                    .put("applied", false)
                    .put("scope", "web_audio")
                    .put("note", "Native BassBoost is intentionally disabled; AudioDspEngine applies Bass Boost in its Web Audio graph")
            )
        } catch (e: Exception) {
            Log.e(TAG, "setBassBoost error: ${e.message}")
            call.reject("Failed to set Bass Boost: ${e.message}")
        }
    }

    @PluginMethod
    fun setVirtualizer(call: PluginCall) {
        val enabled = call.getBoolean("enabled", true) ?: true
        val strength = call.getInt("strength", 500) ?: 500

        try {
            // Native session-0 Virtualizer is deliberately not used: it can stack
            // with the real stereo-width matrix in AudioDspEngine and is not a
            // guaranteed route for every app's playback.
            virtualizer?.enabled = false
            call.resolve(
                JSObject()
                    .put("success", false)
                    .put("applied", false)
                    .put("scope", "web_audio_stereo_width")
                    .put("note", "Native session-0 Virtualizer disabled; AudioDspEngine applies stereo width")
            )
        } catch (e: Exception) {
            Log.e(TAG, "setVirtualizer error: ${e.message}")
            call.reject("Failed to set Virtualizer: ${e.message}")
        }
    }

    @PluginMethod
    fun requestAudioPermission(call: PluginCall) {
        val permissionState = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO)
        if (permissionState == PackageManager.PERMISSION_GRANTED) {
            call.resolve(JSObject().put("granted", true))
        } else {
            requestPermissionForAlias("audio", call, "audioPermissionCallback")
        }
    }

    private fun isCurrentCaptureSession(session: CaptureSession): Boolean =
        synchronized(captureSessionLock) {
            activeCaptureSessionId == session.sessionId &&
                activeCaptureGeneration == session.generation
        }

    private fun isCaptureOwner(
        session: CaptureSession,
        projection: MediaProjection,
        record: AudioRecord
    ): Boolean = synchronized(captureSessionLock) {
        activeCaptureSessionId == session.sessionId &&
            activeCaptureGeneration == session.generation &&
            mediaProjection === projection &&
            audioRecord === record &&
            isCapturingSystemAudio
    }

    private fun detachCaptureResourcesLocked(
        session: CaptureSession,
        expectedProjection: MediaProjection? = null
    ): CaptureResources? {
        if (activeCaptureSessionId != session.sessionId ||
            activeCaptureGeneration != session.generation
        ) return null

        val currentProjection = mediaProjection
        if (expectedProjection != null && currentProjection !== expectedProjection) {
            return null
        }

        val detached = CaptureResources(
            session = session,
            record = audioRecord,
            worker = captureThread,
            projection = currentProjection
        )
        audioRecord = null
        captureThread = null
        mediaProjection = null
        isCapturingSystemAudio = false
        activeCaptureSessionId = null
        activeCaptureGeneration = 0L
        return detached
    }

    private fun cleanupDetachedCapture(
        resources: CaptureResources,
        stopProjection: Boolean
    ) {
        try {
            try { resources.record?.stop() } catch (_: Exception) {}
            try {
                resources.worker?.let {
                    if (it !== Thread.currentThread()) it.join(1000)
                }
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
            } catch (_: Exception) {}
            try { resources.record?.release() } catch (_: Exception) {}
            if (stopProjection) {
                try { resources.projection?.stop() } catch (_: Exception) {}
            }
        } finally {
            PlaybackCaptureService.stopSession(
                context,
                resources.session.sessionId,
                resources.session.generation
            )
        }
    }

    private fun stopCaptureInternal(
        session: CaptureSession,
        expectedProjection: MediaProjection? = null,
        stopProjection: Boolean = true
    ) {
        val detached = synchronized(captureSessionLock) {
            detachCaptureResourcesLocked(session, expectedProjection)
        } ?: return
        cleanupDetachedCapture(detached, stopProjection)
    }

    private fun clearPendingCapture(session: CaptureSession, resolveCancelled: Boolean) {
        val pending = synchronized(captureSessionLock) {
            val current = pendingCapture
            if (current?.session == session) {
                pendingCapture = null
                current
            } else null
        }
        if (resolveCancelled) {
            pending?.call?.resolve(
                JSObject()
                    .put("started", false)
                    .put("status", "cancelled")
                    .put("sessionId", session.sessionId)
            )
        }
    }

    private fun beginCaptureSession(call: PluginCall): CaptureSession {
        var oldPending: PendingCapture? = null
        var oldResources: CaptureResources? = null
        val session = synchronized(captureSessionLock) {
            oldPending = pendingCapture
            val oldId = activeCaptureSessionId
            if (oldId != null) {
                oldResources = detachCaptureResourcesLocked(
                    CaptureSession(oldId, activeCaptureGeneration)
                )
            }
            captureGenerationCounter += 1L
            val next = CaptureSession(
                java.util.UUID.randomUUID().toString(),
                captureGenerationCounter
            )
            activeCaptureSessionId = next.sessionId
            activeCaptureGeneration = next.generation
            pendingCapture = PendingCapture(call, next)
            next
        }

        oldPending?.call?.resolve(
            JSObject().put("started", false).put("status", "cancelled")
                .put("reason", "Superseded by a newer capture request")
        )
        oldResources?.let { cleanupDetachedCapture(it, true) }
        return session
    }

    private fun emitSystemStatus(
        status: String,
        reason: String,
        session: CaptureSession
    ) {
        val current = synchronized(captureSessionLock) {
            activeCaptureSessionId == session.sessionId &&
                activeCaptureGeneration == session.generation
        }
        if (!current) return
        captureStatus = status
        val ev = JSObject().apply {
            put("sessionId", session.sessionId)
            put("generation", session.generation)
            put("status", status)
            put("reason", reason)
            put("timestampMs", System.currentTimeMillis())
        }
        notifyListeners("systemAudioStatus", ev)
    }

    @PermissionCallback
    private fun audioPermissionCallback(call: PluginCall) {
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        val pending = synchronized(captureSessionLock) {
            pendingCapture?.takeIf { it.call === call }
        }
        if (pending == null) {
            call.resolve(JSObject().put("granted", granted))
            return
        }
        if (!isCurrentCaptureSession(pending.session)) {
            call.resolve(JSObject().put("started", false).put("status", "stale_session"))
            return
        }
        if (granted) {
            launchMediaProjectionPrompt(call, pending.session)
        } else {
            emitSystemStatus("permission_denied", "RECORD_AUDIO denied", pending.session)
            clearPendingCapture(pending.session, false)
            stopCaptureInternal(pending.session)
            call.resolve(
                JSObject().put("started", false).put("status", "permission_denied")
                    .put("sessionId", pending.session.sessionId)
            )
        }
    }

    @PluginMethod
    fun startSystemCapture(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.resolve(
                JSObject().put("started", false).put("status", "restricted_browser")
                    .put("reason", "AudioPlaybackCapture requires Android 10 (API 29+)")
            )
            return
        }

        val session = beginCaptureSession(call)
        Log.i(TAG, "CAPTURE_START_REQUEST session=${session.sessionId} generation=${session.generation} sdk=${Build.VERSION.SDK_INT}")
        emitSystemStatus("starting", "Waiting for capture consent", session)

        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            launchMediaProjectionPrompt(call, session)
        } else {
            requestPermissionForAlias("audio", call, "audioPermissionCallback")
        }
    }

    private fun launchMediaProjectionPrompt(call: PluginCall, session: CaptureSession) {
        if (!isCurrentCaptureSession(session)) {
            call.resolve(JSObject().put("started", false).put("status", "stale_session"))
            return
        }
        try {
            val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE)
                as? MediaProjectionManager
            if (manager == null) {
                emitSystemStatus("error", "MediaProjectionManager unavailable", session)
                clearPendingCapture(session, false)
                stopCaptureInternal(session)
                call.resolve(JSObject().put("started", false).put("status", "error"))
                return
            }
            startActivityForResult(
                call,
                manager.createScreenCaptureIntent(),
                "mediaProjectionResult"
            )
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start MediaProjection prompt: " + e.message, e)
            emitSystemStatus("error", e.message ?: "MediaProjection prompt failed", session)
            clearPendingCapture(session, false)
            stopCaptureInternal(session)
            call.resolve(JSObject().put("started", false).put("status", "error"))
        }
    }

    @ActivityCallback
    private fun mediaProjectionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val pending = synchronized(captureSessionLock) {
            pendingCapture?.takeIf { it.call === call }
        }
        if (pending == null || !isCurrentCaptureSession(pending.session)) {
            call.resolve(JSObject().put("started", false).put("status", "stale_session"))
            return
        }
        val session = pending.session
        val resultCode = result.resultCode
        val data = result.data
        if (resultCode != Activity.RESULT_OK || data == null) {
            emitSystemStatus("permission_denied", "User cancelled screen/audio capture", session)
            clearPendingCapture(session, false)
            stopCaptureInternal(session)
            call.resolve(JSObject().put("started", false).put("status", "permission_denied"))
            return
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            emitSystemStatus("restricted_browser", "Requires Android 10+", session)
            clearPendingCapture(session, false)
            stopCaptureInternal(session)
            call.resolve(JSObject().put("started", false).put("status", "restricted_browser"))
            return
        }

        synchronized(captureSessionLock) {
            if (pendingCapture?.session == session) pendingCapture = null
        }

        try {
            PlaybackCaptureService.registerForegroundCallback(
                session.sessionId,
                session.generation
            ) { callbackSessionId, callbackGeneration ->
                if (callbackSessionId == session.sessionId &&
                    callbackGeneration == session.generation &&
                    isCurrentCaptureSession(session)
                ) {
                    startPlaybackAudioRecord(call, resultCode, data, session)
                }
            }
            PlaybackCaptureService.startSession(
                context,
                session.sessionId,
                session.generation
            )
        } catch (e: Exception) {
            Log.e(TAG, "Unable to start capture foreground service: " + e.message, e)
            emitSystemStatus("error", e.message ?: "Foreground service start failed", session)
            stopCaptureInternal(session)
            call.resolve(JSObject().put("started", false).put("status", "service_start_failed"))
        }
    }

    @SuppressLint("MissingPermission")
    private fun startPlaybackAudioRecord(
        call: PluginCall,
        resultCode: Int,
        data: Intent,
        session: CaptureSession
    ) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
            !isCurrentCaptureSession(session)
        ) {
            call.resolve(JSObject().put("started", false).put("status", "stale_session"))
            return
        }

        var projection: MediaProjection? = null
        var record: AudioRecord? = null
        try {
            val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE)
                as MediaProjectionManager
            val acquiredProjection = manager.getMediaProjection(resultCode, data)
                ?: throw IllegalStateException("Could not acquire MediaProjection")
            projection = acquiredProjection

            val acceptedProjection = synchronized(captureSessionLock) {
                if (activeCaptureSessionId != session.sessionId ||
                    activeCaptureGeneration != session.generation ||
                    mediaProjection != null
                ) false else {
                    mediaProjection = acquiredProjection
                    true
                }
            }
            if (!acceptedProjection) {
                acquiredProjection.stop()
                call.resolve(JSObject().put("started", false).put("status", "stale_session"))
                return
            }

            val currentProjection = acquiredProjection
            currentProjection.registerCallback(
                object : MediaProjection.Callback() {
                    override fun onStop() {
                        if (!isCaptureProjectionOwner(session, currentProjection)) return
                        emitSystemStatus("idle", "MediaProjection stopped", session)
                        stopCaptureInternal(
                            session,
                            expectedProjection = currentProjection,
                            stopProjection = false
                        )
                    }
                },
                android.os.Handler(android.os.Looper.getMainLooper())
            )

            val config = AudioPlaybackCaptureConfiguration.Builder(currentProjection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build()
            val format = AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(CAPTURE_SAMPLE_RATE)
                .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
                .build()
            val minBuffer = AudioRecord.getMinBufferSize(
                CAPTURE_SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_STEREO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            if (minBuffer <= 0) {
                throw IllegalStateException("AudioRecord minimum buffer size invalid: " + minBuffer)
            }
            val builtRecord = AudioRecord.Builder()
                .setAudioFormat(format)
                .setBufferSizeInBytes(maxOf(minBuffer * 2, 4096))
                .setAudioPlaybackCaptureConfig(config)
                .build()
            record = builtRecord
            val currentRecord = builtRecord
            if (currentRecord.state != AudioRecord.STATE_INITIALIZED) {
                throw IllegalStateException("AudioRecord failed to initialize")
            }

            // Start the local handle first; it is not published to shared state until
            // the exact Session and Projection are revalidated under the lock.
            currentRecord.startRecording()
            if (currentRecord.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
                throw IllegalStateException("AudioRecord did not enter RECORDSTATE_RECORDING")
            }

            val worker = Thread({
                val readBuf = ByteArray(2048)
                var zeroChunks = 0
                var totalPcmChunks = 0
                var silentPcmChunks = 0
                var cumulativeSumSq = 0.0
                var cumulativeSampleCount = 0L
                var cumulativePeakLinear = 0.0
                var pcmChunksLogged = 0
                var announcedBlocked = false
                var signalAnnounced = false
                var readFailure: Int? = null

                while (isCaptureOwner(session, currentProjection, currentRecord)) {
                    val read = currentRecord.read(readBuf, 0, readBuf.size)
                    if (!isCaptureOwner(session, currentProjection, currentRecord)) break
                    if (read < 0) {
                        readFailure = read
                        break
                    }
                    if (read == 0) continue
                    // Monotonic timestamp taken immediately after AudioRecord returns this PCM block.
                    val captureTimestampNanos = SystemClock.elapsedRealtimeNanos()

                    var sumSq = 0.0
                    var peakLinear = 0.0
                    var nonZero = false
                    var offset = 0
                    while (offset + 1 < read) {
                        val lo = readBuf[offset].toInt() and 0xFF
                        val hi = readBuf[offset + 1].toInt()
                        val sample = ((hi shl 8) or lo).toShort()
                        if (abs(sample.toInt()) > 4) nonZero = true
                        val normalized = sample.toDouble() / 32768.0
                        sumSq += normalized * normalized
                        peakLinear = maxOf(peakLinear, abs(normalized))
                        offset += 2
                    }
                    cumulativeSumSq += sumSq
                    cumulativeSampleCount += maxOf(1, read / 2).toLong()
                    cumulativePeakLinear = maxOf(cumulativePeakLinear, peakLinear)
                    val rms = sqrt(cumulativeSumSq / maxOf(1L, cumulativeSampleCount))
                    val rmsDb = if (rms > 0.0001) 20.0 * log10(rms) else -60.0
                    val peakDb = if (cumulativePeakLinear > 0.0001) 20.0 * log10(cumulativePeakLinear) else -80.0
                    totalPcmChunks++
                    if (!nonZero) silentPcmChunks++

                    if (!nonZero) {
                        zeroChunks++
                        if (zeroChunks >= 120 && signalAnnounced) {
                            // A previously active signal stopped; clear the stale ACTIVE state.
                            signalAnnounced = false
                            emitSystemStatus("starting", "Waiting for non-silent PCM", session)
                        }
                        if (zeroChunks >= 120 && !announcedBlocked && isExternalMediaPlaying()) {
                            announcedBlocked = true
                            emitSystemStatus(
                                "blocked_by_app",
                                "Captured frames are silent while external app is playing",
                                session
                            )
                        }
                    } else {
                        zeroChunks = 0
                        if (announcedBlocked) announcedBlocked = false
                        if (!signalAnnounced) {
                            signalAnnounced = true
                            emitSystemStatus("active", "Non-silent PCM signal received", session)
                        }
                    }

                    if (!isCaptureOwner(session, currentProjection, currentRecord)) break
                    pcmChunksLogged++
                    if (pcmChunksLogged == 1 || pcmChunksLogged % 50 == 0) {
                        Log.i(TAG, "PCM_READ chunks=$pcmChunksLogged session=${session.sessionId} generation=${session.generation} bytes=$read rmsDb=${"%.1f".format(rmsDb)} allZero=${!nonZero}")
                    }
                    val event = JSObject().apply {
                        put("sessionId", session.sessionId)
                        put("generation", session.generation)
                        put("sampleRate", CAPTURE_SAMPLE_RATE)
                        put("channels", 2)
                        put("captureTimestampNanos", captureTimestampNanos)
                        put("pcmBase64", Base64.encodeToString(readBuf, 0, read, Base64.NO_WRAP))
                        put("rmsDb", rmsDb)
                        put("peakLinear", peakLinear)
                        put("peakDb", peakDb)
                        put("allZero", !nonZero)
                        put("silentChunks", silentPcmChunks)
                        put("totalChunks", totalPcmChunks)
                        put("chunkCount", totalPcmChunks)
                        put("silentChunkCount", silentPcmChunks)
                        put("silentChunkRatio", if (totalPcmChunks > 0) silentPcmChunks.toDouble() / totalPcmChunks else 0.0)
                    }
                    notifyListeners("systemAudioPcm", event)
                }

                if (readFailure != null && isCaptureOwner(session, currentProjection, currentRecord)) {
                    emitSystemStatus("error", "AudioRecord read failed: " + readFailure, session)
                    stopCaptureInternal(
                        session,
                        expectedProjection = currentProjection,
                        stopProjection = true
                    )
                }
            }, "TkEqSystemCapture-" + session.generation)

            val installed = synchronized(captureSessionLock) {
                if (activeCaptureSessionId != session.sessionId ||
                    activeCaptureGeneration != session.generation ||
                    mediaProjection !== currentProjection ||
                    audioRecord != null ||
                    captureThread != null
                ) false else {
                    audioRecord = currentRecord
                    captureThread = worker
                    isCapturingSystemAudio = true
                    true
                }
            }
            if (!installed) {
                try { currentRecord.stop() } catch (_: Exception) {}
                currentRecord.release()
                try { currentProjection.stop() } catch (_: Exception) {}
                call.resolve(JSObject().put("started", false).put("status", "stale_session"))
                return
            }

            emitSystemStatus("starting", "AudioRecord started; waiting for non-silent PCM", session)
            try {
                worker.start()
            } catch (e: Exception) {
                emitSystemStatus("error", e.message ?: "Capture worker failed to start", session)
                stopCaptureInternal(session, currentProjection, true)
                call.resolve(JSObject().put("started", false).put("status", "worker_start_failed"))
                return
            }
            call.resolve(
                JSObject().put("started", true).put("status", "starting")
                    .put("sessionId", session.sessionId)
                    .put("generation", session.generation)
            )
        } catch (e: Exception) {
            Log.e(TAG, "AudioPlaybackCapture failed: " + e.message, e)
            val localRecord = record
            try { localRecord?.stop() } catch (_: Exception) {}
            try { localRecord?.release() } catch (_: Exception) {}
            val currentProjection = projection
            if (currentProjection != null) {
                emitSystemStatus("error", e.message ?: "AudioRecord start failed", session)
                stopCaptureInternal(session, currentProjection, true)
            } else {
                emitSystemStatus("error", e.message ?: "Capture setup failed", session)
                stopCaptureInternal(session)
            }
            call.resolve(
                JSObject().put("started", false).put("status", "audio_record_start_failed")
                    .put("reason", e.message ?: "AudioRecord start failed")
                    .put("sessionId", session.sessionId)
            )
        }
    }

    private fun isCaptureProjectionOwner(
        session: CaptureSession,
        projection: MediaProjection
    ): Boolean = synchronized(captureSessionLock) {
        activeCaptureSessionId == session.sessionId &&
            activeCaptureGeneration == session.generation &&
            mediaProjection === projection
    }

    private fun isExternalMediaPlaying(): Boolean {
        return try {
            val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE)
                as? MediaSessionManager
            val component = ComponentName(
                context,
                "com.mixer360pro.audio.NotificationMediaService"
            )
            val controllers = manager?.getActiveSessions(component) ?: emptyList()
            controllers.any {
                it.packageName != context.packageName &&
                    it.playbackState?.state == PlaybackState.STATE_PLAYING
            }
        } catch (_: Exception) {
            false
        }
    }

    @PluginMethod
    fun stopSystemCapture(call: PluginCall) {
        val requestedId = call.getString("sessionId")
        val requestedGeneration = call.getDouble("generation")?.toLong()
        val session = synchronized(captureSessionLock) {
            val id = activeCaptureSessionId
            if (id == null) null else {
                val current = CaptureSession(id, activeCaptureGeneration)
                if (requestedId != null &&
                    (requestedId != current.sessionId ||
                        requestedGeneration == null ||
                        requestedGeneration != current.generation)
                ) null else current
            }
        }
        if (requestedId != null && session == null) {
            call.resolve(JSObject().put("stopped", false).put("status", "stale_session"))
            return
        }
        if (session != null) {
            emitSystemStatus("idle", "Stopped by user", session)
            clearPendingCapture(session, true)
            stopCaptureInternal(session)
        }
        call.resolve(JSObject().put("stopped", true))
    }

    @PluginMethod
    fun getSystemCaptureStatus(call: PluginCall) {
        call.resolve(
            JSObject()
                .put("status", captureStatus)
                .put("active", isCapturingSystemAudio && captureStatus == "active")
                .put("sessionId", activeCaptureSessionId)
                .put("generation", activeCaptureGeneration)
        )
    }

    @PluginMethod
    fun resumeSystemCaptureIfAuthorized(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.resolve(JSObject().put("resumed", false).put("requiresPrompt", false).put("status", "idle"))
            return
        }
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            call.resolve(JSObject().put("resumed", false).put("requiresPrompt", true).put("status", "idle"))
            return
        }
        val active = synchronized(captureSessionLock) {
            isCapturingSystemAudio && audioRecord != null && mediaProjection != null
        }
        if (active) {
            call.resolve(JSObject().put("resumed", true).put("requiresPrompt", false).put("status", "active"))
        } else {
            call.resolve(JSObject().put("resumed", false).put("requiresPrompt", true).put("status", "idle"))
        }
    }

    @PluginMethod
    fun getAudioRoutingStatus(call: PluginCall) {
        try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
            val inputList = JSArray()
            val outputList = JSArray()
            var btConnected = false
            var usbOrWiredConnected = false
            var routeLabel = "Android System Speaker / Default"

            if (am != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val inputs = am.getDevices(AudioManager.GET_DEVICES_INPUTS)
                for (dev in inputs) {
                    val kind = describeAudioDeviceType(dev.type)
                    if (isBluetoothDevice(dev.type)) btConnected = true
                    if (isWiredOrUsbDevice(dev.type)) usbOrWiredConnected = true
                    inputList.put(
                        JSObject()
                            .put("name", dev.productName?.toString() ?: kind)
                            .put("kind", kind)
                    )
                }

                val outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
                for (dev in outputs) {
                    val kind = describeAudioDeviceType(dev.type)
                    val devName = dev.productName?.toString() ?: kind
                    if (isBluetoothDevice(dev.type)) {
                        btConnected = true
                        routeLabel = "$devName ($kind)"
                    } else if (isWiredOrUsbDevice(dev.type)) {
                        usbOrWiredConnected = true
                        if (!btConnected) routeLabel = "$devName ($kind)"
                    }
                    outputList.put(
                        JSObject()
                            .put("name", devName)
                            .put("kind", kind)
                    )
                }
            }

            call.resolve(
                JSObject()
                    .put("bluetoothConnected", btConnected)
                    .put("wiredUsbConnected", usbOrWiredConnected)
                    .put("inputDevices", inputList)
                    .put("outputDevices", outputList)
                    .put("outputRoute", routeLabel)
                    .put("native", true)
            )
        } catch (e: Exception) {
            Log.e(TAG, "getAudioRoutingStatus error: ${e.message}")
            call.resolve(
                JSObject()
                    .put("bluetoothConnected", false)
                    .put("wiredUsbConnected", false)
                    .put("inputDevices", JSArray())
                    .put("outputDevices", JSArray())
                    .put("outputRoute", "Android System Audio")
                    .put("native", true)
            )
        }
    }

    private fun isBluetoothDevice(type: Int): Boolean {
        return type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
            type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                (type == AudioDeviceInfo.TYPE_BLE_HEADSET || type == AudioDeviceInfo.TYPE_BLE_SPEAKER))
    }

    private fun isWiredOrUsbDevice(type: Int): Boolean {
        return type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
            type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
            type == AudioDeviceInfo.TYPE_USB_DEVICE ||
            type == AudioDeviceInfo.TYPE_USB_ACCESSORY ||
            type == AudioDeviceInfo.TYPE_AUX_LINE ||
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && type == AudioDeviceInfo.TYPE_USB_HEADSET)
    }

    private fun describeAudioDeviceType(type: Int): String {
        return when (type) {
            AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> "Bluetooth A2DP"
            AudioDeviceInfo.TYPE_BLUETOOTH_SCO -> "Bluetooth SCO"
            AudioDeviceInfo.TYPE_WIRED_HEADSET -> "Wired Headset"
            AudioDeviceInfo.TYPE_WIRED_HEADPHONES -> "Wired Headphones"
            AudioDeviceInfo.TYPE_USB_DEVICE -> "USB Audio"
            AudioDeviceInfo.TYPE_USB_ACCESSORY -> "USB Accessory"
            AudioDeviceInfo.TYPE_AUX_LINE -> "AUX / Line"
            AudioDeviceInfo.TYPE_BUILTIN_MIC -> "Built-in Mic"
            AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> "Built-in Speaker"
            else -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && type == AudioDeviceInfo.TYPE_USB_HEADSET) {
                    "USB Headset"
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                    (type == AudioDeviceInfo.TYPE_BLE_HEADSET || type == AudioDeviceInfo.TYPE_BLE_SPEAKER)
                ) {
                    "Bluetooth LE Audio"
                } else {
                    "Android Audio Device"
                }
            }
        }
    }

    @PluginMethod
    fun openPermissionSettings(call: PluginCall) {
        try {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", context.packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().put("opened", true))
        } catch (e: Exception) {
            Log.e(TAG, "openPermissionSettings error: ${e.message}")
            call.resolve(JSObject().put("opened", false))
        }
    }

    private fun isNotificationListenerEnabled(): Boolean {
        val enabledListeners = Settings.Secure.getString(
            context.contentResolver,
            "enabled_notification_listeners"
        ) ?: return false
        val expected = ComponentName(context, NotificationMediaService::class.java)
        return enabledListeners.split(':').any { entry ->
            val enabled = ComponentName.unflattenFromString(entry.trim())
            enabled != null &&
                enabled.packageName == expected.packageName &&
                enabled.className == expected.className
        }
    }

    @PluginMethod
    fun requestNotificationListener(call: PluginCall) {
        try {
            val isEnabled = isNotificationListenerEnabled()
            if (!isEnabled) {
                val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            }
            call.resolve(JSObject().put("enabled", isEnabled))
        } catch (e: Exception) {
            Log.e(TAG, "requestNotificationListener error: ${e.message}")
            call.reject("Failed to request notification listener: ${e.message}")
        }
    }

    private fun buildMediaSessionStatus(call: PluginCall) {
        fun resolveStatus(
            source: String,
            status: String,
            listenerEnabled: Boolean,
            listenerConnected: Boolean,
            activeSessions: Int = 0,
            packageName: String = ""
        ) {
            call.resolve(JSObject().apply {
                put("title", "")
                put("artist", "")
                put("album", "")
                put("sourceApp", source)
                put("isPlaying", false)
                put("sessionStatus", status)
                put("listenerEnabled", listenerEnabled)
                put("listenerConnected", listenerConnected)
                put("activeSessions", activeSessions)
                put("packageName", packageName)
                put("diagnostic", source)
            })
        }

        val listenerEnabled = isNotificationListenerEnabled()
        val listenerConnected = NotificationMediaService.isListenerConnected()
        if (!listenerEnabled) {
            resolveStatus("เปิด Notification Access ให้ TK EQ-Master", "permission_required", false, false)
            return
        }

        // Do not gate the MediaSession query on the service's in-process callback flag.
        // Android may have the listener enabled while this process-local flag is still false
        // (for example after process recreation). A successful getActiveSessions call is
        // the authoritative proof that Android accepted this enabled listener component.
        try {
            val sessionManager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
            if (sessionManager == null) {
                resolveStatus("Android MediaSession service ไม่พร้อมใช้งาน", "unavailable", true, listenerConnected)
                return
            }

            val componentName = ComponentName(context, NotificationMediaService::class.java)
            val controllers = try {
                val cached = NotificationMediaService.getActiveControllers()
                if (cached.isNotEmpty()) cached else sessionManager.getActiveSessions(componentName)
            } catch (e: SecurityException) {
                Log.w(TAG, "MediaSession access denied although listener setting appears enabled", e)
                resolveStatus("Android ปฏิเสธการอ่าน MediaSession (SecurityException): ${e.message ?: "no details"}", "permission_error", true, NotificationMediaService.isListenerConnected())
                return
            }

            val external = controllers.filter { it.packageName != context.packageName }
            val playing = external.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING }
            val candidate = playing ?: external.firstOrNull()
            if (candidate == null) {
                resolveStatus(
                    if (controllers.isEmpty()) "Android ยอมรับการตรวจ MediaSession แล้ว แต่ไม่พบ Active Session จากแอปใด (Listener callback flag=${listenerConnected})" else "พบเฉพาะ Session ของ TK EQ-Master ไม่พบแอปเสียงภายนอก",
                    "no_active_session", true, listenerConnected, external.size
                )
                return
            }

            val packageName = candidate.packageName
            val appName = try {
                val appInfo = context.packageManager.getApplicationInfo(packageName, 0)
                context.packageManager.getApplicationLabel(appInfo).toString()
            } catch (_: Exception) { packageName }
            val metadata = candidate.metadata
            val isPlaying = candidate.playbackState?.state == PlaybackState.STATE_PLAYING
            val title = metadata?.getString(MediaMetadata.METADATA_KEY_TITLE).orEmpty()
            val artist = metadata?.getString(MediaMetadata.METADATA_KEY_ARTIST).orEmpty()
            val album = metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM).orEmpty()
            val status = when {
                isPlaying && title.isBlank() && artist.isBlank() -> "playing_metadata_missing"
                isPlaying -> "playing"
                else -> "session_not_playing"
            }
            val diagnostic = when (status) {
                "playing_metadata_missing" -> "พบแอป $appName กำลังเล่น แต่แอปต้นทางไม่ส่งชื่อเพลง/Metadata"
                "playing" -> "กำลังเล่นจาก $appName"
                else -> "พบ Session ของ $appName แต่สถานะไม่ใช่ PLAYING"
            }
            call.resolve(JSObject().apply {
                put("title", title)
                put("artist", artist)
                put("album", album)
                put("sourceApp", appName)
                put("isPlaying", isPlaying)
                put("sessionStatus", status)
                put("listenerEnabled", true)
                put("listenerConnected", true)
                put("activeSessions", external.size)
                put("packageName", packageName)
                put("diagnostic", diagnostic)
            })
        } catch (e: Exception) {
            Log.e(TAG, "getMediaSessionStatus error: ${e.message}", e)
            resolveStatus("อ่าน MediaSession ไม่สำเร็จ: ${e.javaClass.simpleName} — ${e.message ?: "no details"}", "unavailable", listenerEnabled, NotificationMediaService.isListenerConnected())
        }
    }

    @PluginMethod
    fun getMediaSessionStatus(call: PluginCall) {
        buildMediaSessionStatus(call)
    }

    @PluginMethod
    fun getNowPlayingMetadata(call: PluginCall) {
        // Backward-compatible alias for existing app versions.
        buildMediaSessionStatus(call)
    }

    override fun handleOnDestroy() {
        val active = synchronized(captureSessionLock) {
            val id = activeCaptureSessionId
            if (id == null) null else CaptureSession(id, activeCaptureGeneration)
        }
        if (active != null) {
            emitSystemStatus("idle", "Plugin destroyed", active)
            clearPendingCapture(active, true)
            stopCaptureInternal(active)
        }
        super.handleOnDestroy()
        try {
            equalizer?.release()
            bassBoost?.release()
            virtualizer?.release()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                dynamicsProcessing?.release()
            }
            equalizer = null
            bassBoost = null
            virtualizer = null
            dynamicsProcessing = null
            Log.d(TAG, "AudioDspPlugin audio effects released cleanly")
        } catch (e: Exception) {
            Log.e(TAG, "Error releasing audio effects: ${e.message}", e)
        }
    }
}
