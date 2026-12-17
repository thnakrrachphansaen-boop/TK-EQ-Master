package com.mixer360pro.audio

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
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
import android.provider.Settings
import android.util.Base64
import android.util.Log
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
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

    private var mediaProjection: MediaProjection? = null
    private var audioRecord: AudioRecord? = null
    @Volatile
    private var isCapturingSystemAudio = false
    @Volatile
    private var captureStopInProgress = false
    @Volatile
    private var captureStatus: String = "idle"
    private var captureThread: Thread? = null
    private var pendingCaptureCall: PluginCall? = null

    override fun load() {
        super.load()
        Log.d(TAG, "AudioDspPlugin loaded into Capacitor bridge")
        initAudioEffects()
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
                val band = DynamicsProcessing.MbcBand(
                    true,
                    item.getDouble("cutoffHz").toFloat(),
                    item.getDouble("attackMs").toFloat(),
                    item.getDouble("releaseMs").toFloat(),
                    if (enabled) ratio else 1f,
                    if (enabled) threshold else 0f,
                    if (enabled) item.optDouble("kneeDb", 6.0).toFloat() else 0f,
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
                    setEnabled(requestedEnabled)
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
                effect.enabled = false
                for (channel in 0 until channels) {
                    val disabledStage = DynamicsProcessing.Mbc(
                        effect.getMbcByChannelIndex(channel)
                    ).apply { setEnabled(false) }
                    effect.setMbcByChannelIndex(channel, disabledStage)
                }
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

    @PermissionCallback
    private fun audioPermissionCallback(call: PluginCall) {
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (pendingCaptureCall != null && call == pendingCaptureCall) {
            pendingCaptureCall = null
            if (granted) {
                launchMediaProjectionPrompt(call)
            } else {
                emitSystemStatus("permission_denied", "RECORD_AUDIO denied")
                call.resolve(JSObject().put("started", false).put("status", "permission_denied"))
            }
            return
        }
        call.resolve(JSObject().put("granted", granted))
    }

    @PluginMethod
    fun startSystemCapture(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            emitSystemStatus("restricted_browser", "AudioPlaybackCapture requires Android 10 (API 29+)")
            call.resolve(
                JSObject()
                    .put("started", false)
                    .put("status", "restricted_browser")
                    .put("reason", "Requires Android 10+")
            )
            return
        }

        val hasRecordAudio = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (!hasRecordAudio) {
            pendingCaptureCall = call
            requestPermissionForAlias("audio", call, "audioPermissionCallback")
            return
        }

        launchMediaProjectionPrompt(call)
    }

    private fun launchMediaProjectionPrompt(call: PluginCall) {
        try {
            val mpManager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
            if (mpManager == null) {
                emitSystemStatus("error", "MediaProjectionManager unavailable")
                call.resolve(JSObject().put("started", false).put("status", "error"))
                return
            }
            val intent = mpManager.createScreenCaptureIntent()
            startActivityForResult(call, intent, "mediaProjectionResult")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start MediaProjection prompt: ${e.message}")
            emitSystemStatus("error", e.message ?: "MediaProjection prompt failed")
            call.resolve(JSObject().put("started", false).put("status", "error"))
        }
    }

    @ActivityCallback
    private fun mediaProjectionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val resultCode = result.resultCode
        val data = result.data

        if (resultCode != Activity.RESULT_OK || data == null) {
            emitSystemStatus("permission_denied", "User cancelled screen/audio capture")
            call.resolve(JSObject().put("started", false).put("status", "permission_denied"))
            return
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            emitSystemStatus("restricted_browser", "Requires Android 10+")
            call.resolve(JSObject().put("started", false).put("status", "restricted_browser"))
            return
        }

        stopCaptureInternal()

        PlaybackCaptureService.onForegroundReady = {
            startPlaybackAudioRecord(call, resultCode, data)
        }

        val serviceIntent = Intent(context, PlaybackCaptureService::class.java)
        ContextCompat.startForegroundService(context, serviceIntent)
    }

    @SuppressLint("MissingPermission")
    private fun startPlaybackAudioRecord(call: PluginCall, resultCode: Int, data: Intent) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.resolve(JSObject().put("started", false).put("status", "restricted_browser"))
            return
        }

        // Do not allow a second AudioRecord/MediaProjection pair to overlap an old one.
        if (audioRecord != null || mediaProjection != null || captureThread != null) {
            stopCaptureInternal()
        }

        try {
            val mpManager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val projection = mpManager.getMediaProjection(resultCode, data)
            if (projection == null) {
                emitSystemStatus("error", "Could not acquire MediaProjection")
                call.resolve(JSObject().put("started", false).put("status", "error"))
                return
            }

            projection.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() {
                    stopCaptureInternal()
                    emitSystemStatus("idle", "MediaProjection stopped")
                }
            }, null)

            mediaProjection = projection

            val config = AudioPlaybackCaptureConfiguration.Builder(projection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build()

            val audioFormat = AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(CAPTURE_SAMPLE_RATE)
                .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
                .build()

            val minBuf = AudioRecord.getMinBufferSize(
                CAPTURE_SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_STEREO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            val bufferSizeBytes = maxOf(minBuf * 2, 4096)

            val record = AudioRecord.Builder()
                .setAudioFormat(audioFormat)
                .setBufferSizeInBytes(bufferSizeBytes)
                .setAudioPlaybackCaptureConfig(config)
                .build()

            if (record.state != AudioRecord.STATE_INITIALIZED) {
                record.release()
                stopCaptureInternal()
                emitSystemStatus("blocked_by_app", "AudioRecord failed to initialize")
                call.resolve(JSObject().put("started", false).put("status", "blocked_by_app"))
                return
            }

            audioRecord = record
            isCapturingSystemAudio = true
            record.startRecording()
            emitSystemStatus("active", "AudioPlaybackCapture running")

            call.resolve(JSObject().put("started", true).put("status", "active"))

            captureThread = thread(start = true, name = "TkEqSystemCapture") {
                val readBuf = ByteArray(2048)
                var zeroChunks = 0
                var announcedBlocked = false

                while (isCapturingSystemAudio) {
                    val read = record.read(readBuf, 0, readBuf.size)
                    if (read < 0) {
                        if (isCapturingSystemAudio) {
                            Log.w(TAG, "AudioRecord read stopped with error=$read")
                        }
                        break
                    }
                    if (read == 0) continue

                    var sumSq = 0.0
                    var nonZero = false
                    var i = 0
                    while (i + 1 < read) {
                        val lo = readBuf[i].toInt() and 0xFF
                        val hi = readBuf[i + 1].toInt()
                        val sample = ((hi shl 8) or lo).toShort()
                        if (abs(sample.toInt()) > 4) {
                            nonZero = true
                        }
                        val norm = sample.toDouble() / 32768.0
                        sumSq += norm * norm
                        i += 2
                    }

                    val rms = sqrt(sumSq / maxOf(1, read / 2))
                    val rmsDb = if (rms > 0.0001) 20.0 * log10(rms) else -60.0

                    if (!nonZero) {
                        zeroChunks++
                        if (zeroChunks >= 120 && !announcedBlocked && isExternalMediaPlaying()) {
                            announcedBlocked = true
                            emitSystemStatus("blocked_by_app", "Captured frames are silent while external app is playing")
                        }
                    } else {
                        zeroChunks = 0
                        if (announcedBlocked) {
                            announcedBlocked = false
                            emitSystemStatus("active", "Audio frames resumed")
                        }
                    }

                    val b64 = Base64.encodeToString(readBuf, 0, read, Base64.NO_WRAP)
                    val ev = JSObject().apply {
                        put("sampleRate", CAPTURE_SAMPLE_RATE)
                        put("channels", 2)
                        put("pcmBase64", b64)
                        put("rmsDb", rmsDb)
                        put("allZero", !nonZero)
                    }
                    notifyListeners("systemAudioPcm", ev)
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "AudioPlaybackCapture failed: ${e.message}", e)
            stopCaptureInternal()
            emitSystemStatus("error", e.message ?: "Capture exception")
            call.resolve(JSObject().put("started", false).put("status", "error"))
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

    private fun emitSystemStatus(status: String, reason: String) {
        captureStatus = status
        val ev = JSObject().apply {
            put("status", status)
            put("reason", reason)
        }
        notifyListeners("systemAudioStatus", ev)
    }

    @PluginMethod
    fun stopSystemCapture(call: PluginCall) {
        stopCaptureInternal()
        emitSystemStatus("idle", "Stopped by user")
        call.resolve(JSObject().put("stopped", true))
    }

    @PluginMethod
    fun getSystemCaptureStatus(call: PluginCall) {
        call.resolve(
            JSObject()
                .put("status", captureStatus)
                .put("active", isCapturingSystemAudio && captureStatus == "active")
        )
    }

    @PluginMethod
    fun resumeSystemCaptureIfAuthorized(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.resolve(
                JSObject()
                    .put("resumed", false)
                    .put("requiresPrompt", false)
                    .put("status", "idle")
            )
            return
        }

        val hasRecordAudio = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (!hasRecordAudio) {
            call.resolve(
                JSObject()
                    .put("resumed", false)
                    .put("requiresPrompt", true)
                    .put("status", "idle")
            )
            return
        }

        if (isCapturingSystemAudio && audioRecord != null && mediaProjection != null) {
            emitSystemStatus("active", "AudioPlaybackCapture already active")
            call.resolve(
                JSObject()
                    .put("resumed", true)
                    .put("requiresPrompt", false)
                    .put("status", "active")
            )
            return
        }

        // Only resume silently if Android already has an active MediaProjection token (never force unsolicited dialog)
        val existingProjection = mediaProjection
        if (existingProjection == null) {
            call.resolve(
                JSObject()
                    .put("resumed", false)
                    .put("requiresPrompt", true)
                    .put("status", "idle")
            )
            return
        }

        call.resolve(
            JSObject()
                .put("resumed", false)
                .put("requiresPrompt", true)
                .put("status", "idle")
        )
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

    @Synchronized
    private fun stopCaptureInternal() {
        // MediaProjection.stop() can invoke its onStop callback synchronously.
        // Guard re-entry so cleanup remains idempotent.
        if (captureStopInProgress) return
        captureStopInProgress = true
        try {
            isCapturingSystemAudio = false

            // Stop AudioRecord first to unblock a thread currently waiting in read().
            val recordToRelease = audioRecord
            audioRecord = null
            try {
                recordToRelease?.stop()
            } catch (_: Exception) {
                // AudioRecord may already be stopped or uninitialized.
            }

            val workerToJoin = captureThread
            captureThread = null
            try {
                if (workerToJoin != null && workerToJoin !== Thread.currentThread()) {
                    workerToJoin.join(1000)
                    if (workerToJoin.isAlive) {
                        Log.w(TAG, "Audio capture thread did not exit within 1000ms")
                    }
                }
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
            } catch (_: Exception) {
                // Continue releasing native resources even if join fails.
            }

            try {
                recordToRelease?.release()
            } catch (_: Exception) {
                // Continue cleanup of projection/service.
            }

            val projectionToStop = mediaProjection
            mediaProjection = null
            try {
                projectionToStop?.stop()
            } catch (_: Exception) {
                // Projection may already have been revoked by Android.
            }

            try {
                context.stopService(Intent(context, PlaybackCaptureService::class.java))
            } catch (_: Exception) {
                // Service may already be stopped.
            }
        } finally {
            captureStopInProgress = false
        }
    }

    @PluginMethod
    fun requestNotificationListener(call: PluginCall) {
        try {
            val enabledListeners = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            )
            val packageName = context.packageName
            val isEnabled = enabledListeners != null && enabledListeners.contains(packageName)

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

    @PluginMethod
    fun getNowPlayingMetadata(call: PluginCall) {
        val ret = JSObject()
        try {
            val sessionManager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
            val componentName = ComponentName(context, "com.mixer360pro.audio.NotificationMediaService")

            val controllers: List<MediaController> = try {
                sessionManager?.getActiveSessions(componentName) ?: emptyList()
            } catch (e: SecurityException) {
                emptyList()
            }

            if (controllers.isNotEmpty()) {
                val activeController = controllers.firstOrNull {
                    it.playbackState?.state == PlaybackState.STATE_PLAYING
                } ?: controllers.first()

                val metadata = activeController.metadata
                val title = metadata?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: "Live Studio Output"
                val artist = metadata?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: "Mixer-360 DSP Stream"
                val album = metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: "Hardware Mastering"
                val packageName = activeController.packageName
                val appName = try {
                    val appInfo = context.packageManager.getApplicationInfo(packageName, 0)
                    context.packageManager.getApplicationLabel(appInfo).toString()
                } catch (_: Exception) {
                    packageName
                }

                ret.put("title", title)
                ret.put("artist", artist)
                ret.put("album", album)
                ret.put("sourceApp", appName)
                ret.put("isPlaying", activeController.playbackState?.state == PlaybackState.STATE_PLAYING)
            } else {
                // Never fabricate a playing source when Android exposes no active MediaSession.
                ret.put("title", "")
                ret.put("artist", "")
                ret.put("album", "")
                ret.put("sourceApp", "No active media session")
                ret.put("isPlaying", false)
            }
            call.resolve(ret)
        } catch (e: Exception) {
            Log.e(TAG, "getNowPlayingMetadata error: ${e.message}")
            ret.put("title", "")
            ret.put("artist", "")
            ret.put("album", "")
            ret.put("sourceApp", "Media session access unavailable")
            ret.put("isPlaying", false)
            call.resolve(ret)
        }
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        stopCaptureInternal()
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
