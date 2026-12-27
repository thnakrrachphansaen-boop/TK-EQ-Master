import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import {
  AudioLevels,
  ParametricPoint,
  EQ_30_FREQUENCIES,
  AudioHealthDiagnostics,
  AudioHealthIssueCode,
  AudioContextHealthState,
  AudioSourceKind,
  SystemCaptureStatus,
  InputMeterLevels
} from '../types/dsp';
import type { MbcBandConfig, MbcProcessorMode } from '../types/mbc';
import { cloneMbcBands } from '../types/mbc';
import { Mbc10BandProcessor } from './mbc10BandProcessor';

export interface SystemAudioTelemetry {
  runningMs: number;
  receivedChunks: number;
  latencySamples: number;
  clockCalibrated: boolean;
  clockUncertaintyMs: number | null;
  androidToJsMs: { median: number | null; p95: number | null; max: number | null };
  estimatedToWebAudioMs: { median: number | null; p95: number | null; max: number | null };
  decodeEnqueueMs: { median: number | null; p95: number | null; max: number | null };
  queueLatencyMs: number;
  ringOverflowFrames: number;
  ringDroppedFrames: number;
  underrunFrames: number;
  underrunEvents: number;
  outputCallbackOverruns: number;
  outputCallbackMaxMs: number;
  sampleRate: number;
  androidInput: { rmsDb: number | null; peakDb: number | null; chunkCount: number | null; silentChunkCount: number | null; silentChunkRatio: number | null };
  webAudioInput: { rmsDb: number | null; peakDb: number | null; chunkCount: number | null; silentChunkCount: number | null; silentChunkRatio: number | null };
  ringBufferOutput: { rmsDb: number | null; peakDb: number | null; chunkCount: number | null; silentChunkCount: number | null; silentChunkRatio: number | null; measurementPoint: string };
  dspOutput: { rmsDb: number | null; peakDb: number | null; measurementPoint: string };
  mediaProjection: { status: string; requested: boolean; granted: boolean; error: string | null; lastReason: string | null; updatedAt: string | null };
  testStartedAt: string | null;
  testEndedAt: string | null;
  note: string;
}

export const ISO_FREQUENCIES_30 = [
  25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200,
  250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000,
  2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000
];

export const FREQ_LABELS_30 = EQ_30_FREQUENCIES;

export class AudioDspEngine {
  private static instance: AudioDspEngine | null = null;
  private ctx: AudioContext | null = null;

  // Nodes
  private sourceNode: AudioNode | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private isSynthesizing = false;
  private synthInterval: number | null = null;
  private synthOscillators: OscillatorNode[] = [];
  private lastAudioError: 'mic_permission_denied' | 'playback_error' | null = null;
  private lastClipTimestamp = 0;
  private latestPeakDb = -60;
  private stateChangeListeners = new Set<() => void>();

  // Master toggles
  private masterDspOn = true;
  private masterGainNode: GainNode | null = null;
  private monitorOutputGainNode: GainNode | null = null;
  private dspOutputAnalyser: AnalyserNode | null = null;
  private dspOutputTimeData = new Float32Array(2048);
  private lVolGainNode: GainNode | null = null;
  private rVolGainNode: GainNode | null = null;

  // Splitter & Merger
  private splitter: ChannelSplitterNode | null = null;
  private merger: ChannelMergerNode | null = null;

  // Dual 30-band filters
  private filtersL: BiquadFilterNode[] = [];
  private filtersR: BiquadFilterNode[] = [];

  // Parametric filters
  private paramFilters: BiquadFilterNode[] = [];

  // Dynamics & Limiter
  private mbcProcessor: Mbc10BandProcessor | null = null;
  private storedMbcBands: MbcBandConfig[] = cloneMbcBands();
  private mbcProcessorMode: MbcProcessorMode = 'APP_DSP';
  private makeupGainNode: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private mbcEnabled = false;
  private limiterEnabled = true;
  private autoMakeupEnabled = true;
  private headroomTrimDb = 0;

  // Bass, Tone & Crossover filters
  private subsonicFilter: BiquadFilterNode | null = null;
  private crossoverFilter: BiquadFilterNode | null = null;
  private bassBoostFilter: BiquadFilterNode | null = null;
  private subBassFilter: BiquadFilterNode | null = null;
  private toneLowFilter: BiquadFilterNode | null = null;
  private toneMidFilter: BiquadFilterNode | null = null;
  private toneHighFilter: BiquadFilterNode | null = null;
  private superDspLowShelf: BiquadFilterNode | null = null;
  private superDspPresenceFilter: BiquadFilterNode | null = null;
  private superDspAirShelf: BiquadFilterNode | null = null;
  private superDspOn = false;

  // True Unity-Gain Mid/Side Stereo Width Matrix
  private widthSplitter: ChannelSplitterNode | null = null;
  private widthMerger: ChannelMergerNode | null = null;
  private msMidLL: GainNode | null = null;
  private msMidRL: GainNode | null = null;
  private msMidLR: GainNode | null = null;
  private msMidRR: GainNode | null = null;
  private msSideLL: GainNode | null = null;
  private msSideRL: GainNode | null = null;
  private msSideLR: GainNode | null = null;
  private msSideRR: GainNode | null = null;

  // Real-Time Digital FX Bus (Dual-Convolver Reverb + Stereo Ping-Pong Delay + Equal-Loudness Wet/Dry)
  private fxDryGain: GainNode | null = null;
  private fxSendGain: GainNode | null = null;
  private fxWetGain: GainNode | null = null;
  private fxSummingBus: GainNode | null = null;
  private fxReverbPreHpf: BiquadFilterNode | null = null;
  private fxConvolverA: ConvolverNode | null = null;
  private fxConvolverB: ConvolverNode | null = null;
  private fxReverbGainA: GainNode | null = null;
  private fxReverbGainB: GainNode | null = null;
  private fxActiveConvolver: 'A' | 'B' = 'A';
  private fxReverbDampLpf: BiquadFilterNode | null = null;
  private fxReverbMixGain: GainNode | null = null;
  private fxDelayNodeL: DelayNode | null = null;
  private fxDelayNodeR: DelayNode | null = null;
  private fxDelayDampLpfL: BiquadFilterNode | null = null;
  private fxDelayDampLpfR: BiquadFilterNode | null = null;
  private fxEchoFeedbackL: GainNode | null = null;
  private fxEchoFeedbackR: GainNode | null = null;
  private fxEchoMerger: ChannelMergerNode | null = null;
  private fxEchoMixGain: GainNode | null = null;
  private lastBuiltReverbTime = -1;
  private lastBuiltVirtualizer = true;
  private fxIrRebuildTimer: number | null = null;
  private fxPendingIrTime = 1.2;
  private fxPendingIrVirtualizer = true;

  // Analysers (Full-range + Dedicated 25Hz-80Hz Sub-Bass L/R + Pre-DSP Input Peak/Clip)
  private analyserLeft: AnalyserNode | null = null;
  private analyserRight: AnalyserNode | null = null;
  private analyserMaster: AnalyserNode | null = null;
  private analyserRta: AnalyserNode | null = null;
  private analyserInputRta: AnalyserNode | null = null;
  private subHpfL: BiquadFilterNode | null = null;
  private subHpfR: BiquadFilterNode | null = null;
  private subLpfL: BiquadFilterNode | null = null;
  private subLpfR: BiquadFilterNode | null = null;
  private subAnalyserL: AnalyserNode | null = null;
  private subAnalyserR: AnalyserNode | null = null;
  private inputSplitter: ChannelSplitterNode | null = null;
  private inputAnalyserL: AnalyserNode | null = null;
  private inputAnalyserR: AnalyserNode | null = null;

  // FFT data arrays
  private fftData: Uint8Array<ArrayBuffer> | null = null;
  private rtaFftData: Uint8Array<ArrayBuffer> | null = null;
  private inputRtaFftData: Uint8Array<ArrayBuffer> | null = null;
  private timeDataL: Uint8Array<ArrayBuffer> | null = null;
  private timeDataR: Uint8Array<ArrayBuffer> | null = null;
  private subTimeDataL: Uint8Array<ArrayBuffer> | null = null;
  private subTimeDataR: Uint8Array<ArrayBuffer> | null = null;
  private inputTimeDataL: Uint8Array<ArrayBuffer> | null = null;
  private inputTimeDataR: Uint8Array<ArrayBuffer> | null = null;
  private lastInputClipAt = 0;

  // Ballistics for mechanical analog VU needle physics (position + angular velocity)
  private vuL = 0;
  private vuR = 0;
  private vuVelL = 0;
  private vuVelR = 0;
  private subVuL = 0;
  private subVuR = 0;
  private subVuVelL = 0;
  private subVuVelR = 0;
  private lastVuTimestampMs = 0;

  // Mic stream & dedicated preamp gain
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGainNode: GainNode | null = null;
  private micRequestGeneration = 0;
  private storedMicLevelDb = -18.0;
  private storedMicMuted = false;

  // Line-In / External Audio Interface stream
  private lineInStream: MediaStream | null = null;
  private lineInSource: MediaStreamAudioSourceNode | null = null;
  private lineInGainNode: GainNode | null = null;
  private lineInMonoSplitter: ChannelSplitterNode | null = null;
  private lineInMonoMerger: ChannelMergerNode | null = null;
  private inputTrimDb = 0;
  private inputMonoSum = false;
  private outputDeviceId = 'default';

  // System / Other-App Audio Capture (Android AudioPlaybackCapture or Browser getDisplayMedia)
  private systemCaptureStatus: SystemCaptureStatus = 'idle';
  // Default to analysis: AudioPlaybackCapture copies audio and cannot mute the source app. Enable monitor only when the source app is muted externally.
  private systemCaptureMode: 'analysis' | 'monitor' = 'analysis';
  private activeSystemCaptureSessionId: string | null = null;
  private activeSystemCaptureGeneration: number | null = null;
  private systemCaptureStream: MediaStream | null = null;
  private systemCaptureSource: MediaStreamAudioSourceNode | null = null;
  private systemCaptureScriptNode: ScriptProcessorNode | null = null;
  private systemCaptureGainNode: GainNode | null = null;
  private systemCaptureMonoSplitter: ChannelSplitterNode | null = null;
  private systemCaptureMonoMerger: ChannelMergerNode | null = null;
  private nativePcmListener: PluginListenerHandle | null = null;
  private nativeStatusListener: PluginListenerHandle | null = null;
  private readonly pcmRingCapacity = 16384;
  private pcmRingL = new Float32Array(16384);
  private pcmRingR = new Float32Array(16384);
  private pcmRingReadIdx = 0;
  private pcmRingWriteIdx = 0;
  private pcmRingAvailable = 0;
  private pcmSourceSampleRate = 48000;
  private pcmReadFrac = 0;
  private pcmLastOutL = 0;
  private pcmLastOutR = 0;
  private pcmPrimed = false;
  private pcmRecoveryFrames = 0;
  private pcmChunksReceived = 0;
  private pcmOutputCallbacks = 0;
  private pcmOutputUnderruns = 0;
  private pcmTelemetryStartedAt = 0;
  private pcmTelemetryChunks = 0;
  private pcmTelemetrySampleCounter = 0;
  private pcmTelemetryClockOffsetMs: number | null = null;
  private pcmTelemetryClockUncertaintyMs: number | null = null;
  private pcmTelemetryAndroidToJs: number[] = [];
  private pcmTelemetryEstimatedToWebAudio: number[] = [];
  private pcmTelemetryDecodeEnqueue: number[] = [];
  private pcmTelemetryRingOverflowFrames = 0;
  private pcmTelemetryRingDroppedFrames = 0;
  private pcmTelemetryUnderrunEvents = 0;
  private pcmTelemetryWasUnderrunning = false;
  private pcmTelemetryCallbackOverruns = 0;
  private pcmTelemetryCallbackMaxMs = 0;
  private androidRmsDb: number | null = null;
  private androidPeakDb: number | null = null;
  private androidSilentChunks: number | null = null;
  private androidTotalChunks: number | null = null;
  private testStartedAt: string | null = null;
  private testEndedAt: string | null = null;
  private webInputSumSquares = 0;
  private webInputSamples = 0;
  private webInputPeak = 0;
  private webInputSilentChunks = 0;
  private webInputTotalChunks = 0;
  private webOutputSumSquares = 0;
  private webOutputSamples = 0;
  private webOutputPeak = 0;
  private webOutputSilentChunks = 0;
  private webOutputTotalChunks = 0;
  private mediaProjectionTelemetry = { status: 'not_requested', requested: false, granted: false, error: null as string | null, lastReason: null as string | null, updatedAt: null as string | null };

  private constructor() {
    // Restore saved I/O preferences cleanly
    try {
      const saved = localStorage.getItem('tk_eq_io_prefs_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.trimDb === 'number' && Number.isFinite(parsed.trimDb)) {
          this.inputTrimDb = Math.max(-12, Math.min(12, parsed.trimDb));
        }
        if (typeof parsed.monoSum === 'boolean') {
          this.inputMonoSum = parsed.monoSum;
        }
        if (typeof parsed.outputDeviceId === 'string') {
          this.outputDeviceId = parsed.outputDeviceId;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  public static getInstance(): AudioDspEngine {
    if (!AudioDspEngine.instance) {
      AudioDspEngine.instance = new AudioDspEngine();
    }
    return AudioDspEngine.instance;
  }

  public async initContext(): Promise<AudioContext> {
    if (this.ctx && this.ctx.state === 'closed') {
      // Recover cleanly if OS closed the previous AudioContext
      this.ctx = null;
      this.sourceNode = null;
    }
    if (!this.ctx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtxClass({ latencyHint: 'playback' });
      this.ctx.onstatechange = () => {
        this.notifyStateChange();
      };
      this.buildAudioGraph();
      this.notifyStateChange();
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      try {
        await this.ctx.resume();
      } catch {
        // Browsers may block resume outside user gesture; state remains suspended
      }
      this.notifyStateChange();
    }
    return this.ctx;
  }

  public async ensureResumed(): Promise<void> {
    if (!this.ctx) return;
    if (this.ctx.state === 'closed') {
      await this.initContext();
      return;
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore if user gesture is still required
      }
    }
    this.reapplyDspState();
    this.notifyStateChange();
  }

  public reapplyDspState(): void {
    if (!this.ctx) return;
    this.setChannelVolume('L', this.storedLVol);
    this.setChannelVolume('R', this.storedRVol);
    if (this.masterDspOn && this.abCompareMode === 'A') {
      this.restoreActiveTuning();
    } else {
      this.applyCleanBypass();
    }
  }

  public subscribeStateChange(listener: () => void): () => void {
    this.stateChangeListeners.add(listener);
    return () => {
      this.stateChangeListeners.delete(listener);
    };
  }

  private notifyStateChange(): void {
    this.stateChangeListeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // Ignore subscriber error
      }
    });
  }

  private buildAudioGraph(): void {
    if (!this.ctx) return;

    // 1. Master Gain (true 0 dB / 1.0x unity gain)
    this.masterGainNode = this.ctx.createGain();
    this.masterGainNode.gain.value = 1.0;
    this.monitorOutputGainNode = this.ctx.createGain();
    this.monitorOutputGainNode.gain.value = 1.0;
    // Read-only parallel meter tap after the DSP master stage and before Analysis mute.
    // It is not connected to destination, so it cannot change audible routing or gain.
    this.dspOutputAnalyser = this.ctx.createAnalyser();
    this.dspOutputAnalyser.fftSize = 2048;
    this.dspOutputAnalyser.smoothingTimeConstant = 0;

    // 2. Channel Splitter & Merger for Dual 30-Band Graphic EQ
    this.splitter = this.ctx.createChannelSplitter(2);
    this.merger = this.ctx.createChannelMerger(2);

    // Channel Volume Gains
    this.lVolGainNode = this.ctx.createGain();
    this.rVolGainNode = this.ctx.createGain();
    this.lVolGainNode.gain.value = 1.0;
    this.rVolGainNode.gain.value = 1.0;

    // Build 30 filters for Left Channel
    this.filtersL = ISO_FREQUENCIES_30.map((freq) => {
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.414;
      filter.gain.value = 0;
      return filter;
    });

    // Build 30 filters for Right Channel
    this.filtersR = ISO_FREQUENCIES_30.map((freq) => {
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.414;
      filter.gain.value = 0;
      return filter;
    });

    // Chain Left Filters
    let prevL: AudioNode = this.lVolGainNode;
    for (const f of this.filtersL) {
      prevL.connect(f);
      prevL = f;
    }
    prevL.connect(this.merger, 0, 0);

    // Chain Right Filters
    let prevR: AudioNode = this.rVolGainNode;
    for (const f of this.filtersR) {
      prevR.connect(f);
      prevR = f;
    }
    prevR.connect(this.merger, 0, 1);

    // Splitter output 0 -> L Vol, output 1 -> R Vol
    this.splitter.connect(this.lVolGainNode, 0);
    this.splitter.connect(this.rVolGainNode, 1);

    // 3. Subsonic Highpass (e.g. 20-50Hz cutoff; bypassed as allpass when OFF or DSP OFF)
    this.subsonicFilter = this.ctx.createBiquadFilter();
    this.subsonicFilter.type =
      this.masterDspOn && this.abCompareMode === 'A' && this.storedSubsonicFreq > 0
        ? 'highpass'
        : 'allpass';
    this.subsonicFilter.frequency.value = Math.max(15, this.storedSubsonicFreq || 20);
    this.subsonicFilter.Q.value = 0.707;

    // 4. Bass Boost (lowshelf filter) & Dedicated Sub-Bass / Mixer Tone Filters
    this.bassBoostFilter = this.ctx.createBiquadFilter();
    this.bassBoostFilter.type = 'lowshelf';
    this.bassBoostFilter.frequency.value = this.storedBassBoostFreq;
    this.bassBoostFilter.gain.value = 0;

    this.subBassFilter = this.ctx.createBiquadFilter();
    this.subBassFilter.type = 'peaking';
    this.subBassFilter.frequency.value = 48;
    this.subBassFilter.Q.value = 0.9;
    this.subBassFilter.gain.value = 0;

    this.toneLowFilter = this.ctx.createBiquadFilter();
    this.toneLowFilter.type = 'lowshelf';
    this.toneLowFilter.frequency.value = 120;
    this.toneLowFilter.gain.value = 0;

    this.toneMidFilter = this.ctx.createBiquadFilter();
    this.toneMidFilter.type = 'peaking';
    this.toneMidFilter.frequency.value = 1000;
    this.toneMidFilter.Q.value = 0.7;
    this.toneMidFilter.gain.value = 0;

    this.toneHighFilter = this.ctx.createBiquadFilter();
    this.toneHighFilter.type = 'highshelf';
    this.toneHighFilter.frequency.value = 8000;
    this.toneHighFilter.gain.value = 0;

    // 4.5 SUPER DSP Harmonic & Clarity Contour Stage (0 dB transparent until engaged)
    this.superDspLowShelf = this.ctx.createBiquadFilter();
    this.superDspLowShelf.type = 'lowshelf';
    this.superDspLowShelf.frequency.value = 58;
    this.superDspLowShelf.gain.value = 0;

    this.superDspPresenceFilter = this.ctx.createBiquadFilter();
    this.superDspPresenceFilter.type = 'peaking';
    this.superDspPresenceFilter.frequency.value = 3200;
    this.superDspPresenceFilter.Q.value = 0.85;
    this.superDspPresenceFilter.gain.value = 0;

    this.superDspAirShelf = this.ctx.createBiquadFilter();
    this.superDspAirShelf.type = 'highshelf';
    this.superDspAirShelf.frequency.value = 11500;
    this.superDspAirShelf.gain.value = 0;

    // 5. Crossover Filter (allpass unity pass-through by default; lowpass only when XOVER is explicitly enabled)
    this.crossoverFilter = this.ctx.createBiquadFilter();
    this.crossoverFilter.type =
      this.masterDspOn && this.abCompareMode === 'A' && this.storedCrossoverMode === 'LOWPASS'
        ? 'lowpass'
        : 'allpass';
    this.crossoverFilter.frequency.value = this.storedCrossoverFreq;
    this.crossoverFilter.Q.value = 0.707;

    // 6. Parametric EQ Chain (up to 8 points)
    this.paramFilters = Array.from({ length: 8 }, (_, idx) => {
      const pf = this.ctx!.createBiquadFilter();
      pf.type = 'peaking';
      const defaultFreqs = [80, 250, 800, 2500, 8000, 14000, 16000, 18000];
      pf.frequency.value = defaultFreqs[idx] || 1000;
      pf.Q.value = 1.0;
      pf.gain.value = 0;
      return pf;
    });

    let prevParam: AudioNode = this.merger;
    for (const pf of this.paramFilters) {
      prevParam.connect(pf);
      prevParam = pf;
    }

    // 7. True 10-band LR4 MBC. Each band owns an independent compressor and GR meter.
    // The existing Makeup -> Stereo Width -> FX -> Limiter chain remains unchanged.
    this.mbcProcessor = new Mbc10BandProcessor(this.ctx, this.storedMbcBands);

    // 8. Automatic Makeup / Headroom Compensation Gain
    this.makeupGainNode = this.ctx.createGain();
    this.makeupGainNode.gain.value = 1.0;

    // 9. Transparent Soft-Knee Peak Protector Limiter (-0.3 dBFS ceiling, anti-pumping release)
    this.limiterNode = this.ctx.createDynamicsCompressor();
    this.limiterNode.threshold.value = -0.3;
    this.limiterNode.knee.value = 6.0;
    this.limiterNode.ratio.value =
      this.masterDspOn && this.abCompareMode === 'A' && this.limiterEnabled ? 6.0 : 1.0;
    this.limiterNode.attack.value = 0.005;
    this.limiterNode.release.value = 0.16;

    // 10. True Unity-Gain Mid/Side Stereo Width Matrix (width = 100% => exact 1.0x L/R passthrough)
    this.widthSplitter = this.ctx.createChannelSplitter(2);
    this.widthMerger = this.ctx.createChannelMerger(2);
    this.msMidLL = this.ctx.createGain();
    this.msMidRL = this.ctx.createGain();
    this.msMidLR = this.ctx.createGain();
    this.msMidRR = this.ctx.createGain();
    this.msSideLL = this.ctx.createGain();
    this.msSideRL = this.ctx.createGain();
    this.msSideLR = this.ctx.createGain();
    this.msSideRR = this.ctx.createGain();

    this.msMidLL.gain.value = 0.5;
    this.msMidRL.gain.value = 0.5;
    this.msMidLR.gain.value = 0.5;
    this.msMidRR.gain.value = 0.5;
    this.applyStereoWidthGains(
      this.masterDspOn && this.abCompareMode === 'A' ? this.storedStereoWidth : 100
    );

    // 10. Real-Time Digital FX Bus (Stereo Algorithmic Reverb + Ping-Pong Delay)
    this.fxDryGain = this.ctx.createGain();
    this.fxSendGain = this.ctx.createGain();
    this.fxWetGain = this.ctx.createGain();
    this.fxSummingBus = this.ctx.createGain();
    this.fxDryGain.gain.value = 1.0;
    this.fxSendGain.gain.value = 0.0;
    this.fxWetGain.gain.value = 0.0;
    this.fxSummingBus.gain.value = 1.0;

    this.fxReverbPreHpf = this.ctx.createBiquadFilter();
    this.fxReverbPreHpf.type = 'highpass';
    this.fxReverbPreHpf.frequency.value = 95;
    this.fxReverbPreHpf.Q.value = 0.707;

    this.fxConvolverA = this.ctx.createConvolver();
    this.fxConvolverB = this.ctx.createConvolver();
    this.fxReverbGainA = this.ctx.createGain();
    this.fxReverbGainB = this.ctx.createGain();
    this.fxReverbGainA.gain.value = 1.0;
    this.fxReverbGainB.gain.value = 0.0;
    this.fxActiveConvolver = 'A';

    this.fxReverbDampLpf = this.ctx.createBiquadFilter();
    this.fxReverbDampLpf.type = 'lowpass';
    this.fxReverbDampLpf.frequency.value = 6800;
    this.fxReverbDampLpf.Q.value = 0.707;

    this.fxReverbMixGain = this.ctx.createGain();
    this.fxReverbMixGain.gain.value = 0.75;

    this.fxDelayNodeL = this.ctx.createDelay(2.0);
    this.fxDelayNodeR = this.ctx.createDelay(2.0);
    this.fxDelayDampLpfL = this.ctx.createBiquadFilter();
    this.fxDelayDampLpfR = this.ctx.createBiquadFilter();
    this.fxDelayDampLpfL.type = 'lowpass';
    this.fxDelayDampLpfR.type = 'lowpass';
    this.fxDelayDampLpfL.frequency.value = 4200;
    this.fxDelayDampLpfR.frequency.value = 4200;
    this.fxEchoFeedbackL = this.ctx.createGain();
    this.fxEchoFeedbackR = this.ctx.createGain();
    this.fxEchoMerger = this.ctx.createChannelMerger(2);
    this.fxEchoMixGain = this.ctx.createGain();
    this.fxEchoMixGain.gain.value = 0.55;

    const fxDelaySplitter = this.ctx.createChannelSplitter(2);

    // 11. Analysers (Main L/R, Master, RTA 4096, Dual L/R 25-80Hz Sub, Pre-DSP Input L/R)
    this.analyserLeft = this.ctx.createAnalyser();
    this.analyserRight = this.ctx.createAnalyser();
    this.analyserMaster = this.ctx.createAnalyser();
    this.analyserRta = this.ctx.createAnalyser();
    this.analyserInputRta = this.ctx.createAnalyser();
    this.subAnalyserL = this.ctx.createAnalyser();
    this.subAnalyserR = this.ctx.createAnalyser();
    this.inputSplitter = this.ctx.createChannelSplitter(2);
    this.inputAnalyserL = this.ctx.createAnalyser();
    this.inputAnalyserR = this.ctx.createAnalyser();

    this.analyserLeft.fftSize = 256;
    this.analyserRight.fftSize = 256;
    this.analyserMaster.fftSize = 512;
    this.analyserMaster.smoothingTimeConstant = 0.85;
    this.subAnalyserL.fftSize = 256;
    this.subAnalyserR.fftSize = 256;
    this.inputAnalyserL.fftSize = 256;
    this.inputAnalyserR.fftSize = 256;

    this.analyserRta.fftSize = 4096;
    this.analyserInputRta.fftSize = 4096;
    this.analyserInputRta.minDecibels = -90;
    this.analyserInputRta.maxDecibels = -6;
    this.analyserInputRta.smoothingTimeConstant = 0.35;
    this.analyserRta.minDecibels = -90;
    this.analyserRta.maxDecibels = -6;
    this.analyserRta.smoothingTimeConstant = 0.68;

    // 25Hz-80Hz Bandpass filters for dedicated Dual L/R SUB VU metering
    this.subHpfL = this.ctx.createBiquadFilter();
    this.subHpfL.type = 'highpass';
    this.subHpfL.frequency.value = 25;
    this.subHpfL.Q.value = 0.707;

    this.subHpfR = this.ctx.createBiquadFilter();
    this.subHpfR.type = 'highpass';
    this.subHpfR.frequency.value = 25;
    this.subHpfR.Q.value = 0.707;

    this.subLpfL = this.ctx.createBiquadFilter();
    this.subLpfL.type = 'lowpass';
    this.subLpfL.frequency.value = 80;
    this.subLpfL.Q.value = 0.707;

    this.subLpfR = this.ctx.createBiquadFilter();
    this.subLpfR.type = 'lowpass';
    this.subLpfR.frequency.value = 80;
    this.subLpfR.Q.value = 0.707;

    this.fftData = new Uint8Array(this.analyserMaster.frequencyBinCount);
    this.rtaFftData = new Uint8Array(this.analyserRta.frequencyBinCount);
    this.inputRtaFftData = new Uint8Array(this.analyserInputRta.frequencyBinCount);
    this.timeDataL = new Uint8Array(this.analyserLeft.fftSize);
    this.timeDataR = new Uint8Array(this.analyserRight.fftSize);
    this.subTimeDataL = new Uint8Array(this.subAnalyserL.fftSize);
    this.subTimeDataR = new Uint8Array(this.subAnalyserR.fftSize);
    this.inputTimeDataL = new Uint8Array(this.inputAnalyserL.fftSize);
    this.inputTimeDataR = new Uint8Array(this.inputAnalyserR.fftSize);

    this.inputSplitter.connect(this.inputAnalyserL, 0);
    this.inputSplitter.connect(this.inputAnalyserR, 1);

    // Link Post-Graphic Chain:
    // prevParam -> Subsonic -> BassBoost -> SubBass -> ToneL/M/H -> Crossover -> Compressor -> MakeupGain -> M/S Width -> FX Bus -> Limiter -> MasterGain
    prevParam.connect(this.subsonicFilter);
    this.subsonicFilter.connect(this.bassBoostFilter);
    this.bassBoostFilter.connect(this.subBassFilter);
    this.subBassFilter.connect(this.toneLowFilter);
    this.toneLowFilter.connect(this.toneMidFilter);
    this.toneMidFilter.connect(this.toneHighFilter);
    this.toneHighFilter.connect(this.superDspLowShelf!);
    this.superDspLowShelf!.connect(this.superDspPresenceFilter!);
    this.superDspPresenceFilter!.connect(this.superDspAirShelf!);
    this.superDspAirShelf!.connect(this.crossoverFilter);
    if (!this.mbcProcessor) throw new Error('MBC processor was not initialized');
    this.crossoverFilter.connect(this.mbcProcessor.input);
    this.mbcProcessor.output.connect(this.makeupGainNode);

    // Connect MakeupGain -> M/S Stereo Width Matrix
    this.makeupGainNode.connect(this.widthSplitter);
    this.widthSplitter.connect(this.msMidLL, 0);
    this.widthSplitter.connect(this.msMidRL, 1);
    this.widthSplitter.connect(this.msSideLL, 0);
    this.widthSplitter.connect(this.msSideRL, 1);
    this.widthSplitter.connect(this.msMidLR, 0);
    this.widthSplitter.connect(this.msMidRR, 1);
    this.widthSplitter.connect(this.msSideLR, 0);
    this.widthSplitter.connect(this.msSideRR, 1);

    this.msMidLL.connect(this.widthMerger, 0, 0);
    this.msMidRL.connect(this.widthMerger, 0, 0);
    this.msSideLL.connect(this.widthMerger, 0, 0);
    this.msSideRL.connect(this.widthMerger, 0, 0);

    this.msMidLR.connect(this.widthMerger, 0, 1);
    this.msMidRR.connect(this.widthMerger, 0, 1);
    this.msSideLR.connect(this.widthMerger, 0, 1);
    this.msSideRR.connect(this.widthMerger, 0, 1);

    // Connect M/S Width Merger -> Parallel FX Bus -> Peak Limiter -> MasterGain
    this.widthMerger.connect(this.fxDryGain);
    this.fxDryGain.connect(this.fxSummingBus);

    this.widthMerger.connect(this.fxSendGain);
    // Reverb branch (dual-convolver crossfade for click-free live IR updates)
    this.fxSendGain.connect(this.fxReverbPreHpf);
    this.fxReverbPreHpf.connect(this.fxConvolverA);
    this.fxReverbPreHpf.connect(this.fxConvolverB);
    this.fxConvolverA.connect(this.fxReverbGainA);
    this.fxConvolverB.connect(this.fxReverbGainB);
    this.fxReverbGainA.connect(this.fxReverbDampLpf);
    this.fxReverbGainB.connect(this.fxReverbDampLpf);
    this.fxReverbDampLpf.connect(this.fxReverbMixGain);
    this.fxReverbMixGain.connect(this.fxWetGain);

    // Stereo Ping-Pong Delay branch (fed post-100Hz HPF to prevent low-end feedback rumble/static)
    this.fxReverbPreHpf.connect(fxDelaySplitter);
    fxDelaySplitter.connect(this.fxDelayNodeL, 0);
    fxDelaySplitter.connect(this.fxDelayNodeR, 1);
    this.fxDelayNodeL.connect(this.fxDelayDampLpfL);
    this.fxDelayNodeR.connect(this.fxDelayDampLpfR);
    this.fxDelayDampLpfL.connect(this.fxEchoFeedbackL);
    this.fxDelayDampLpfR.connect(this.fxEchoFeedbackR);
    // Cross-feed L<->R for lush stereo bounce
    this.fxEchoFeedbackL.connect(this.fxDelayNodeR);
    this.fxEchoFeedbackR.connect(this.fxDelayNodeL);
    this.fxDelayDampLpfL.connect(this.fxEchoMerger, 0, 0);
    this.fxDelayDampLpfR.connect(this.fxEchoMerger, 0, 1);
    this.fxEchoMerger.connect(this.fxEchoMixGain);
    this.fxEchoMixGain.connect(this.fxWetGain);

    this.fxWetGain.connect(this.fxSummingBus);
    this.fxSummingBus.connect(this.limiterNode);
    this.limiterNode.connect(this.masterGainNode);

    // Connect to Master Analysers and Destination
    this.masterGainNode.connect(this.analyserMaster);
    this.masterGainNode.connect(this.analyserRta);
    if (this.dspOutputAnalyser) this.masterGainNode.connect(this.dspOutputAnalyser);
    // Analysis mode keeps the DSP chain and post-DSP meters live while muting
    // only TK EQ's speaker output. It cannot mute the original source app.
    this.masterGainNode.connect(this.monitorOutputGainNode);
    this.monitorOutputGainNode.connect(this.ctx.destination);

    // Also connect pre-output channels to L/R analysers & 25-80Hz Sub analysers
    const postSplitter = this.ctx.createChannelSplitter(2);
    this.masterGainNode.connect(postSplitter);
    postSplitter.connect(this.analyserLeft, 0);
    postSplitter.connect(this.analyserRight, 1);

    if (this.subHpfL && this.subLpfL && this.subAnalyserL && this.subHpfR && this.subLpfR && this.subAnalyserR) {
      postSplitter.connect(this.subHpfL, 0);
      this.subHpfL.connect(this.subLpfL);
      this.subLpfL.connect(this.subAnalyserL);

      postSplitter.connect(this.subHpfR, 1);
      this.subHpfR.connect(this.subLpfR);
      this.subLpfR.connect(this.subAnalyserR);
    }

    if (this.outputDeviceId && this.outputDeviceId !== 'default') {
      void this.setOutputDevice(this.outputDeviceId);
    }

    // Build initial reverb impulse & hydrate any tuning values applied before AudioContext init
    this.rebuildReverbImpulse(this.storedFxReverbTime, this.storedFxVirtualizer, true);
    this.setChannelVolume('L', this.storedLVol);
    this.setChannelVolume('R', this.storedRVol);
    if (this.masterDspOn && this.abCompareMode === 'A') {
      this.restoreActiveTuning();
    }
  }

  // Master DSP Toggle
  public setMasterDsp(enabled: boolean): void {
    this.masterDspOn = enabled;
    if (!this.ctx) return;
    if (!enabled) {
      this.applyCleanBypass();
    } else if (this.abCompareMode === 'A') {
      this.restoreActiveTuning();
    }
  }

  // A/B Bypass Compare Mode & Stored DSP State
  private abCompareMode: 'A' | 'B' = 'A';
  private storedBandsL: number[] = new Array(30).fill(0);
  private storedBandsR: number[] = new Array(30).fill(0);
  private storedParamPoints: ParametricPoint[] = [];
  private storedLVol = 0;
  private storedRVol = 0;
  private storedBassBoostEnabled = false;
  private storedBassBoostGain = 0;
  private storedBassBoostFreq = 60;
  private storedSubBassGain = 0;
  private storedToneLowDb = 0;
  private storedToneMidDb = 0;
  private storedToneHighDb = 0;
  private storedSubsonicFreq = 20;
  private storedCrossoverFreq = 120;
  private storedCrossoverMode: 'LOWPASS' | 'BYPASS' = 'BYPASS';
  private storedStereoWidth = 100;
  private storedCompThreshold = -18;
  private storedCompRatio = 2.0;
  private storedCompKnee = 6.0;
  private storedCompAttackMs = 30;
  private storedFxEnabled = false;
  private storedFxVirtualizer = true;
  private storedFxPreset: 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR' | 'CUSTOM' = 'STUDIO';
  private storedFxReverbTime = 1.2;
  private storedFxEchoDelayMs = 120;
  private storedFxEchoFeedbackPct = 20;
  private storedFxMixPct = 25;

  private applyStereoWidthGains(widthPct: number): void {
    if (
      !this.ctx ||
      !this.msSideLL ||
      !this.msSideRL ||
      !this.msSideLR ||
      !this.msSideRR
    ) {
      return;
    }
    const w = Math.max(0, Math.min(200, widthPct)) / 100;
    const now = this.ctx.currentTime;
    // L_out = 0.5*(L+R) + 0.5*w*(L-R), R_out = 0.5*(L+R) - 0.5*w*(L-R)
    // At w = 1.0 (100%): L_out = L, R_out = R (exact 0 dB unity)
    this.msSideLL.gain.setTargetAtTime(0.5 * w, now, 0.015);
    this.msSideRL.gain.setTargetAtTime(-0.5 * w, now, 0.015);
    this.msSideLR.gain.setTargetAtTime(-0.5 * w, now, 0.015);
    this.msSideRR.gain.setTargetAtTime(0.5 * w, now, 0.015);
  }

  private storedChannelSends: Record<string, number> = {
    graphic: 100,
    eq5: 100,
    eq10: 100,
    eq15: 100,
    eq31: 100,
    eq35: 100,
    eq45: 100,
    eq60: 100,
    eq100: 100,
    param: 100,
    xover: 100
  };
  private storedChannelMutes: Record<string, boolean> = {};

  private isChannelActive(id: string): boolean {
    return this.storedChannelMutes[id] !== true;
  }

  // EQ 5/10/15/30/31/35/45/60/100 are alternative views of the same
  // graphic-EQ bank, not serial processors. Apply only the selected view's
  // channel send together with the master Graphic EQ send.
  private storedEqBandMode = 'EQ 30';

  public setEqBandMode(mode: string): void {
    this.storedEqBandMode = mode;
    if (this.ctx && this.masterDspOn && this.abCompareMode === 'A') {
      this.restoreActiveTuning();
    }
  }

  private getEffectiveGraphicScale(): number {
    if (!this.isChannelActive('graphic')) return 0;
    const graphicPct = this.storedChannelSends.graphic ?? 100;
    let scale = Math.max(0, Math.min(1, graphicPct / 100));
    const modeChannel: Record<string, string> = {
      'EQ 5': 'eq5', 'EQ 10': 'eq10', 'EQ 15': 'eq15',
      'EQ 31': 'eq31', 'EQ 35': 'eq35', 'EQ 45': 'eq45', 'EQ 60': 'eq60', 'EQ 100': 'eq100'
    };
    const selectedChannel = modeChannel[this.storedEqBandMode];
    if (selectedChannel) {
      if (!this.isChannelActive(selectedChannel)) return 0;
      const selectedPct = this.storedChannelSends[selectedChannel] ?? 100;
      scale *= Math.max(0, Math.min(1, selectedPct / 100));
    }
    return scale;
  }

  private getEffectiveParamScale(): number {
    if (!this.isChannelActive('param')) return 0;
    const pct = this.storedChannelSends.param ?? 100;
    return Math.max(0, Math.min(1, pct / 100));
  }

  private applySuperDspNodes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const engaged = this.masterDspOn && this.abCompareMode === 'A' && this.superDspOn;
    if (this.superDspLowShelf) {
      this.superDspLowShelf.gain.setTargetAtTime(engaged ? 2.2 : 0, now, 0.02);
    }
    if (this.superDspPresenceFilter) {
      this.superDspPresenceFilter.gain.setTargetAtTime(engaged ? 1.4 : 0, now, 0.02);
    }
    if (this.superDspAirShelf) {
      this.superDspAirShelf.gain.setTargetAtTime(engaged ? 2.0 : 0, now, 0.02);
    }
  }

  public setSuperDsp(enabled: boolean): void {
    this.superDspOn = enabled;
    this.applySuperDspNodes();
    if (this.ctx && this.masterDspOn && this.abCompareMode === 'A') {
      this.applyStereoWidthGains(this.getEffectiveStereoWidth());
    }
  }

  public setChannelSend(channelId: string, valuePct: number, active: boolean = true): void {
    this.storedChannelSends[channelId] = Math.max(0, Math.min(100, valuePct));
    this.storedChannelMutes[channelId] = !active;
    if (!this.ctx) return;
    if (this.masterDspOn && this.abCompareMode === 'A') {
      this.restoreActiveTuning();
    }
  }

  public setChannelMute(channelId: string, muted: boolean): void {
    this.storedChannelMutes[channelId] = muted;
    if (channelId === 'mic_level') {
      this.storedMicMuted = muted;
      this.setMicLevel(this.storedMicLevelDb, !muted);
      return;
    }
    if (!this.ctx) return;
    if (this.masterDspOn && this.abCompareMode === 'A') {
      this.restoreActiveTuning();
    }
  }

  public setMicLevel(gainDb: number, active: boolean = !this.storedMicMuted): void {
    const clamped = Math.max(-36, Math.min(12, gainDb));
    this.storedMicLevelDb = clamped;
    this.storedMicMuted = !active;
    if (this.ctx && this.micGainNode) {
      const linear = !active ? 0 : Math.pow(10, clamped / 20);
      this.micGainNode.gain.setTargetAtTime(linear, this.ctx.currentTime, 0.02);
    }
  }

  private getEffectiveStereoWidth(): number {
    if (!this.masterDspOn || this.abCompareMode !== 'A' || !this.isChannelActive('width')) return 100;
    const fxBonus = this.storedFxEnabled && this.storedFxVirtualizer ? 16 : 0;
    const superBonus = this.superDspOn ? 10 : 0;
    return Math.min(200, this.storedStereoWidth + fxBonus + superBonus);
  }

  private commitReverbImpulse(reverbTimeSec: number, virtualizerOn: boolean, immediate = false): void {
    if (!this.ctx || !this.fxConvolverA || !this.fxConvolverB || !this.fxReverbGainA || !this.fxReverbGainB) {
      return;
    }
    // Cap synthesis length to 4.5s for fast mobile CPU performance while preserving lush long tails
    const clampedSec = Math.max(0.2, Math.min(4.5, reverbTimeSec));
    if (!immediate && Math.abs(clampedSec - this.lastBuiltReverbTime) < 0.08 && virtualizerOn === this.lastBuiltVirtualizer) {
      return;
    }
    this.lastBuiltReverbTime = clampedSec;
    this.lastBuiltVirtualizer = virtualizerOn;

    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(Math.floor(sampleRate * 0.2), Math.floor(sampleRate * clampedSec));
    const impulse = this.ctx.createBuffer(2, length, sampleRate);
    const decayConstant = (clampedSec < 1.5 ? 6.4 : 5.2) / length;
    const decayStep = Math.exp(-decayConstant);
    const fadeInSamples = Math.max(1, Math.floor(sampleRate * 0.014));

    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      const stereoSpread = virtualizerOn ? (ch === 0 ? 0.42 : 0.40) : 0.41;
      let prev = 0;
      let env = 1.0;
      for (let i = 0; i < length; i++) {
        const fadeIn = i < fadeInSamples ? i / fadeInSamples : 1.0;
        const white = Math.random() * 2 - 1;
        // One-pole natural air damping prevents metallic harshness and static
        prev = prev * 0.42 + white * 0.58;
        channelData[i] = prev * env * fadeIn * stereoSpread;
        env *= decayStep;
      }
    }

    const now = this.ctx.currentTime;
    const rampSec = immediate ? 0.005 : 0.025;
    if (this.fxActiveConvolver === 'A') {
      this.fxConvolverB.buffer = impulse;
      this.fxReverbGainA.gain.setTargetAtTime(0, now, rampSec);
      this.fxReverbGainB.gain.setTargetAtTime(1, now, rampSec);
      this.fxActiveConvolver = 'B';
    } else {
      this.fxConvolverA.buffer = impulse;
      this.fxReverbGainB.gain.setTargetAtTime(0, now, rampSec);
      this.fxReverbGainA.gain.setTargetAtTime(1, now, rampSec);
      this.fxActiveConvolver = 'A';
    }
  }

  private rebuildReverbImpulse(reverbTimeSec: number, virtualizerOn: boolean, immediate = false): void {
    this.fxPendingIrTime = reverbTimeSec;
    this.fxPendingIrVirtualizer = virtualizerOn;
    if (immediate) {
      if (this.fxIrRebuildTimer !== null) {
        clearTimeout(this.fxIrRebuildTimer);
        this.fxIrRebuildTimer = null;
      }
      this.commitReverbImpulse(reverbTimeSec, virtualizerOn, true);
      return;
    }
    if (Math.abs(Math.min(4.5, Math.max(0.2, reverbTimeSec)) - this.lastBuiltReverbTime) < 0.08 &&
        virtualizerOn === this.lastBuiltVirtualizer) {
      return;
    }
    if (this.fxIrRebuildTimer !== null) {
      clearTimeout(this.fxIrRebuildTimer);
    }
    this.fxIrRebuildTimer = window.setTimeout(() => {
      this.fxIrRebuildTimer = null;
      this.commitReverbImpulse(this.fxPendingIrTime, this.fxPendingIrVirtualizer, false);
    }, 105);
  }

  private applyFxBusState(): void {
    if (!this.ctx || !this.fxDryGain || !this.fxWetGain || !this.fxSendGain) return;
    const now = this.ctx.currentTime;
    const active = this.masterDspOn && this.abCompareMode === 'A' && this.storedFxEnabled && this.storedFxMixPct > 0;

    if (!active) {
      this.fxDryGain.gain.setTargetAtTime(1.0, now, 0.02);
      this.fxWetGain.gain.setTargetAtTime(0.0, now, 0.02);
      this.fxSendGain.gain.setTargetAtTime(0.0, now, 0.02);
      if (this.fxEchoFeedbackL) this.fxEchoFeedbackL.gain.setTargetAtTime(0, now, 0.018);
      if (this.fxEchoFeedbackR) this.fxEchoFeedbackR.gain.setTargetAtTime(0, now, 0.018);
      return;
    }

    const mix = Math.max(0, Math.min(100, this.storedFxMixPct)) / 100;
    // Keep dry loudness strong so toggling FX never causes a perceived volume drop
    const dryGain = 1.0 - 0.14 * mix;
    const wetGain = mix * 0.62;

    this.fxSendGain.gain.setTargetAtTime(1.0, now, 0.02);
    this.fxDryGain.gain.setTargetAtTime(dryGain, now, 0.02);
    this.fxWetGain.gain.setTargetAtTime(wetGain, now, 0.02);

    // Preset character balancing between reverb air & echo rhythm
    let revBalance = 0.72;
    let echoBalance = 0.50;
    let dampHz = 6800;
    if (this.storedFxPreset === 'CLUB_DELAY') {
      revBalance = 0.55;
      echoBalance = 0.80;
      dampHz = 5600;
    } else if (this.storedFxPreset === 'STADIUM_REVERB') {
      revBalance = 0.92;
      echoBalance = 0.42;
      dampHz = 5000;
    } else if (this.storedFxPreset === 'VOCAL_AIR') {
      revBalance = 0.78;
      echoBalance = 0.42;
      dampHz = 9200;
    }

    if (this.fxReverbMixGain) {
      this.fxReverbMixGain.gain.setTargetAtTime(revBalance, now, 0.02);
    }
    if (this.fxEchoMixGain) {
      this.fxEchoMixGain.gain.setTargetAtTime(echoBalance, now, 0.02);
    }
    if (this.fxReverbDampLpf) {
      this.fxReverbDampLpf.frequency.setTargetAtTime(dampHz, now, 0.025);
    }

    const delaySec = Math.max(0.03, Math.min(1.5, this.storedFxEchoDelayMs / 1000));
    const rightRatio = this.storedFxVirtualizer ? 1.09 : 1.02;
    if (this.fxDelayNodeL) {
      this.fxDelayNodeL.delayTime.setTargetAtTime(delaySec, now, 0.025);
    }
    if (this.fxDelayNodeR) {
      this.fxDelayNodeR.delayTime.setTargetAtTime(Math.min(1.8, delaySec * rightRatio), now, 0.025);
    }

    // Safely cap cross-coupled delay feedback below runaway self-oscillation threshold
    const fb = Math.max(0, Math.min(0.66, (this.storedFxEchoFeedbackPct / 100) * 0.85));
    if (this.fxEchoFeedbackL) {
      this.fxEchoFeedbackL.gain.setTargetAtTime(fb, now, 0.02);
    }
    if (this.fxEchoFeedbackR) {
      this.fxEchoFeedbackR.gain.setTargetAtTime(fb, now, 0.02);
    }

    this.rebuildReverbImpulse(this.storedFxReverbTime, this.storedFxVirtualizer);
  }

  private applyCleanBypass(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    this.filtersL.forEach((f) => f.gain.setTargetAtTime(0, now, 0.015));
    this.filtersR.forEach((f) => f.gain.setTargetAtTime(0, now, 0.015));
    this.paramFilters.forEach((pf) => {
      pf.type = 'peaking';
      pf.gain.setTargetAtTime(0, now, 0.015);
    });
    if (this.subsonicFilter) this.subsonicFilter.type = 'allpass';
    if (this.crossoverFilter) this.crossoverFilter.type = 'allpass';
    if (this.bassBoostFilter) this.bassBoostFilter.gain.setTargetAtTime(0, now, 0.015);
    if (this.subBassFilter) this.subBassFilter.gain.setTargetAtTime(0, now, 0.015);
    if (this.toneLowFilter) this.toneLowFilter.gain.setTargetAtTime(0, now, 0.015);
    if (this.toneMidFilter) this.toneMidFilter.gain.setTargetAtTime(0, now, 0.015);
    if (this.toneHighFilter) this.toneHighFilter.gain.setTargetAtTime(0, now, 0.015);
    if (this.superDspLowShelf) this.superDspLowShelf.gain.setTargetAtTime(0, now, 0.015);
    if (this.superDspPresenceFilter) this.superDspPresenceFilter.gain.setTargetAtTime(0, now, 0.015);
    if (this.superDspAirShelf) this.superDspAirShelf.gain.setTargetAtTime(0, now, 0.015);
    this.mbcProcessor?.setEnabled(false);
    if (this.limiterNode) this.limiterNode.ratio.setTargetAtTime(1.0, now, 0.015);
    if (this.makeupGainNode) this.makeupGainNode.gain.setTargetAtTime(1.0, now, 0.015);
    this.applyStereoWidthGains(100);
    this.applyFxBusState();
  }

  private updateAutoMakeupGain(): void {
    if (!this.ctx || !this.makeupGainNode) return;
    const now = this.ctx.currentTime;

    if (!this.masterDspOn || this.abCompareMode !== 'A') {
      this.makeupGainNode.gain.setTargetAtTime(1.0, now, 0.015);
      return;
    }

    // Balanced unity-loudness headroom management: keeps volume steady across presets without bass pumping
    let netMakeupDb = this.autoMakeupEnabled ? 0 : this.headroomTrimDb;

    if (this.autoMakeupEnabled) {
      let midSum = 0;
      const midCount = 19;
      for (let i = 6; i <= 24; i++) {
        midSum += ((this.storedBandsL[i] || 0) + (this.storedBandsR[i] || 0)) * 0.5;
      }
      const avgMidEqDb = midSum / midCount;
      const avgToneDb = (this.storedToneLowDb * 0.25 + this.storedToneMidDb * 0.5 + this.storedToneHighDb * 0.25);
      const perceivedShiftDb = avgMidEqDb * 0.65 + avgToneDb * 0.5;

      if (perceivedShiftDb < -0.2) {
        netMakeupDb += Math.min(3.0, -perceivedShiftDb * 0.55);
      } else if (perceivedShiftDb > 2.5) {
        netMakeupDb -= Math.min(2.0, (perceivedShiftDb - 2.5) * 0.35);
      }

      // Gently pull excessive sub-bass stack before the limiter so bass hits never pump or duck vocals/mids
      const activeBassBoost = this.storedBassBoostEnabled ? this.storedBassBoostGain : 0;
      const lowBandPeak = Math.max(
        ((this.storedBandsL[1] || 0) + (this.storedBandsR[1] || 0)) * 0.5,
        ((this.storedBandsL[2] || 0) + (this.storedBandsR[2] || 0)) * 0.5,
        ((this.storedBandsL[3] || 0) + (this.storedBandsR[3] || 0)) * 0.5
      );
      const stackedLowDb = Math.max(0, lowBandPeak) + Math.max(0, this.storedSubBassGain) + Math.max(0, activeBassBoost);
      if (stackedLowDb > 9.0) {
        netMakeupDb -= Math.min(2.5, (stackedLowDb - 9.0) * 0.22);
      }

    }

    const clampedDb = Math.max(-4.5, Math.min(4.0, netMakeupDb));
    this.makeupGainNode.gain.setTargetAtTime(Math.pow(10, clampedDb / 20), now, 0.02);
  }

  public setAbCompareMode(mode: 'A' | 'B'): void {
    this.abCompareMode = mode;
    if (!this.ctx) return;

    if (mode === 'B') {
      this.applyCleanBypass();
    } else if (this.masterDspOn) {
      this.restoreActiveTuning();
    }
  }

  public getAbCompareMode(): 'A' | 'B' {
    return this.abCompareMode;
  }

  private restoreActiveTuning(): void {
    if (!this.ctx || !this.masterDspOn) return;
    const now = this.ctx.currentTime;
    const eqScale = this.getEffectiveGraphicScale();

    this.storedBandsL.forEach((g, idx) => {
      if (this.filtersL[idx]) {
        this.filtersL[idx].gain.setTargetAtTime(g * eqScale, now, 0.015);
      }
    });
    this.storedBandsR.forEach((g, idx) => {
      if (this.filtersR[idx]) {
        this.filtersR[idx].gain.setTargetAtTime(g * eqScale, now, 0.015);
      }
    });
    this.storedParamPoints.forEach((pt, idx) => {
      this.applyParamNode(idx, pt);
    });
    if (this.subsonicFilter) {
      const subsonicActive = this.storedSubsonicFreq > 0 && this.isChannelActive('subsonic');
      this.subsonicFilter.type = subsonicActive ? 'highpass' : 'allpass';
      this.subsonicFilter.frequency.setTargetAtTime(Math.max(15, this.storedSubsonicFreq || 20), now, 0.015);
    }
    if (this.crossoverFilter) {
      const xoverActive = this.storedCrossoverMode === 'LOWPASS' && this.isChannelActive('xover');
      this.crossoverFilter.type = xoverActive ? 'lowpass' : 'allpass';
      this.crossoverFilter.frequency.setTargetAtTime(this.storedCrossoverFreq, now, 0.015);
      const xoverPct = (this.storedChannelSends.xover ?? 100) / 100;
      this.crossoverFilter.Q.setTargetAtTime(0.45 + 0.55 * xoverPct, now, 0.015);
    }
    if (this.bassBoostFilter) {
      this.bassBoostFilter.frequency.setTargetAtTime(this.storedBassBoostFreq, now, 0.015);
      this.bassBoostFilter.gain.setTargetAtTime(
        this.storedBassBoostEnabled && this.isChannelActive('bass') ? this.storedBassBoostGain : 0,
        now,
        0.015
      );
    }
    if (this.subBassFilter) {
      this.subBassFilter.gain.setTargetAtTime(
        this.isChannelActive('subbass') ? this.storedSubBassGain : 0,
        now,
        0.015
      );
    }
    if (this.toneLowFilter) {
      this.toneLowFilter.gain.setTargetAtTime(
        this.isChannelActive('low') ? this.storedToneLowDb : 0,
        now,
        0.015
      );
    }
    if (this.toneMidFilter) {
      this.toneMidFilter.gain.setTargetAtTime(
        this.isChannelActive('mid') ? this.storedToneMidDb : 0,
        now,
        0.015
      );
    }
    if (this.toneHighFilter) {
      this.toneHighFilter.gain.setTargetAtTime(
        this.isChannelActive('high') ? this.storedToneHighDb : 0,
        now,
        0.015
      );
    }
    this.applySuperDspNodes();
    this.mbcProcessor?.setBands(this.storedMbcBands);
    this.mbcProcessor?.setEnabled(
      this.mbcEnabled && this.mbcProcessorMode === 'APP_DSP' && this.masterDspOn && this.abCompareMode === 'A'
    );
    if (this.limiterNode) {
      this.limiterNode.ratio.setTargetAtTime(this.limiterEnabled ? 6.0 : 1.0, now, 0.015);
    }
    this.applyStereoWidthGains(this.getEffectiveStereoWidth());
    this.applyFxBusState();
    this.updateAutoMakeupGain();
  }

  public syncStoredTuning(
    bandsL: number[],
    bandsR: number[],
    bassGain: number,
    bassEnabled: boolean = this.storedBassBoostEnabled
  ): void {
    this.storedBandsL = [...bandsL];
    this.storedBandsR = [...bandsR];
    this.storedBassBoostGain = bassGain;
    this.storedBassBoostEnabled = bassEnabled;
    this.updateAutoMakeupGain();
  }

  public hydrateFullState(state: {
    masterDspOn: boolean;
    abCompareMode: 'A' | 'B';
    bandsL: number[];
    bandsR: number[];
    lVol: number;
    rVol: number;
    paramPoints: ParametricPoint[];
    mbcEnabled: boolean;
    mbcBands?: MbcBandConfig[];
    mbcProcessorMode?: MbcProcessorMode;
    limiterEnabled: boolean;
    autoMakeupEnabled: boolean;
    headroomTrimDb: number;
    crossoverFreq: number;
    crossoverMode: 'LOWPASS' | 'BYPASS';
    subsonicFreq: number;
    bassBoostEnabled: boolean;
    bassBoostGain: number;
    bassBoostFreq: number;
    subBassGain: number;
    lowTrimDb: number;
    midTrimDb: number;
    highTrimDb: number;
    stereoWidth: number;
    compThreshold: number;
    compRatio: number;
    compKnee: number;
    compAttackMs: number;
    fxEnabled: boolean;
    fxVirtualizer: boolean;
    fxPreset: 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR' | 'CUSTOM';
    fxReverbTime: number;
    fxEchoDelayMs: number;
    fxEchoFeedbackPct: number;
    fxMixPct: number;
    superDspOn?: boolean;
    micLevelDb?: number;
    channelSends?: Record<string, number>;
    channelMutes?: Record<string, boolean>;
  }): void {
    this.masterDspOn = state.masterDspOn;
    this.abCompareMode = state.abCompareMode;
    this.storedBandsL = [...state.bandsL];
    this.storedBandsR = [...state.bandsR];
    this.storedLVol = state.lVol;
    this.storedRVol = state.rVol;
    this.storedParamPoints = state.paramPoints.map((p) => ({ ...p }));
    this.mbcEnabled = state.mbcEnabled;
    if (state.mbcBands) this.storedMbcBands = cloneMbcBands(state.mbcBands);
    if (state.mbcProcessorMode) this.mbcProcessorMode = state.mbcProcessorMode;
    this.limiterEnabled = state.limiterEnabled;
    this.autoMakeupEnabled = state.autoMakeupEnabled;
    this.headroomTrimDb = state.headroomTrimDb;
    this.storedCrossoverFreq = state.crossoverFreq;
    this.storedCrossoverMode = state.crossoverMode;
    this.storedSubsonicFreq = state.subsonicFreq;
    this.storedBassBoostEnabled = state.bassBoostEnabled;
    this.storedBassBoostGain = state.bassBoostGain;
    this.storedBassBoostFreq = state.bassBoostFreq;
    this.storedSubBassGain = state.subBassGain;
    this.storedToneLowDb = state.lowTrimDb;
    this.storedToneMidDb = state.midTrimDb;
    this.storedToneHighDb = state.highTrimDb;
    this.storedStereoWidth = state.stereoWidth;
    this.storedCompThreshold = state.compThreshold;
    this.storedCompRatio = state.compRatio;
    this.storedCompKnee = state.compKnee;
    this.storedCompAttackMs = state.compAttackMs;
    this.storedFxEnabled = state.fxEnabled;
    this.storedFxVirtualizer = state.fxVirtualizer;
    this.storedFxPreset = state.fxPreset;
    this.storedFxReverbTime = state.fxReverbTime;
    this.storedFxEchoDelayMs = state.fxEchoDelayMs;
    this.storedFxEchoFeedbackPct = state.fxEchoFeedbackPct;
    this.storedFxMixPct = state.fxMixPct;
    if (typeof state.superDspOn === 'boolean') {
      this.superDspOn = state.superDspOn;
    }
    if (typeof state.micLevelDb === 'number') {
      this.storedMicLevelDb = state.micLevelDb;
    }
    if (state.channelSends) {
      this.storedChannelSends = { ...this.storedChannelSends, ...state.channelSends };
    }
    if (state.channelMutes) {
      this.storedChannelMutes = { ...this.storedChannelMutes, ...state.channelMutes };
      this.storedMicMuted = state.channelMutes.mic_level === true;
    }

    if (this.ctx) {
      this.reapplyDspState();
    }
  }

  public setAutoMakeupEnabled(enabled: boolean): void {
    this.autoMakeupEnabled = enabled;
    this.updateAutoMakeupGain();
  }

  public setHeadroomTrim(db: number): void {
    this.headroomTrimDb = Math.max(-6, Math.min(0, db));
    this.updateAutoMakeupGain();
  }

  // Set 30-Band Graphic EQ Gains
  public setBandGain(channel: 'L' | 'R' | 'BOTH', bandIndex: number, gainDb: number): void {
    if (bandIndex < 0 || bandIndex >= ISO_FREQUENCIES_30.length) return;
    if (channel === 'L' || channel === 'BOTH') {
      this.storedBandsL[bandIndex] = gainDb;
    }
    if (channel === 'R' || channel === 'BOTH') {
      this.storedBandsR[bandIndex] = gainDb;
    }

    if (!this.ctx) return;

    if (this.masterDspOn && this.abCompareMode === 'A') {
      const eqScale = this.getEffectiveGraphicScale();
      if (channel === 'L' || channel === 'BOTH') {
        if (this.filtersL[bandIndex]) {
          this.filtersL[bandIndex].gain.setTargetAtTime(gainDb * eqScale, this.ctx.currentTime, 0.02);
        }
      }
      if (channel === 'R' || channel === 'BOTH') {
        if (this.filtersR[bandIndex]) {
          this.filtersR[bandIndex].gain.setTargetAtTime(gainDb * eqScale, this.ctx.currentTime, 0.02);
        }
      }
    }
  }

  // Set All 30 Graphic EQ Bands in a single timestamp pass
  public setAllBands(channel: 'L' | 'R' | 'BOTH', gains: number[]): void {
    const len = Math.min(gains.length, ISO_FREQUENCIES_30.length);
    if (channel === 'L' || channel === 'BOTH') {
      for (let i = 0; i < len; i++) {
        this.storedBandsL[i] = gains[i];
      }
    }
    if (channel === 'R' || channel === 'BOTH') {
      for (let i = 0; i < len; i++) {
        this.storedBandsR[i] = gains[i];
      }
    }

    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.masterDspOn && this.abCompareMode === 'A') {
      const eqScale = this.getEffectiveGraphicScale();
      if (channel === 'L' || channel === 'BOTH') {
        for (let i = 0; i < len; i++) {
          if (this.filtersL[i]) {
            this.filtersL[i].gain.setTargetAtTime(gains[i] * eqScale, now, 0.015);
          }
        }
      }
      if (channel === 'R' || channel === 'BOTH') {
        for (let i = 0; i < len; i++) {
          if (this.filtersR[i]) {
            this.filtersR[i].gain.setTargetAtTime(gains[i] * eqScale, now, 0.015);
          }
        }
      }
    }
  }


  public setChannelVolume(channel: 'L' | 'R', gainDb: number): void {
    if (channel === 'L') this.storedLVol = gainDb;
    if (channel === 'R') this.storedRVol = gainDb;
    if (!this.ctx) return;
    const linearGain = Math.pow(10, gainDb / 20);
    if (channel === 'L' && this.lVolGainNode) {
      this.lVolGainNode.gain.setTargetAtTime(linearGain, this.ctx.currentTime, 0.02);
    }
    if (channel === 'R' && this.rVolGainNode) {
      this.rVolGainNode.gain.setTargetAtTime(linearGain, this.ctx.currentTime, 0.02);
    }
  }

  public setMixerTone(band: 'low' | 'mid' | 'high' | 'subbass', gainDb: number): void {
    if (band === 'low') this.storedToneLowDb = gainDb;
    if (band === 'mid') this.storedToneMidDb = gainDb;
    if (band === 'high') this.storedToneHighDb = gainDb;
    if (band === 'subbass') this.storedSubBassGain = gainDb;

    if (!this.ctx || !this.masterDspOn || this.abCompareMode !== 'A') return;
    const now = this.ctx.currentTime;
    if (band === 'low' && this.toneLowFilter) {
      this.toneLowFilter.gain.setTargetAtTime(this.isChannelActive('low') ? gainDb : 0, now, 0.02);
    } else if (band === 'mid' && this.toneMidFilter) {
      this.toneMidFilter.gain.setTargetAtTime(this.isChannelActive('mid') ? gainDb : 0, now, 0.02);
    } else if (band === 'high' && this.toneHighFilter) {
      this.toneHighFilter.gain.setTargetAtTime(this.isChannelActive('high') ? gainDb : 0, now, 0.02);
    } else if (band === 'subbass' && this.subBassFilter) {
      this.subBassFilter.gain.setTargetAtTime(this.isChannelActive('subbass') ? gainDb : 0, now, 0.02);
    }
    this.updateAutoMakeupGain();
  }

  private applyParamNode(index: number, point: ParametricPoint): void {
    if (!this.ctx || !this.paramFilters[index]) return;
    const filter = this.paramFilters[index];
    const paramScale = this.getEffectiveParamScale();
    const active = this.masterDspOn && this.abCompareMode === 'A' && point.enabled && paramScale > 0;

    filter.frequency.setTargetAtTime(point.freq, this.ctx.currentTime, 0.02);
    filter.Q.setTargetAtTime(point.q, this.ctx.currentTime, 0.02);

    if (!active) {
      filter.type = 'peaking';
      filter.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      return;
    }

    filter.gain.setTargetAtTime(point.gain * paramScale, this.ctx.currentTime, 0.02);

    switch (point.type) {
      case 'BELL':
        filter.type = 'peaking';
        break;
      case 'LOW SHELF':
        filter.type = 'lowshelf';
        break;
      case 'HIGH SHELF':
        filter.type = 'highshelf';
        break;
      case 'HPF':
        filter.type = 'highpass';
        break;
      case 'LPF':
        filter.type = 'lowpass';
        break;
    }
  }

  // Update Parametric Filter Point
  public updateParamPoint(index: number, point: ParametricPoint): void {
    this.storedParamPoints[index] = { ...point };
    this.applyParamNode(index, point);
  }

  // Legacy preset adapter: older presets expose one dynamics profile. Apply it to
  // ten separate compressors, while new presets store independent per-band values.
  public updateDynamics(threshold: number, ratio: number, knee: number, attackMs: number, releaseMs = 250): void {
    this.storedCompThreshold = threshold;
    this.storedCompRatio = ratio;
    this.storedCompKnee = knee;
    this.storedCompAttackMs = attackMs;
    this.setMbcBands(this.storedMbcBands.map((band) => ({
      ...band,
      thresholdDb: threshold,
      ratio,
      kneeDb: knee,
      attackMs,
      releaseMs
    })));
  }

  public setMbcBands(bands: MbcBandConfig[]): void {
    this.storedMbcBands = cloneMbcBands(bands);
    this.mbcProcessor?.setBands(this.storedMbcBands);
    this.notifyStateChange();
  }

  public updateMbcBand(index: number, patch: Partial<MbcBandConfig>): MbcBandConfig[] {
    if (index < 0 || index >= 10) throw new Error('Invalid MBC band index');
    const next = this.storedMbcBands.map((band, i) => i === index ? { ...band, ...patch } : band);
    this.setMbcBands(next);
    return this.getMbcBands();
  }

  public getMbcBands(): MbcBandConfig[] {
    return cloneMbcBands(this.storedMbcBands);
  }

  public getMbcGainReduction(): number[] {
    return this.mbcProcessor?.getMeters().map((meter) => meter.gainReductionDb) ?? [];
  }

  public async validateMbcCrossover(): Promise<Awaited<ReturnType<Mbc10BandProcessor['validateCrossover']>> | null> {
    if (!this.mbcProcessor) return null;
    return this.mbcProcessor.validateCrossover();
  }

  public setMbcProcessorMode(mode: MbcProcessorMode): void {
    this.mbcProcessorMode = mode;
    this.mbcProcessor?.setEnabled(
      this.mbcEnabled && mode === 'APP_DSP' && this.masterDspOn && this.abCompareMode === 'A'
    );
    this.notifyStateChange();
  }

  public setMbcEnabled(enabled: boolean): void {
    this.mbcEnabled = enabled;
    this.mbcProcessor?.setEnabled(
      enabled && this.mbcProcessorMode === 'APP_DSP' && this.masterDspOn && this.abCompareMode === 'A'
    );
    this.updateAutoMakeupGain();
  }

  public setLimiterEnabled(enabled: boolean): void {
    this.limiterEnabled = enabled;
    if (this.limiterNode && this.ctx) {
      const activeRatio = this.masterDspOn && this.abCompareMode === 'A' && enabled ? 6.0 : 1.0;
      this.limiterNode.ratio.setTargetAtTime(activeRatio, this.ctx.currentTime, 0.02);
    }
  }

  // Subsonic & Crossover controls
  public setSubsonic(freq: number): void {
    this.storedSubsonicFreq = freq;
    if (this.subsonicFilter && this.ctx) {
      const active = this.masterDspOn && this.abCompareMode === 'A' && freq > 0;
      this.subsonicFilter.type = active ? 'highpass' : 'allpass';
      this.subsonicFilter.frequency.setTargetAtTime(Math.max(15, freq || 20), this.ctx.currentTime, 0.02);
    }
  }

  public setCrossover(freq: number, mode: 'LOWPASS' | 'BYPASS' = this.storedCrossoverMode): void {
    this.storedCrossoverFreq = freq;
    this.storedCrossoverMode = mode;
    if (this.crossoverFilter && this.ctx) {
      this.crossoverFilter.type =
        this.masterDspOn && this.abCompareMode === 'A' && mode === 'LOWPASS' ? 'lowpass' : 'allpass';
      this.crossoverFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
    }
  }

  public setBassBoost(
    freq: number,
    gainDb: number,
    enabled: boolean = this.storedBassBoostEnabled
  ): void {
    this.storedBassBoostFreq = freq;
    this.storedBassBoostGain = gainDb;
    this.storedBassBoostEnabled = enabled;
    if (this.bassBoostFilter && this.ctx) {
      this.bassBoostFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
      const effectiveGain = this.masterDspOn && this.abCompareMode === 'A' && enabled && this.isChannelActive('bass') ? gainDb : 0;
      this.bassBoostFilter.gain.setTargetAtTime(effectiveGain, this.ctx.currentTime, 0.02);
    }
    this.updateAutoMakeupGain();
  }

  // Spatial & Real-Time FX Controls
  public setStereoWidth(widthPct: number): void {
    const clamped = Math.max(0, Math.min(200, widthPct));
    this.storedStereoWidth = clamped;
    if (this.masterDspOn && this.abCompareMode === 'A') {
      this.applyStereoWidthGains(this.getEffectiveStereoWidth());
    }
  }

  public setFxState(params: {
    enabled: boolean;
    virtualizerEnabled: boolean;
    preset: 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR' | 'CUSTOM';
    reverbTime: number;
    echoDelayMs: number;
    echoFeedbackPct: number;
    fxMixPct: number;
  }): void {
    const changed =
      this.storedFxEnabled !== params.enabled ||
      this.storedFxVirtualizer !== params.virtualizerEnabled ||
      this.storedFxPreset !== params.preset ||
      this.storedFxReverbTime !== params.reverbTime ||
      this.storedFxEchoDelayMs !== params.echoDelayMs ||
      this.storedFxEchoFeedbackPct !== params.echoFeedbackPct ||
      this.storedFxMixPct !== params.fxMixPct;

    if (!changed) return;

    const widthChanged =
      this.storedFxEnabled !== params.enabled ||
      this.storedFxVirtualizer !== params.virtualizerEnabled;

    this.storedFxEnabled = params.enabled;
    this.storedFxVirtualizer = params.virtualizerEnabled;
    this.storedFxPreset = params.preset;
    this.storedFxReverbTime = params.reverbTime;
    this.storedFxEchoDelayMs = params.echoDelayMs;
    this.storedFxEchoFeedbackPct = params.echoFeedbackPct;
    this.storedFxMixPct = params.fxMixPct;

    if (this.ctx && this.masterDspOn && this.abCompareMode === 'A') {
      if (widthChanged) {
        this.applyStereoWidthGains(this.getEffectiveStereoWidth());
      }
      this.applyFxBusState();
    }
  }

  // Connect Audio File (MP3 / WAV) reusing existing MediaElementAudioSourceNode when possible
  public async playAudioFile(file: File): Promise<void> {
    await this.initContext();
    this.releaseMicrophoneInput();
    this.stopSynth();
    this.stopLineIn();
    await this.stopSystemCapture();
    this.lastAudioError = null;
    this.persistIoPrefs({ systemCaptureIntent: false });

    const audioUrl = URL.createObjectURL(file);
    const prevUrl = this.currentAudioUrl;
    this.currentAudioUrl = audioUrl;

    try {
      if (!this.audioElement) {
        this.audioElement = new Audio();
        this.audioElement.crossOrigin = 'anonymous';
        this.audioElement.loop = true;
      } else {
        this.audioElement.pause();
      }

      this.audioElement.src = audioUrl;

      if (!this.sourceNode && this.ctx && this.splitter) {
        this.sourceNode = this.ctx.createMediaElementSource(this.audioElement);
        this.sourceNode.connect(this.splitter);
      }

      await this.audioElement.play();
      this.notifyStateChange();
    } catch (err) {
      this.lastAudioError = 'playback_error';
      this.notifyStateChange();
      throw err;
    } finally {
      if (prevUrl) {
        URL.revokeObjectURL(prevUrl);
      }
    }
  }

  public async playTestTone(type: 'sub_sweep' | 'sub_40hz' | 'groove' | 'kick_808' | 'edm'): Promise<void> {
    await this.initContext();
    this.releaseMicrophoneInput();
    this.stopSynth();
    this.stopLineIn();
    await this.stopSystemCapture();
    this.persistIoPrefs({ systemCaptureIntent: false });

    if (this.audioElement) {
      this.audioElement.pause();
    }

    this.isSynthesizing = true;
    this.notifyStateChange();

    if (type === 'sub_40hz') {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(40, this.ctx!.currentTime);
      gain.gain.setValueAtTime(0.5, this.ctx!.currentTime);
      osc.connect(gain);
      gain.connect(this.splitter!);
      osc.start();
      this.synthOscillators.push(osc);
    } else if (type === 'sub_sweep') {
      // Sweeps 20Hz to 120Hz repeatedly
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(20, this.ctx!.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, this.ctx!.currentTime + 4);
      gain.gain.setValueAtTime(0.6, this.ctx!.currentTime);
      osc.connect(gain);
      gain.connect(this.splitter!);
      osc.start();
      this.synthOscillators.push(osc);

      // Periodic sweep cycle
      const interval = window.setInterval(() => {
        if (!this.isSynthesizing || !this.ctx) return;
        osc.frequency.setValueAtTime(20, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(140, this.ctx.currentTime + 4);
      }, 4200);
      this.synthInterval = interval;
    } else {
      // Full-Spectrum Audition Pattern (Deep Sub Kick + Harmonic Bass + Mid Chords + Hi-Hat Sizzle)
      let step = 0;
      const bpm = type === 'kick_808' ? 95 : type === 'edm' ? 128 : 112;
      const intervalMs = (60 / bpm / 4) * 1000;

      const runPatternStep = () => {
        if (!this.isSynthesizing || !this.ctx || !this.splitter) return;
        const now = this.ctx.currentTime;

        // 1. Kick on 0, 4, 8, 12 (or 0, 8 for 808)
        if (step % 4 === 0 || (type === 'kick_808' && step % 8 === 0)) {
          // Low-frequency sub body (25Hz - 120Hz)
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          const startPitch = type === 'kick_808' ? 120 : 145;
          const endPitch = type === 'kick_808' ? 36 : 44;
          osc.frequency.setValueAtTime(startPitch, now);
          osc.frequency.exponentialRampToValueAtTime(endPitch, now + 0.11);
          gain.gain.setValueAtTime(0.78, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + (type === 'kick_808' ? 0.6 : 0.32));

          osc.connect(gain);
          gain.connect(this.splitter);
          osc.start(now);
          osc.stop(now + 0.7);

          // Punch transient click (1.5kHz - 4kHz)
          const clickOsc = this.ctx.createOscillator();
          const clickGain = this.ctx.createGain();
          clickOsc.type = 'triangle';
          clickOsc.frequency.setValueAtTime(2400, now);
          clickOsc.frequency.exponentialRampToValueAtTime(120, now + 0.015);
          clickGain.gain.setValueAtTime(0.28, now);
          clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
          clickOsc.connect(clickGain);
          clickGain.connect(this.splitter);
          clickOsc.start(now);
          clickOsc.stop(now + 0.02);
        }

        // 2. Sub Bass & Mid-Bass notes (40Hz - 250Hz)
        if (step % 2 === 0) {
          const bassOsc = this.ctx.createOscillator();
          const bassGain = this.ctx.createGain();
          bassOsc.type = type === 'edm' ? 'sawtooth' : 'triangle';
          const notes = [55, 55, 65.4, 49, 55, 73.4, 65.4, 43.6];
          const freq = notes[Math.floor(step / 2) % notes.length];
          bassOsc.frequency.setValueAtTime(freq, now);
          bassGain.gain.setValueAtTime(0.32, now);
          bassGain.gain.exponentialRampToValueAtTime(0.005, now + 0.22);

          bassOsc.connect(bassGain);
          bassGain.connect(this.splitter);
          bassOsc.start(now);
          bassOsc.stop(now + 0.25);
        }

        // 3. Musical Chord / Vocal Stabs in Presence Midrange (400Hz - 3.5kHz)
        if (step % 4 === 2) {
          const chimeOsc = this.ctx.createOscillator();
          const chimeGain = this.ctx.createGain();
          chimeOsc.type = 'triangle';
          const chimeNotes = [440, 523, 659, 784, 880, 659, 587, 523];
          const chordFreq = chimeNotes[Math.floor(step / 2) % chimeNotes.length];
          chimeOsc.frequency.setValueAtTime(chordFreq, now);
          chimeOsc.frequency.exponentialRampToValueAtTime(chordFreq * 0.95, now + 0.12);
          chimeGain.gain.setValueAtTime(0.18, now);
          chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

          chimeOsc.connect(chimeGain);
          chimeGain.connect(this.splitter);
          chimeOsc.start(now);
          chimeOsc.stop(now + 0.15);
        }

        // 4. Crisp High-Frequency Hi-Hat / Percussion Sizzle (6kHz - 18kHz)
        const noiseBuf = this.getAuditionNoiseBuffer();
        if (noiseBuf) {
          const hatSrc = this.ctx.createBufferSource();
          hatSrc.buffer = noiseBuf;
          const hatFilter = this.ctx.createBiquadFilter();
          hatFilter.type = 'highpass';
          hatFilter.frequency.setValueAtTime(step % 4 === 2 ? 6500 : 8500, now);
          const hatGain = this.ctx.createGain();
          const hatVol = step % 4 === 2 ? 0.08 : (step % 2 === 1 ? 0.05 : 0.025);
          hatGain.gain.setValueAtTime(hatVol, now);
          hatGain.gain.exponentialRampToValueAtTime(0.0001, now + (step % 4 === 2 ? 0.06 : 0.035));
          hatSrc.connect(hatFilter);
          hatFilter.connect(hatGain);
          hatGain.connect(this.splitter);
          hatSrc.start(now);
          hatSrc.stop(now + 0.07);
        }

        step = (step + 1) % 16;
      };

      runPatternStep();
      this.synthInterval = window.setInterval(runPatternStep, intervalMs);
    }
  }

  private auditionNoiseBuffer: AudioBuffer | null = null;
  private getAuditionNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.auditionNoiseBuffer && this.auditionNoiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this.auditionNoiseBuffer;
    }
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
    }
    this.auditionNoiseBuffer = buf;
    return buf;
  }

  public async playAuditionTrack(type: 'groove' | 'edm' = 'groove'): Promise<void> {
    await this.initContext();
    await this.playTestTone(type);
  }


  public stopAudio(): void {
    this.releaseMicrophoneInput();
    if (this.audioElement) {
      this.audioElement.pause();
    }
    this.stopSynth();
    this.notifyStateChange();
  }

  public pauseAudio(): void {
    this.releaseMicrophoneInput();
    if (this.audioElement && !this.audioElement.paused) {
      this.audioElement.pause();
    }
    if (this.isSynthesizing) {
      this.stopSynth();
    }
    this.notifyStateChange();
  }

  public async resumePlayback(): Promise<boolean> {
    await this.initContext();
    if (this.audioElement && this.audioElement.src) {
      try {
        await this.audioElement.play();
        this.notifyStateChange();
        return true;
      } catch {
        return false;
      }
    }
    if (!this.isSynthesizing) {
      await this.playTestTone('kick_808');
    }
    this.notifyStateChange();
    return true;
  }

  public togglePlayPause(): boolean {
    if (this.audioElement && this.audioElement.src) {
      if (this.audioElement.paused) {
        void this.audioElement.play().then(() => this.notifyStateChange()).catch(() => {});
        return true;
      } else {
        this.audioElement.pause();
        this.notifyStateChange();
        return false;
      }
    }
    if (this.isSynthesizing) {
      this.stopSynth();
      this.notifyStateChange();
      return false;
    } else {
      void this.playTestTone('kick_808');
      return true;
    }
  }

  public isAudioPlaying(): boolean {
    if (this.audioElement && !this.audioElement.paused) return true;
    return this.isSynthesizing;
  }

  private stopSynth(): void {
    this.isSynthesizing = false;
    if (this.synthInterval !== null) {
      clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
    for (const osc of this.synthOscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignored
      }
    }
    this.synthOscillators = [];
  }

  // Live Level Metering, Dual L/R 25-80Hz Sub VU, and ANSI C16.5-1954 VU ballistics
  public getAudioLevels(): AudioLevels {
    if (!this.analyserLeft || !this.analyserRight || !this.timeDataL || !this.timeDataR) {
      return {
        leftRms: -60,
        rightRms: -60,
        leftPeak: -60,
        rightPeak: -60,
        leftVuNeedle: 0,
        rightVuNeedle: 0,
        subLeftRms: -60,
        subRightRms: -60,
        subLeftVuNeedle: 0,
        subRightVuNeedle: 0
      };
    }

    const computeRmsAndPeak = (buf: Uint8Array<ArrayBuffer>): [number, number] => {
      let sumSquares = 0;
      let maxVal = 0;
      for (let i = 0; i < buf.length; i++) {
        const norm = (buf[i] - 128) / 128;
        sumSquares += norm * norm;
        const abs = Math.abs(norm);
        if (abs > maxVal) maxVal = abs;
      }
      const rms = Math.sqrt(sumSquares / buf.length);
      const dbRms = rms > 0.0002 ? 20 * Math.log10(rms) : -60;
      const dbPeak = maxVal > 0.0002 ? 20 * Math.log10(maxVal) : -60;
      return [dbRms, dbPeak];
    };

    this.analyserLeft.getByteTimeDomainData(this.timeDataL);
    this.analyserRight.getByteTimeDomainData(this.timeDataR);
    let [dbRmsL, dbPeakL] = computeRmsAndPeak(this.timeDataL);
    let [dbRmsR, dbPeakR] = computeRmsAndPeak(this.timeDataR);

    // Android playback capture can briefly expose valid PCM at the input tap
    // before downstream analysers receive frames. Avoid false-idle VU/LED meters.
    const captureInputActive =
      this.systemCaptureStatus === 'active' || this.lineInStream !== null;
    if (
      captureInputActive &&
      dbRmsL <= -58 &&
      dbRmsR <= -58 &&
      this.inputAnalyserL &&
      this.inputAnalyserR &&
      this.inputTimeDataL &&
      this.inputTimeDataR
    ) {
      this.inputAnalyserL.getByteTimeDomainData(this.inputTimeDataL);
      this.inputAnalyserR.getByteTimeDomainData(this.inputTimeDataR);
      const [inputRmsL, inputPeakL] = computeRmsAndPeak(this.inputTimeDataL);
      const [inputRmsR, inputPeakR] = computeRmsAndPeak(this.inputTimeDataR);
      if (inputRmsL > -58 || inputRmsR > -58) {
        dbRmsL = inputRmsL;
        dbPeakL = inputPeakL;
        dbRmsR = inputRmsR;
        dbPeakR = inputPeakR;
      }
    }

    let subDbL = -60;
    let subDbR = -60;
    if (this.subAnalyserL && this.subAnalyserR && this.subTimeDataL && this.subTimeDataR) {
      this.subAnalyserL.getByteTimeDomainData(this.subTimeDataL);
      this.subAnalyserR.getByteTimeDomainData(this.subTimeDataR);
      [subDbL] = computeRmsAndPeak(this.subTimeDataL);
      [subDbR] = computeRmsAndPeak(this.subTimeDataR);
    }

    // Frame-rate-independent ANSI C16.5-1954 mechanical VU ballistics:
    // Settles cleanly at 0 when audio is silent (zero fake bounce)
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawDt = this.lastVuTimestampMs > 0 ? (nowMs - this.lastVuTimestampMs) / 1000 : 0.042;
    this.lastVuTimestampMs = nowMs;
    const dt = Math.max(0.004, Math.min(0.08, rawDt));

    const dbToNeedle = (db: number) => (db <= -55 ? 0 : Math.max(0, Math.min(100, ((db + 44) / 48) * 100)));
    const targetVuL = dbToNeedle(dbRmsL);
    const targetVuR = dbToNeedle(dbRmsR);
    const targetSubL = dbToNeedle(subDbL);
    const targetSubR = dbToNeedle(subDbR);

    const stepVuSpring = (pos: number, vel: number, target: number): [number, number] => {
      const subSteps = 4;
      const subDt = dt / subSteps;
      let x = pos;
      let v = vel;
      for (let s = 0; s < subSteps; s++) {
        const rising = target >= x;
        const omega = rising ? 16.5 : 11.2;
        const zeta = rising ? 0.82 : 0.94;
        const accel = omega * omega * (target - x) - 2 * zeta * omega * v;
        v += accel * subDt;
        x += v * subDt;
        if (x < 0) {
          x = 0;
          if (v < 0) v *= -0.1;
        } else if (x > 100) {
          x = 100;
          if (v > 0) v *= -0.15;
        }
      }
      if (target === 0 && x < 0.15 && Math.abs(v) < 0.3) {
        return [0, 0];
      }
      return [x, v];
    };

    [this.vuL, this.vuVelL] = stepVuSpring(this.vuL, this.vuVelL, targetVuL);
    [this.vuR, this.vuVelR] = stepVuSpring(this.vuR, this.vuVelR, targetVuR);
    [this.subVuL, this.subVuVelL] = stepVuSpring(this.subVuL, this.subVuVelL, targetSubL);
    [this.subVuR, this.subVuVelR] = stepVuSpring(this.subVuR, this.subVuVelR, targetSubR);

    const maxPeakDb = Math.max(dbPeakL, dbPeakR);
    this.latestPeakDb = Math.max(-60, Math.min(6, maxPeakDb));
    const limiterReduction = this.limiterNode ? this.limiterNode.reduction : 0;
    if (this.latestPeakDb >= -0.25 || limiterReduction < -1.5) {
      this.lastClipTimestamp = Date.now();
    }

    return {
      leftRms: Math.max(-60, Math.min(6, dbRmsL)),
      rightRms: Math.max(-60, Math.min(6, dbRmsR)),
      leftPeak: Math.max(-60, Math.min(6, dbPeakL)),
      rightPeak: Math.max(-60, Math.min(6, dbPeakR)),
      leftVuNeedle: this.vuL,
      rightVuNeedle: this.vuR,
      subLeftRms: Math.max(-60, Math.min(6, subDbL)),
      subRightRms: Math.max(-60, Math.min(6, subDbR)),
      subLeftVuNeedle: this.subVuL,
      subRightVuNeedle: this.subVuR
    };
  }

  public getInputMeterLevels(): InputMeterLevels {
    const active = Boolean(this.lineInStream || this.systemCaptureStatus === 'active');
    if (!active || !this.inputAnalyserL || !this.inputAnalyserR || !this.inputTimeDataL || !this.inputTimeDataR) {
      return {
        leftPeakDb: -60,
        rightPeakDb: -60,
        leftRmsDb: -60,
        rightRmsDb: -60,
        clipping: false,
        active
      };
    }

    const measure = (buf: Uint8Array<ArrayBuffer>): [number, number] => {
      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < buf.length; i++) {
        const s = (buf[i] - 128) / 128;
        sumSq += s * s;
        const a = Math.abs(s);
        if (a > peak) peak = a;
      }
      const rms = Math.sqrt(sumSq / buf.length);
      return [
        rms > 0.0002 ? 20 * Math.log10(rms) : -60,
        peak > 0.0002 ? 20 * Math.log10(peak) : -60
      ];
    };

    this.inputAnalyserL.getByteTimeDomainData(this.inputTimeDataL);
    this.inputAnalyserR.getByteTimeDomainData(this.inputTimeDataR);
    const [leftRmsDb, leftPeakDb] = measure(this.inputTimeDataL);
    const [rightRmsDb, rightPeakDb] = measure(this.inputTimeDataR);
    if (leftPeakDb >= -0.8 || rightPeakDb >= -0.8) {
      this.lastInputClipAt = Date.now();
    }

    return {
      leftPeakDb: Math.max(-60, Math.min(6, leftPeakDb)),
      rightPeakDb: Math.max(-60, Math.min(6, rightPeakDb)),
      leftRmsDb: Math.max(-60, Math.min(6, leftRmsDb)),
      rightRmsDb: Math.max(-60, Math.min(6, rightRmsDb)),
      clipping: Date.now() - this.lastInputClipAt < 1200,
      active
    };
  }

  // Get live FFT spectrum data (zero-allocation direct read into pre-allocated typed array)
  public getFftData(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyserMaster || !this.fftData) return null;
    this.analyserMaster.getByteFrequencyData(this.fftData);
    return this.fftData;
  }

  public copyFftDataInto(target: Uint8Array<ArrayBuffer> | null): Uint8Array<ArrayBuffer> | null {
    const src = this.getFftData();
    if (!src) return null;
    const dest = target && target.length === src.length ? target : new Uint8Array(src.length);
    dest.set(src);
    return dest;
  }

  // Get high-resolution 4096-point FFT data for 60-band 1/6-octave RTA monitoring
  public getRtaFftData(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyserRta || !this.rtaFftData) return null;
    this.analyserRta.getByteFrequencyData(this.rtaFftData);

    // Prefer post-DSP spectrum; use the pre-DSP capture tap only when the
    // post-DSP analyser is truly silent but captured input has real energy.
    const captureInputActive =
      this.systemCaptureStatus === 'active' || this.lineInStream !== null;
    if (captureInputActive && this.analyserInputRta && this.inputRtaFftData) {
      let postPeak = 0;
      for (let i = 0; i < this.rtaFftData.length; i++) {
        if (this.rtaFftData[i] > postPeak) postPeak = this.rtaFftData[i];
      }
      if (postPeak <= 1) {
        this.analyserInputRta.getByteFrequencyData(this.inputRtaFftData);
        let inputPeak = 0;
        for (let i = 0; i < this.inputRtaFftData.length; i++) {
          if (this.inputRtaFftData[i] > inputPeak) inputPeak = this.inputRtaFftData[i];
        }
        if (inputPeak > 1) return this.inputRtaFftData;
      }
    }
    return this.rtaFftData;
  }

  public copyRtaFftDataInto(target: Uint8Array<ArrayBuffer> | null): Uint8Array<ArrayBuffer> | null {
    const src = this.getRtaFftData();
    if (!src) return null;
    const dest = target && target.length === src.length ? target : new Uint8Array(src.length);
    dest.set(src);
    return dest;
  }

  public setRtaSmoothing(smoothing: number): void {
    if (this.analyserRta) {
      this.analyserRta.smoothingTimeConstant = Math.max(0.1, Math.min(0.95, smoothing));
    }
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate || 48000;
  }

  public getActiveSourceKind(): AudioSourceKind {
    if (this.systemCaptureStatus === 'active') return 'system_capture';
    if (this.lineInStream) return 'line_in';
    if (this.micStream) return 'microphone';
    if (this.audioElement && !this.audioElement.paused) return 'file';
    if (this.isSynthesizing) return 'test_beat';
    return 'none';
  }

  public getDiagnostics(): AudioHealthDiagnostics {
    const rawState = this.ctx ? (this.ctx.state as string) : 'uninitialized';
    const contextState: AudioContextHealthState =
      rawState === 'running' ||
      rawState === 'suspended' ||
      rawState === 'closed' ||
      rawState === 'interrupted'
        ? rawState
        : 'uninitialized';

    const ctxWithLatency = this.ctx as (AudioContext & { outputLatency?: number }) | null;
    const baseLatencyMs =
      this.ctx && typeof this.ctx.baseLatency === 'number'
        ? Number((this.ctx.baseLatency * 1000).toFixed(2))
        : null;
    const outputLatencyMs =
      ctxWithLatency && typeof ctxWithLatency.outputLatency === 'number'
        ? Number((ctxWithLatency.outputLatency * 1000).toFixed(2))
        : null;

    const dspGraphConnected = Boolean(
      this.ctx &&
        this.splitter &&
        this.merger &&
        this.filtersL.length === 30 &&
        this.filtersR.length === 30 &&
        this.paramFilters.length === 8 &&
        this.fxSummingBus &&
        this.limiterNode &&
        this.masterGainNode
    );

    // 60 EQ biquads + 8 param + 7 tone/xover/filter + dynamics/limiter + width + FX + analysers
    const dspNodeCount = dspGraphConnected
      ? this.filtersL.length + this.filtersR.length + this.paramFilters.length + 28
      : 0;

    const limiterReductionDb = this.limiterNode ? Number(this.limiterNode.reduction.toFixed(1)) : 0;
    const compressorReductionDb = this.mbcProcessor
      ? Number(this.mbcProcessor.getMeters().reduce((most, meter) => Math.min(most, meter.gainReductionDb), 0).toFixed(1))
      : 0;
    const clippingDetected = Date.now() - this.lastClipTimestamp < 2500 || this.latestPeakDb >= -0.2;
    const peakHeadroomDb = Number(Math.max(0, -this.latestPeakDb).toFixed(1));

    const issues: AudioHealthIssueCode[] = [];
    if (contextState === 'uninitialized') issues.push('context_uninitialized');
    if (contextState === 'suspended') issues.push('context_suspended');
    if (contextState === 'interrupted') issues.push('context_interrupted');
    if (contextState === 'closed') issues.push('context_closed');
    if (this.lastAudioError) issues.push(this.lastAudioError);
    if (!this.masterDspOn || this.abCompareMode === 'B') issues.push('dsp_bypassed');
    if (limiterReductionDb < -1.0) issues.push('limiter_active');
    if (clippingDetected) issues.push('clipping_detected');

    let overallStatus: 'optimal' | 'standby' | 'attention' = 'optimal';
    if (
      contextState === 'suspended' ||
      contextState === 'interrupted' ||
      contextState === 'closed' ||
      this.lastAudioError !== null ||
      clippingDetected
    ) {
      overallStatus = 'attention';
    } else if (contextState === 'uninitialized') {
      overallStatus = 'standby';
    }

    return {
      overallStatus,
      contextState,
      sampleRate: this.ctx?.sampleRate || 48000,
      baseLatencyMs,
      outputLatencyMs,
      channelCount: this.ctx?.destination.channelCount ?? 2,
      maxChannelCount: this.ctx?.destination.maxChannelCount ?? 2,
      activeSource: this.getActiveSourceKind(),
      systemCaptureStatus: this.systemCaptureStatus,
      dspGraphConnected,
      dspNodeCount,
      masterDspOn: this.masterDspOn,
      abCompareMode: this.abCompareMode,
      limiterActive: this.limiterEnabled,
      limiterReductionDb,
      compressorReductionDb,
      clippingDetected,
      peakHeadroomDb,
      issues,
      checkedAt: Date.now()
    };
  }

  public async runDiagnosticsAndRecover(): Promise<AudioHealthDiagnostics> {
    this.lastAudioError = null;
    try {
      await this.initContext();
      if (this.audioElement && this.audioElement.src && !this.audioElement.paused && this.ctx?.state === 'running') {
        // Ensure HTMLAudioElement resumes cleanly if interrupted
        try {
          await this.audioElement.play();
        } catch {
          // Ignore if already playing or user did not start file
        }
      }
    } catch {
      this.lastAudioError = 'playback_error';
    }
    return this.getDiagnostics();
  }

  // Disconnect and release every microphone resource. A generation token also
  // prevents a pending permission request from re-opening the mic after playback starts.
  private releaseMicrophoneInput(): void {
    this.micRequestGeneration++;
    const stream = this.micStream;
    this.micStream = null;
    if (stream) {
      stream.getTracks().forEach((track) => {
        try { track.stop(); } catch { /* Ignore an already-ended track */ }
      });
    }
    try { this.micSource?.disconnect(); } catch { /* Ignore a disconnected node */ }
    this.micSource = null;
    try { this.micGainNode?.disconnect(); } catch { /* Ignore a disconnected node */ }
    this.micGainNode = null;
    this.lastAudioError = null;
    this.notifyStateChange();
  }

  // Request Microphone Input for acoustic analysis & adjustable live MIC LEVEL preamp.
  // The microphone is a live audio source, not a passive meter: it is connected to
  // the main splitter and must be stopped before local playback to avoid noise/feedback.
  public async toggleMicrophone(): Promise<boolean> {
    await this.initContext();
    if (this.micStream) {
      this.releaseMicrophoneInput();
      return false;
    }

    const requestGeneration = ++this.micRequestGeneration;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (requestGeneration !== this.micRequestGeneration) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }
      this.micStream = stream;
      this.micSource = this.ctx!.createMediaStreamSource(stream);
      this.micGainNode = this.ctx!.createGain();
      const linear = this.storedMicMuted ? 0 : Math.pow(10, this.storedMicLevelDb / 20);
      this.micGainNode.gain.setValueAtTime(linear, this.ctx!.currentTime);
      this.micSource.connect(this.micGainNode);
      this.micGainNode.connect(this.splitter!);
      this.lastAudioError = null;
      this.notifyStateChange();
      return true;
    } catch (err) {
      if (requestGeneration !== this.micRequestGeneration) return false;
      console.error('Microphone permission denied or unavailable:', err);
      this.lastAudioError = 'mic_permission_denied';
      this.notifyStateChange();
      return false;
    }
  }

  private lastSystemCaptureNotice: SystemCaptureStatus | null = null;

  private persistIoPrefs(patch: {
    inputDeviceId?: string;
    outputDeviceId?: string;
    trimDb?: number;
    monoSum?: boolean;
    systemCaptureIntent?: boolean;
  }): void {
    try {
      const raw = localStorage.getItem('tk_eq_io_prefs_v1');
      const current = raw ? JSON.parse(raw) : {};
      localStorage.setItem('tk_eq_io_prefs_v1', JSON.stringify({ ...current, ...patch }));
    } catch {
      // Ignore storage quota errors
    }
  }

  public getSavedIoPrefs(): {
    inputDeviceId: string;
    outputDeviceId: string;
    trimDb: number;
    monoSum: boolean;
    systemCaptureIntent: boolean;
  } {
    try {
      const raw = localStorage.getItem('tk_eq_io_prefs_v1');
      if (raw) {
        const p = JSON.parse(raw);
        return {
          inputDeviceId: typeof p.inputDeviceId === 'string' ? p.inputDeviceId : 'default',
          outputDeviceId: typeof p.outputDeviceId === 'string' ? p.outputDeviceId : 'default',
          trimDb: typeof p.trimDb === 'number' ? p.trimDb : this.inputTrimDb,
          monoSum: typeof p.monoSum === 'boolean' ? p.monoSum : this.inputMonoSum,
          systemCaptureIntent: p.systemCaptureIntent === true
        };
      }
    } catch {
      // Ignore
    }
    return {
      inputDeviceId: 'default',
      outputDeviceId: this.outputDeviceId,
      trimDb: this.inputTrimDb,
      monoSum: this.inputMonoSum,
      systemCaptureIntent: false
    };
  }

  public getLastSystemCaptureNotice(): SystemCaptureStatus | null {
    return this.lastSystemCaptureNotice;
  }

  public async getAudioInputDevices(): Promise<MediaDeviceInfo[]> {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return [];
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'audioinput');
    } catch {
      return [];
    }
  }

  public async getAudioOutputDevices(): Promise<MediaDeviceInfo[]> {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return [];
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'audiooutput');
    } catch {
      return [];
    }
  }

  public isOutputSelectionSupported(): boolean {
    const ctxAny = this.ctx as (AudioContext & { setSinkId?: (id: string) => Promise<void> }) | null;
    const elAny = (typeof HTMLAudioElement !== 'undefined' ? HTMLAudioElement.prototype : null) as {
      setSinkId?: (id: string) => Promise<void>;
    } | null;
    return Boolean((ctxAny && typeof ctxAny.setSinkId === 'function') || (elAny && typeof elAny.setSinkId === 'function'));
  }

  public async setOutputDevice(deviceId: string): Promise<{ supported: boolean; applied: boolean }> {
    this.outputDeviceId = deviceId || 'default';
    this.persistIoPrefs({ outputDeviceId: this.outputDeviceId });
    const sinkTarget = this.outputDeviceId === 'default' ? '' : this.outputDeviceId;

    let supported = false;
    let applied = false;

    const ctxAny = this.ctx as (AudioContext & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (ctxAny && typeof ctxAny.setSinkId === 'function') {
      supported = true;
      try {
        await ctxAny.setSinkId(sinkTarget);
        applied = true;
      } catch {
        applied = false;
      }
    }

    const elAny = this.audioElement as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (elAny && typeof elAny.setSinkId === 'function') {
      supported = true;
      try {
        await elAny.setSinkId(sinkTarget);
        applied = true;
      } catch {
        // Ignore if ctx already handled it
      }
    }

    this.notifyStateChange();
    return { supported, applied };
  }

  private wireGainInputNode(gainNode: GainNode, monoSum: boolean): void {
    if (!this.ctx || !this.splitter) return;
    gainNode.disconnect();
    if (this.analyserInputRta) gainNode.connect(this.analyserInputRta);
    if (this.inputSplitter) {
      gainNode.connect(this.inputSplitter);
    }

    if (monoSum) {
      const split = this.ctx.createChannelSplitter(2);
      const merge = this.ctx.createChannelMerger(2);
      gainNode.connect(split);
      split.connect(merge, 0, 0);
      split.connect(merge, 0, 1);
      merge.connect(this.splitter);
      if (gainNode === this.lineInGainNode) {
        this.lineInMonoSplitter = split;
        this.lineInMonoMerger = merge;
      } else {
        this.systemCaptureMonoSplitter = split;
        this.systemCaptureMonoMerger = merge;
      }
    } else {
      gainNode.connect(this.splitter);
    }
  }

  public async startLineIn(deviceId?: string, monoSum: boolean = false, trimDb: number = 0): Promise<boolean> {
    await this.initContext();
    await this.stopSystemCapture();
    this.stopLineIn();
    this.stopAudio();
    this.inputTrimDb = trimDb;
    this.inputMonoSum = monoSum;
    this.persistIoPrefs({
      inputDeviceId: deviceId || 'default',
      trimDb,
      monoSum,
      systemCaptureIntent: false
    });

    try {
      const constraints: MediaStreamConstraints = {
        audio: {
          deviceId: deviceId && deviceId !== 'default' ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2
        }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.lineInStream = stream;
      this.lineInSource = this.ctx!.createMediaStreamSource(stream);

      this.lineInGainNode = this.ctx!.createGain();
      const gainVal = trimDb <= -55 ? 0 : Math.max(0.1, Math.min(4.0, Math.pow(10, trimDb / 20)));
      this.lineInGainNode.gain.setValueAtTime(gainVal, this.ctx!.currentTime);

      this.lineInSource.connect(this.lineInGainNode);
      this.wireGainInputNode(this.lineInGainNode, monoSum);

      this.lastAudioError = null;
      this.notifyStateChange();
      return true;
    } catch (err) {
      console.error('Failed to start Live Line-In / USB audio:', err);
      this.lastAudioError = 'mic_permission_denied';
      this.notifyStateChange();
      return false;
    }
  }

  public stopLineIn(): void {
    if (this.lineInStream) {
      this.lineInStream.getTracks().forEach((t) => t.stop());
      this.lineInStream = null;
    }
    if (this.lineInSource) {
      this.lineInSource.disconnect();
      this.lineInSource = null;
    }
    if (this.lineInMonoSplitter) {
      this.lineInMonoSplitter.disconnect();
      this.lineInMonoSplitter = null;
    }
    if (this.lineInMonoMerger) {
      this.lineInMonoMerger.disconnect();
      this.lineInMonoMerger = null;
    }
    if (this.lineInGainNode) {
      this.lineInGainNode.disconnect();
      this.lineInGainNode = null;
    }
    this.notifyStateChange();
  }

  public isLineInActive(): boolean {
    return this.lineInStream !== null;
  }

  public setLineInTrim(trimDb: number): void {
    if (trimDb > -55) {
      this.inputTrimDb = trimDb;
      this.persistIoPrefs({ trimDb });
    }
    if (this.ctx) {
      const gainVal = trimDb <= -55 ? 0 : Math.max(0.1, Math.min(4.0, Math.pow(10, trimDb / 20)));
      if (this.lineInGainNode) {
        this.lineInGainNode.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      }
      if (this.systemCaptureGainNode) {
        this.systemCaptureGainNode.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      }
    }
  }

  public setLineInMono(monoSum: boolean): void {
    this.inputMonoSum = monoSum;
    this.persistIoPrefs({ monoSum });
    if (!this.ctx) return;

    if (this.lineInSource && this.lineInGainNode) {
      if (this.lineInMonoSplitter) {
        this.lineInMonoSplitter.disconnect();
        this.lineInMonoSplitter = null;
      }
      if (this.lineInMonoMerger) {
        this.lineInMonoMerger.disconnect();
        this.lineInMonoMerger = null;
      }
      this.wireGainInputNode(this.lineInGainNode, monoSum);
    }

    if (this.systemCaptureGainNode) {
      if (this.systemCaptureMonoSplitter) {
        this.systemCaptureMonoSplitter.disconnect();
        this.systemCaptureMonoSplitter = null;
      }
      if (this.systemCaptureMonoMerger) {
        this.systemCaptureMonoMerger.disconnect();
        this.systemCaptureMonoMerger = null;
      }
      this.wireGainInputNode(this.systemCaptureGainNode, monoSum);
    }
  }

  public getSystemCaptureStatus(): SystemCaptureStatus {
    return this.systemCaptureStatus;
  }

  private addTelemetrySample(target: number[], value: number): void {
    if (!Number.isFinite(value) || value < 0) return;
    target.push(value);
    if (target.length > 3000) target.splice(0, target.length - 3000);
  }

  private telemetryPercentiles(values: number[]): { median: number | null; p95: number | null; max: number | null } {
    if (!values.length) return { median: null, p95: null, max: null };
    const sorted = [...values].sort((a, b) => a - b);
    const at = (p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
    return {
      median: Math.round(at(0.5) * 100) / 100,
      p95: Math.round(at(0.95) * 100) / 100,
      max: Math.round(sorted[sorted.length - 1] * 100) / 100
    };
  }

  public getSystemCaptureTelemetry(): SystemAudioTelemetry {
    const contextRate = this.ctx?.sampleRate || this.pcmSourceSampleRate || 48000;
    let dspOutputRmsDb: number | null = null;
    let dspOutputPeakDb: number | null = null;
    if (this.webOutputTotalChunks > 0 && this.dspOutputAnalyser) {
      this.dspOutputAnalyser.getFloatTimeDomainData(this.dspOutputTimeData);
      let sumSquares = 0;
      let peak = 0;
      for (let i = 0; i < this.dspOutputTimeData.length; i++) {
        const sample = this.dspOutputTimeData[i];
        sumSquares += sample * sample;
        peak = Math.max(peak, Math.abs(sample));
      }
      dspOutputRmsDb = 20 * Math.log10(Math.max(1e-12, Math.sqrt(sumSquares / this.dspOutputTimeData.length)));
      dspOutputPeakDb = 20 * Math.log10(Math.max(1e-12, peak));
    }
    return {
      runningMs: this.pcmTelemetryStartedAt ? Math.max(0, Date.now() - this.pcmTelemetryStartedAt) : 0,
      receivedChunks: this.pcmTelemetryChunks,
      latencySamples: this.pcmTelemetryAndroidToJs.length,
      clockCalibrated: this.pcmTelemetryClockOffsetMs !== null,
      clockUncertaintyMs: this.pcmTelemetryClockUncertaintyMs,
      androidToJsMs: this.telemetryPercentiles(this.pcmTelemetryAndroidToJs),
      estimatedToWebAudioMs: this.telemetryPercentiles(this.pcmTelemetryEstimatedToWebAudio),
      decodeEnqueueMs: this.telemetryPercentiles(this.pcmTelemetryDecodeEnqueue),
      queueLatencyMs: Math.round((this.pcmRingAvailable / Math.max(8000, this.pcmSourceSampleRate)) * 100000) / 100,
      ringOverflowFrames: this.pcmTelemetryRingOverflowFrames,
      ringDroppedFrames: this.pcmTelemetryRingDroppedFrames,
      underrunFrames: this.pcmOutputUnderruns,
      underrunEvents: this.pcmTelemetryUnderrunEvents,
      outputCallbackOverruns: this.pcmTelemetryCallbackOverruns,
      outputCallbackMaxMs: Math.round(this.pcmTelemetryCallbackMaxMs * 100) / 100,
      sampleRate: contextRate,
      androidInput: { rmsDb: this.androidTotalChunks === null ? null : this.androidRmsDb, peakDb: this.androidTotalChunks === null ? null : this.androidPeakDb, chunkCount: this.androidTotalChunks, silentChunkCount: this.androidTotalChunks === null ? null : this.androidSilentChunks, silentChunkRatio: this.androidTotalChunks ? (this.androidSilentChunks as number) / this.androidTotalChunks : null },
      webAudioInput: { rmsDb: this.webInputTotalChunks ? 20 * Math.log10(Math.sqrt(this.webInputSumSquares / this.webInputSamples) || 1e-12) : null, peakDb: this.webInputTotalChunks ? 20 * Math.log10(this.webInputPeak || 1e-12) : null, chunkCount: this.webInputTotalChunks || null, silentChunkCount: this.webInputTotalChunks ? this.webInputSilentChunks : null, silentChunkRatio: this.webInputTotalChunks ? this.webInputSilentChunks / this.webInputTotalChunks : null },
      ringBufferOutput: { rmsDb: this.webOutputTotalChunks ? 20 * Math.log10(Math.sqrt(this.webOutputSumSquares / this.webOutputSamples) || 1e-12) : null, peakDb: this.webOutputTotalChunks ? 20 * Math.log10(this.webOutputPeak || 1e-12) : null, chunkCount: this.webOutputTotalChunks || null, silentChunkCount: this.webOutputTotalChunks ? this.webOutputSilentChunks : null, silentChunkRatio: this.webOutputTotalChunks ? this.webOutputSilentChunks / this.webOutputTotalChunks : null, measurementPoint: 'ScriptProcessor outputBuffer after PCM ring dequeue/resampling, before systemCaptureGainNode and before DSP chain.' },
      dspOutput: { rmsDb: dspOutputRmsDb, peakDb: dspOutputPeakDb, measurementPoint: 'Read-only AnalyserNode tap from masterGainNode after the complete DSP chain (including limiter), before monitorOutputGainNode Analysis-mode mute; not connected to audio destination.' },
      mediaProjection: { ...this.mediaProjectionTelemetry },
      testStartedAt: this.testStartedAt,
      testEndedAt: this.testEndedAt,
      note: "Android read-complete to JS event receive is clock-calibrated. Web Audio value is an estimate including queued frames and one ScriptProcessor quantum; speaker/output-device latency is not measured."
    };
  }

  private async calibratePcmTelemetryClock(): Promise<void> {
    try {
      const { AudioDspPlugin } = await import('../plugins/audioDsp');
      let bestRtt = Number.POSITIVE_INFINITY;
      let bestOffset = 0;
      for (let i = 0; i < 7; i++) {
        const before = performance.now();
        const result = await AudioDspPlugin.getMonotonicClock();
        const after = performance.now();
        const rtt = after - before;
        const nativeMs = result.elapsedRealtimeNanos / 1e6;
        if (Number.isFinite(nativeMs) && rtt < bestRtt) {
          bestRtt = rtt;
          bestOffset = (before + after) / 2 - nativeMs;
        }
      }
      if (Number.isFinite(bestRtt)) {
        this.pcmTelemetryClockOffsetMs = bestOffset;
        this.pcmTelemetryClockUncertaintyMs = bestRtt / 2;
      }
    } catch {
      this.pcmTelemetryClockOffsetMs = null;
      this.pcmTelemetryClockUncertaintyMs = null;
    }
  }

  public getSystemCaptureMode(): 'analysis' | 'monitor' {
    return this.systemCaptureMode;
  }

  public setSystemCaptureMode(mode: 'analysis' | 'monitor'): void {
    this.systemCaptureMode = mode === 'monitor' ? 'monitor' : 'analysis';
    if (this.monitorOutputGainNode && this.ctx) {
      const isSystemCaptureRunning =
        this.systemCaptureStatus === 'active' || this.systemCaptureStatus === 'starting';
      const target = isSystemCaptureRunning && this.systemCaptureMode === 'analysis' ? 0 : 1;
      this.monitorOutputGainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
    this.notifyStateChange();
  }

  private pushNativePcmBase64(pcmBase64: string, channels: number, sampleRate: number = 48000, captureTimestampNanos?: number, receivedAtMs: number = performance.now()): void {
    if (!pcmBase64) return;
    const enqueueStartedAt = performance.now();
    if (sampleRate > 8000 && sampleRate <= 192000) {
      this.pcmSourceSampleRate = sampleRate;
    }
    try {
      const binary = atob(pcmBase64);
      const byteLen = binary.length;
      const bytes = new Uint8Array(byteLen);
      for (let i = 0; i < byteLen; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const view = new DataView(bytes.buffer);
      const chCount = Math.max(1, channels);
      const frameBytes = 2 * chCount;
      const frameCount = Math.floor(byteLen / frameBytes);
      let chunkPeak = 0;
      let chunkSumSq = 0;

      for (let f = 0; f < frameCount; f++) {
        const offset = f * frameBytes;
        const sampleL = view.getInt16(offset, true) / 32768;
        const sampleR = chCount > 1 ? view.getInt16(offset + 2, true) / 32768 : sampleL;
        chunkPeak = Math.max(chunkPeak, Math.abs(sampleL), Math.abs(sampleR));
        chunkSumSq += sampleL * sampleL + sampleR * sampleR;
        this.pcmRingL[this.pcmRingWriteIdx] = sampleL;
        this.pcmRingR[this.pcmRingWriteIdx] = sampleR;
        this.pcmRingWriteIdx = (this.pcmRingWriteIdx + 1) % this.pcmRingCapacity;
        if (this.pcmRingAvailable < this.pcmRingCapacity) {
          this.pcmRingAvailable++;
        } else {
          this.pcmTelemetryRingOverflowFrames++;
          this.pcmRingReadIdx = (this.pcmRingReadIdx + 1) % this.pcmRingCapacity;
        }
      }

      this.pcmChunksReceived++;
      this.pcmTelemetryChunks++;
      this.webInputTotalChunks++;
      this.webInputSumSquares += chunkSumSq;
      this.webInputSamples += frameCount * 2;
      this.webInputPeak = Math.max(this.webInputPeak, chunkPeak);
      if (chunkPeak === 0) this.webInputSilentChunks++;
      this.pcmTelemetrySampleCounter++;
      if (captureTimestampNanos && this.pcmTelemetryClockOffsetMs !== null && this.pcmTelemetrySampleCounter % 5 === 0) {
        const nativeReadCompleteMs = captureTimestampNanos / 1e6 + this.pcmTelemetryClockOffsetMs;
        const nativeToJsMs = receivedAtMs - nativeReadCompleteMs;
        if (nativeToJsMs >= 0) {
          this.addTelemetrySample(this.pcmTelemetryAndroidToJs, nativeToJsMs);
          const queueMs = (this.pcmRingAvailable / Math.max(8000, this.pcmSourceSampleRate)) * 1000;
          const quantumMs = (1024 / Math.max(8000, this.ctx?.sampleRate || 48000)) * 1000;
          this.addTelemetrySample(this.pcmTelemetryEstimatedToWebAudio, nativeToJsMs + queueMs + quantumMs);
        }
      }
      this.addTelemetrySample(this.pcmTelemetryDecodeEnqueue, performance.now() - enqueueStartedAt);
      if (this.pcmChunksReceived === 1 || this.pcmChunksReceived % 50 === 0) {
        const rms = frameCount > 0 ? Math.sqrt(chunkSumSq / (frameCount * 2)) : 0;
        console.info('[TK-AUDIO] PCM->ring', { chunks: this.pcmChunksReceived, frames: frameCount, channels: chCount, sampleRate: this.pcmSourceSampleRate, rmsDb: rms > 0 ? 20 * Math.log10(rms) : -120, peak: chunkPeak, queuedFrames: this.pcmRingAvailable });
      }

      // Keep capture ring buffer tight (~42-105ms) so audio stays low-latency without clicks
      const maxQueued = 5120;
      if (this.pcmRingAvailable > maxQueued) {
        const drop = this.pcmRingAvailable - 2048;
        this.pcmTelemetryRingDroppedFrames += drop;
        this.pcmRingReadIdx = (this.pcmRingReadIdx + drop) % this.pcmRingCapacity;
        this.pcmRingAvailable -= drop;
        this.pcmReadFrac = 0;
        this.pcmRecoveryFrames = 48;
      }
    } catch {
      // Ignore malformed chunk
    }
  }

  private ensureNativeSystemCaptureGraph(trimDb: number, monoSum: boolean): void {
    if (!this.ctx || !this.splitter) return;

    // Apply the selected capture monitor gate before the native PCM listener can
    // deliver its first frame. Analysis is the default and never plays a copy.
    if (this.monitorOutputGainNode) {
      this.monitorOutputGainNode.gain.setValueAtTime(
        this.systemCaptureMode === 'analysis' ? 0 : 1,
        this.ctx.currentTime
      );
    }

    if (!this.systemCaptureGainNode || !this.systemCaptureScriptNode) {
      this.pcmTelemetryStartedAt = Date.now();
      this.pcmTelemetryChunks = 0;
      this.pcmTelemetrySampleCounter = 0;
      this.pcmTelemetryAndroidToJs = [];
      this.pcmTelemetryEstimatedToWebAudio = [];
      this.pcmTelemetryDecodeEnqueue = [];
      this.pcmTelemetryRingOverflowFrames = 0;
      this.pcmTelemetryRingDroppedFrames = 0;
      this.pcmTelemetryUnderrunEvents = 0;
      this.pcmTelemetryWasUnderrunning = false;
      this.pcmTelemetryCallbackOverruns = 0;
      this.pcmTelemetryCallbackMaxMs = 0;
      this.pcmOutputUnderruns = 0;
      this.pcmRingReadIdx = 0;
      this.pcmRingWriteIdx = 0;
      this.pcmRingAvailable = 0;
      this.pcmReadFrac = 0;
      this.pcmLastOutL = 0;
      this.pcmLastOutR = 0;
      this.pcmPrimed = false;
      this.pcmRecoveryFrames = 48;

      this.systemCaptureGainNode = this.ctx.createGain();
      const gainVal = trimDb <= -55 ? 0 : Math.max(0.1, Math.min(4.0, Math.pow(10, trimDb / 20)));
      this.systemCaptureGainNode.gain.setValueAtTime(gainVal, this.ctx.currentTime);

      this.systemCaptureScriptNode = this.ctx.createScriptProcessor(1024, 0, 2);
      this.systemCaptureScriptNode.onaudioprocess = (ev) => {
        const callbackStartedAt = performance.now();
        this.pcmOutputCallbacks++;
        const outL = ev.outputBuffer.getChannelData(0);
        const outR = ev.outputBuffer.getChannelData(1);
        const len = outL.length;
        const ctxRate = this.ctx ? this.ctx.sampleRate : 48000;
        const step = Math.max(0.25, Math.min(4.0, this.pcmSourceSampleRate / Math.max(8000, ctxRate)));

        if (!this.pcmPrimed) {
          if (this.pcmRingAvailable >= 512) {
            this.pcmPrimed = true;
            this.pcmRecoveryFrames = 48;
          } else {
            for (let i = 0; i < len; i++) {
              this.pcmLastOutL *= 0.92;
              this.pcmLastOutR *= 0.92;
              outL[i] = this.pcmLastOutL;
              outR[i] = this.pcmLastOutR;
            }
            const callbackMs = performance.now() - callbackStartedAt;
            this.pcmTelemetryCallbackMaxMs = Math.max(this.pcmTelemetryCallbackMaxMs, callbackMs);
            if (callbackMs > (len / Math.max(8000, ctxRate)) * 1000) this.pcmTelemetryCallbackOverruns++;
            return;
          }
        }

        for (let i = 0; i < len; i++) {
          if (this.pcmRingAvailable >= 2) {
            const idx0 = this.pcmRingReadIdx;
            const idx1 = (this.pcmRingReadIdx + 1) % this.pcmRingCapacity;
            const frac = this.pcmReadFrac;
            let sL = this.pcmRingL[idx0] + (this.pcmRingL[idx1] - this.pcmRingL[idx0]) * frac;
            let sR = this.pcmRingR[idx0] + (this.pcmRingR[idx1] - this.pcmRingR[idx0]) * frac;

            if (this.pcmRecoveryFrames > 0) {
              const blend = (48 - this.pcmRecoveryFrames + 1) / 48;
              sL = this.pcmLastOutL * (1 - blend) + sL * blend;
              sR = this.pcmLastOutR * (1 - blend) + sR * blend;
              this.pcmRecoveryFrames--;
            }

            this.pcmLastOutL = sL;
            this.pcmLastOutR = sR;
            outL[i] = sL;
            outR[i] = sR;

            this.pcmReadFrac += step;
            const advance = Math.floor(this.pcmReadFrac);
            if (advance > 0) {
              const actualAdvance = Math.min(advance, this.pcmRingAvailable);
              this.pcmRingReadIdx = (this.pcmRingReadIdx + actualAdvance) % this.pcmRingCapacity;
              this.pcmRingAvailable -= actualAdvance;
              this.pcmReadFrac -= advance;
            }
          } else {
            this.pcmOutputUnderruns++;
            if (!this.pcmTelemetryWasUnderrunning) this.pcmTelemetryUnderrunEvents++;
            this.pcmTelemetryWasUnderrunning = true;
            // Brief buffer underrun: decay gently instead of hard-stepping to 0 to eliminate clicks/pops
            this.pcmPrimed = false;
            this.pcmLastOutL *= 0.92;
            this.pcmLastOutR *= 0.92;
            outL[i] = this.pcmLastOutL;
            outR[i] = this.pcmLastOutR;
          }
        }
        if (this.pcmRingAvailable >= 2) this.pcmTelemetryWasUnderrunning = false;
        let outputSumSquares = 0;
        let outputPeak = 0;
        for (let i = 0; i < len; i++) { outputSumSquares += outL[i] * outL[i] + outR[i] * outR[i]; outputPeak = Math.max(outputPeak, Math.abs(outL[i]), Math.abs(outR[i])); }
        this.webOutputTotalChunks++;
        this.webOutputSumSquares += outputSumSquares;
        this.webOutputSamples += len * 2;
        this.webOutputPeak = Math.max(this.webOutputPeak, outputPeak);
        if (outputPeak === 0) this.webOutputSilentChunks++;
        const callbackMs = performance.now() - callbackStartedAt;
        this.pcmTelemetryCallbackMaxMs = Math.max(this.pcmTelemetryCallbackMaxMs, callbackMs);
        if (callbackMs > (len / Math.max(8000, ctxRate)) * 1000) this.pcmTelemetryCallbackOverruns++;
        if (this.pcmOutputCallbacks === 1 || this.pcmOutputCallbacks % 50 === 0) {
          let peak = 0;
          for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
          console.info('[TK-AUDIO] ring->WebAudio', { callbacks: this.pcmOutputCallbacks, outputFrames: len, peak, queuedFrames: this.pcmRingAvailable, underruns: this.pcmOutputUnderruns, contextState: this.ctx?.state, contextRate: this.ctx?.sampleRate });
        }
      };

      this.systemCaptureScriptNode.connect(this.systemCaptureGainNode);
      this.wireGainInputNode(this.systemCaptureGainNode, monoSum);
    }
  }

  private async wireNativeSystemCapturePipeline(
    trimDb: number,
    monoSum: boolean
  ): Promise<void> {
    if (!this.ctx) return;
    const { AudioDspPlugin } = await import('../plugins/audioDsp');

    this.ensureNativeSystemCaptureGraph(trimDb, monoSum);

    if (!this.nativePcmListener) {
      this.nativePcmListener = await AudioDspPlugin.addListener('systemAudioPcm', (ev) => {
        if (
          ev.sessionId !== this.activeSystemCaptureSessionId ||
          ev.generation !== this.activeSystemCaptureGeneration
        ) return;
        const receivedAtMs = performance.now();
        this.androidRmsDb = typeof ev.rmsDb === 'number' ? ev.rmsDb : this.androidRmsDb;
        this.androidPeakDb = typeof ev.peakDb === 'number' ? ev.peakDb : this.androidPeakDb;
        if (typeof ev.silentChunks === 'number') this.androidSilentChunks = ev.silentChunks;
        if (typeof ev.totalChunks === 'number') this.androidTotalChunks = ev.totalChunks;
        this.pushNativePcmBase64(ev.pcmBase64, ev.channels || 2, ev.sampleRate || 48000, ev.captureTimestampNanos, receivedAtMs);
      });
    }

    if (!this.nativeStatusListener) {
      this.nativeStatusListener = await AudioDspPlugin.addListener('systemAudioStatus', (ev) => {
        if (ev.status === 'starting') {
          if (
            this.activeSystemCaptureGeneration === null ||
            ev.generation >= this.activeSystemCaptureGeneration
          ) {
            this.activeSystemCaptureSessionId = ev.sessionId;
            this.activeSystemCaptureGeneration = ev.generation;
          }
        } else if (
          ev.sessionId !== this.activeSystemCaptureSessionId ||
          ev.generation !== this.activeSystemCaptureGeneration
        ) {
          return;
        }
        this.systemCaptureStatus = ev.status;
        const reason = ev.reason || null;
        const statusAt = typeof ev.timestampMs === 'number' ? new Date(ev.timestampMs).toISOString() : new Date().toISOString();
        this.mediaProjectionTelemetry.updatedAt = statusAt;
        if (ev.status === 'starting' && !this.testStartedAt) this.testStartedAt = statusAt;
        if (['idle', 'error', 'permission_denied', 'stopped'].includes(ev.status)) this.testEndedAt = statusAt;
        if (ev.status === 'starting') this.testEndedAt = null;
        this.mediaProjectionTelemetry.lastReason = reason;
        if (reason && reason.toLowerCase().includes('waiting for capture consent')) { this.mediaProjectionTelemetry.requested = true; this.mediaProjectionTelemetry.status = 'requested'; }
        if (reason && reason.toLowerCase().includes('audiorecord started')) { this.mediaProjectionTelemetry.granted = true; this.mediaProjectionTelemetry.status = 'granted'; this.mediaProjectionTelemetry.error = null; }
        if (ev.status === 'permission_denied') { this.mediaProjectionTelemetry.status = 'denied'; this.mediaProjectionTelemetry.error = reason || 'Consent denied or cancelled'; }
        else if (ev.status === 'error') { this.mediaProjectionTelemetry.status = 'error'; this.mediaProjectionTelemetry.error = reason || 'MediaProjection error'; }
        else if (ev.status === 'active') { this.mediaProjectionTelemetry.status = 'active'; this.mediaProjectionTelemetry.granted = true; }
        else if (ev.status === 'idle' && this.mediaProjectionTelemetry.requested) this.mediaProjectionTelemetry.status = 'stopped';
        console.info('[TK-AUDIO] native capture status', { status: ev.status, reason: ev.reason, sessionId: ev.sessionId, generation: ev.generation });
        // Android can stop MediaProjection outside the app (for example, from
        // the system privacy chip). Never leave Analysis mode muting later
        // internal playback after the capture session has ended.
        if (
          ev.status === 'idle' ||
          ev.status === 'error' ||
          ev.status === 'permission_denied' ||
          ev.status === 'restricted_browser'
        ) {
          if (this.monitorOutputGainNode && this.ctx) {
            this.monitorOutputGainNode.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
          }
        }
        this.notifyStateChange();
      });
    }

    // Calibrate after listeners are attached so resumed capture cannot lose PCM while probes run.
    await this.calibratePcmTelemetryClock();
  }

  // MediaProjection consent is session-scoped by Android. If Android has stopped the
  // previous projection, a silent resume can never recreate it; request consent again
  // when the app returns to the foreground and the user previously enabled system capture.
  private lastAutoResumePromptAt = 0;
  private autoResumeInFlight: Promise<boolean> | null = null;

  public async tryAutoResumeSystemCapture(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    if (!this.getSavedIoPrefs().systemCaptureIntent) return false;
    if (this.isAudioPlaying() || this.isLineInActive() || this.isMicActive()) return false;
    if (this.systemCaptureStatus === 'active' || this.systemCaptureStatus === 'starting') return true;
    // Several startup/focus callbacks can arrive together. Share one request so
    // Android never receives overlapping MediaProjection consent activities.
    if (this.autoResumeInFlight) return this.autoResumeInFlight;

    const now = Date.now();
    if (now - this.lastAutoResumePromptAt < 30000) return false;
    this.lastAutoResumePromptAt = now;

    // A fresh MediaProjection session requires Android's consent UI. Starting
    // through the normal path here deliberately re-prompts instead of silently
    // returning idle when the old session token has expired.
    const attempt = this.startSystemCapture(this.inputTrimDb, this.inputMonoSum, false);
    this.autoResumeInFlight = attempt;
    try {
      return await attempt;
    } finally {
      if (this.autoResumeInFlight === attempt) this.autoResumeInFlight = null;
    }
  }

  public async startSystemCapture(
    trimDb: number = this.inputTrimDb,
    monoSum: boolean = this.inputMonoSum,
    silentAuto: boolean = false
  ): Promise<boolean> {
    this.lastSystemCaptureNotice = null;
    if (silentAuto && !Capacitor.isNativePlatform()) {
      return false;
    }

    await this.initContext();
    this.stopLineIn();
    this.stopAudio();

    if (!silentAuto) {
      await this.stopSystemCapture(true);
      this.persistIoPrefs({ systemCaptureIntent: true });
    }

    this.inputTrimDb = trimDb;
    this.inputMonoSum = monoSum;

    if (Capacitor.isNativePlatform()) {
      try {
        const { AudioDspPlugin } = await import('../plugins/audioDsp');

        if (silentAuto) {
          const check = await AudioDspPlugin.resumeSystemCaptureIfAuthorized();
          if (check.resumed) {
            await this.wireNativeSystemCapturePipeline(trimDb, monoSum);
            // A restored capture handle does not prove that non-silent PCM is flowing.
            // Stay in STARTING until the native worker confirms a real signal.
            this.systemCaptureStatus = 'starting';
            this.setSystemCaptureMode(this.systemCaptureMode);
            this.lastAudioError = null;
            this.notifyStateChange();
            return true;
          }
          // Stay gracefully silent/idle if OS confirmation is required
          this.systemCaptureStatus = 'idle';
          this.notifyStateChange();
          return false;
        }

        this.systemCaptureStatus = 'starting';
        this.setSystemCaptureMode(this.systemCaptureMode);
        this.notifyStateChange();
        await this.wireNativeSystemCapturePipeline(trimDb, monoSum);

        const res = await AudioDspPlugin.startSystemCapture();
        if (res.sessionId && typeof res.generation === 'number') {
          this.activeSystemCaptureSessionId = res.sessionId;
          this.activeSystemCaptureGeneration = res.generation;
        }
        if (res.started) {
          // AudioRecord may start while the source app supplies no capturable audio.
          // Only the native PCM signal event may promote this state to ACTIVE.
          this.systemCaptureStatus = res.status === 'blocked_by_app' ? 'blocked_by_app' : 'starting';
          this.lastAudioError = null;
          this.notifyStateChange();
          return true;
        }

        await this.cleanupSystemCaptureNodes(
          this.activeSystemCaptureSessionId ?? undefined,
          this.activeSystemCaptureGeneration ?? undefined
        );
        const reason = res.status || 'permission_denied';
        this.lastSystemCaptureNotice = reason;
        this.systemCaptureStatus = 'idle';
        if (this.monitorOutputGainNode && this.ctx) {
          this.monitorOutputGainNode.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
        }
        this.notifyStateChange();
        return false;
      } catch (err) {
        console.error('Native system audio capture error:', err);
        await this.cleanupSystemCaptureNodes(
          this.activeSystemCaptureSessionId ?? undefined,
          this.activeSystemCaptureGeneration ?? undefined
        );
        this.lastSystemCaptureNotice = silentAuto ? null : 'error';
        this.systemCaptureStatus = 'idle';
        if (this.monitorOutputGainNode && this.ctx) {
          this.monitorOutputGainNode.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
        }
        this.notifyStateChange();
        return false;
      }
    }

    // Web / Desktop browser fallback via getDisplayMedia audio capture (fails silently/gracefully on mobile WebView)
    const mediaDevicesAny = navigator.mediaDevices as (MediaDevices & {
      getDisplayMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
    }) | undefined;

    if (!mediaDevicesAny || typeof mediaDevicesAny.getDisplayMedia !== 'function') {
      this.lastSystemCaptureNotice = 'restricted_browser';
      this.systemCaptureStatus = 'idle';
      this.notifyStateChange();
      return false;
    }

    this.systemCaptureStatus = 'starting';
    this.setSystemCaptureMode(this.systemCaptureMode);
    this.notifyStateChange();

    try {
      const stream = await mediaDevicesAny.getDisplayMedia({
        video: true,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });

      const audioTracks = stream.getAudioTracks();
      if (!audioTracks || audioTracks.length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        this.lastSystemCaptureNotice = 'blocked_by_app';
        this.systemCaptureStatus = 'idle';
        this.notifyStateChange();
        return false;
      }

      // Silence unused video track without prematurely stopping shared tab audio
      stream.getVideoTracks().forEach((vt) => {
        vt.enabled = false;
      });

      this.systemCaptureStream = stream;
      const audioOnlyStream = new MediaStream(audioTracks);
      this.systemCaptureSource = this.ctx!.createMediaStreamSource(audioOnlyStream);
      this.systemCaptureGainNode = this.ctx!.createGain();
      const gainVal = trimDb <= -55 ? 0 : Math.max(0.1, Math.min(4.0, Math.pow(10, trimDb / 20)));
      this.systemCaptureGainNode.gain.setValueAtTime(gainVal, this.ctx!.currentTime);

      this.systemCaptureSource.connect(this.systemCaptureGainNode);
      this.wireGainInputNode(this.systemCaptureGainNode, monoSum);

      audioTracks[0].onended = () => {
        void this.stopSystemCapture();
      };

      this.systemCaptureStatus = 'active';
      this.setSystemCaptureMode(this.systemCaptureMode);
      this.lastAudioError = null;
      this.notifyStateChange();
      return true;
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.lastSystemCaptureNotice = 'permission_denied';
      } else if (name === 'NotSupportedError' || name === 'TypeError') {
        this.lastSystemCaptureNotice = 'restricted_browser';
      } else {
        this.lastSystemCaptureNotice = 'error';
      }
      this.systemCaptureStatus = 'idle';
      if (this.monitorOutputGainNode && this.ctx) {
        this.monitorOutputGainNode.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
      }
      this.notifyStateChange();
      return false;
    }
  }

  private async cleanupSystemCaptureNodes(
    expectedSessionId?: string,
    expectedGeneration?: number
  ): Promise<void> {
    if (
      expectedSessionId !== undefined &&
      (this.activeSystemCaptureSessionId !== expectedSessionId ||
        this.activeSystemCaptureGeneration !== expectedGeneration)
    ) return;

    // Detach all handles synchronously before awaiting listener removal.
    if (expectedSessionId === undefined ||
        (this.activeSystemCaptureSessionId === expectedSessionId &&
          this.activeSystemCaptureGeneration === expectedGeneration)) {
      this.activeSystemCaptureSessionId = null;
      this.activeSystemCaptureGeneration = null;
    }

    const pcmListener = this.nativePcmListener;
    const statusListener = this.nativeStatusListener;
    const stream = this.systemCaptureStream;
    const source = this.systemCaptureSource;
    const scriptNode = this.systemCaptureScriptNode;
    const monoSplitter = this.systemCaptureMonoSplitter;
    const monoMerger = this.systemCaptureMonoMerger;
    const gainNode = this.systemCaptureGainNode;

    this.nativePcmListener = null;
    this.nativeStatusListener = null;
    this.systemCaptureStream = null;
    this.systemCaptureSource = null;
    this.systemCaptureScriptNode = null;
    this.systemCaptureMonoSplitter = null;
    this.systemCaptureMonoMerger = null;
    this.systemCaptureGainNode = null;

    this.pcmRingAvailable = 0;
    this.pcmRingReadIdx = 0;
    this.pcmRingWriteIdx = 0;
    this.pcmReadFrac = 0;
    this.pcmLastOutL = 0;
    this.pcmLastOutR = 0;
    this.pcmPrimed = false;
    this.pcmRecoveryFrames = 0;

    if (pcmListener) {
      try { await pcmListener.remove(); } catch { /* Ignore stale listener removal */ }
    }
    if (statusListener) {
      try { await statusListener.remove(); } catch { /* Ignore stale listener removal */ }
    }
    if (stream) stream.getTracks().forEach((track) => track.stop());
    if (source) source.disconnect();
    if (scriptNode) {
      scriptNode.onaudioprocess = null;
      scriptNode.disconnect();
    }
    if (monoSplitter) monoSplitter.disconnect();
    if (monoMerger) monoMerger.disconnect();
    if (gainNode) gainNode.disconnect();
  }

  public async stopSystemCapture(preserveStatus: boolean = false): Promise<void> {
    const sessionId = this.activeSystemCaptureSessionId;
    const generation = this.activeSystemCaptureGeneration;
    await this.cleanupSystemCaptureNodes(sessionId ?? undefined, generation ?? undefined);
    if (Capacitor.isNativePlatform()) {
      try {
        const { AudioDspPlugin } = await import('../plugins/audioDsp');
        if (sessionId !== null && generation !== null) {
          await AudioDspPlugin.stopSystemCapture({ sessionId, generation });
        } else {
          await AudioDspPlugin.stopSystemCapture();
        }
      } catch {
        // Ignore stale or already-ended native Session.
      }
    }
    if (this.monitorOutputGainNode && this.ctx) {
      this.monitorOutputGainNode.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
    }
    if (!preserveStatus) {
      this.persistIoPrefs({ systemCaptureIntent: false });
      this.systemCaptureStatus = 'idle';
      this.notifyStateChange();
    }
  }

  public stopSystemAudio(): void {
    void this.stopSystemCapture(false);
  }

  public enqueueSystemAudioPcm(pcm16Base64: string, sampleRate: number = 48000, channels: number = 2): boolean {
    if (!pcm16Base64) return false;
    if (!this.ctx || !this.splitter) {
      void this.initContext();
      return false;
    }
    const hadGraph = Boolean(this.systemCaptureScriptNode && this.systemCaptureGainNode);
    this.ensureNativeSystemCaptureGraph(this.inputTrimDb, this.inputMonoSum);
    if (!hadGraph || this.systemCaptureStatus !== 'active') {
      this.systemCaptureStatus = 'active';
      this.notifyStateChange();
    }
    this.pushNativePcmBase64(pcm16Base64, channels, sampleRate);
    return true;
  }

  public isMicActive(): boolean {
    return this.micStream !== null;
  }

  public hasAnyActiveSignalSource(): boolean {
    return (
      this.isAudioPlaying() ||
      this.isMicActive() ||
      this.isLineInActive() ||
      this.systemCaptureStatus === 'active'
    );
  }
}
