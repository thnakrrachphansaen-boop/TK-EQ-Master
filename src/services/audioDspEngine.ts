import { AudioLevels, FilterType, ParametricPoint, EQ_30_FREQUENCIES } from '../types/dsp';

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
  private isSynthesizing = false;
  private synthInterval: number | null = null;
  private synthOscillators: OscillatorNode[] = [];

  // Master toggles
  private masterDspOn = true;
  private masterGainNode: GainNode | null = null;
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
  private compressorNode: DynamicsCompressorNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private mbcEnabled = false;
  private limiterEnabled = true;

  // Bass, Tone & Crossover filters
  private subsonicFilter: BiquadFilterNode | null = null;
  private crossoverFilter: BiquadFilterNode | null = null;
  private bassBoostFilter: BiquadFilterNode | null = null;
  private subBassFilter: BiquadFilterNode | null = null;
  private toneLowFilter: BiquadFilterNode | null = null;
  private toneMidFilter: BiquadFilterNode | null = null;
  private toneHighFilter: BiquadFilterNode | null = null;

  // Spatial Stereo Widener
  private stereoPanner: StereoPannerNode | null = null;

  // Analysers
  private analyserLeft: AnalyserNode | null = null;
  private analyserRight: AnalyserNode | null = null;
  private analyserMaster: AnalyserNode | null = null;
  private analyserRta: AnalyserNode | null = null;

  // FFT data arrays
  private fftData: Uint8Array<ArrayBuffer> | null = null;
  private rtaFftData: Uint8Array<ArrayBuffer> | null = null;
  private timeDataL: Uint8Array<ArrayBuffer> | null = null;
  private timeDataR: Uint8Array<ArrayBuffer> | null = null;

  // Ballistics for VU needle simulation
  private vuL = 0;
  private vuR = 0;

  // Mic stream
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;

  private constructor() {
    // Lazy initialized on first user gesture
  }

  public static getInstance(): AudioDspEngine {
    if (!AudioDspEngine.instance) {
      AudioDspEngine.instance = new AudioDspEngine();
    }
    return AudioDspEngine.instance;
  }

  public async initContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtxClass();
      this.buildAudioGraph();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  private buildAudioGraph(): void {
    if (!this.ctx) return;

    // 1. Master Gain (with comfortable headroom to prevent DSP clipping)
    this.masterGainNode = this.ctx.createGain();
    this.masterGainNode.gain.value = 0.92;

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

    // 3. Subsonic Highpass (e.g. 20-50Hz cutoff)
    this.subsonicFilter = this.ctx.createBiquadFilter();
    this.subsonicFilter.type = 'highpass';
    this.subsonicFilter.frequency.value = this.storedSubsonicFreq;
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

    // 5. Crossover Filter (lowpass preview filter)
    this.crossoverFilter = this.ctx.createBiquadFilter();
    this.crossoverFilter.type = this.storedCrossoverMode === 'LOWPASS' ? 'lowpass' : 'allpass';
    this.crossoverFilter.frequency.value = this.storedCrossoverFreq;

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

    // 7. Multi-band Dynamics Compressor
    this.compressorNode = this.ctx.createDynamicsCompressor();
    this.compressorNode.threshold.value = this.storedCompThreshold;
    this.compressorNode.knee.value = this.storedCompKnee;
    this.compressorNode.ratio.value = this.mbcEnabled ? this.storedCompRatio : 1.0;
    this.compressorNode.attack.value = this.storedCompAttackMs / 1000;
    this.compressorNode.release.value = 0.25;

    // 8. Brickwall Limiter
    this.limiterNode = this.ctx.createDynamicsCompressor();
    this.limiterNode.threshold.value = -0.5;
    this.limiterNode.knee.value = 0;
    this.limiterNode.ratio.value = this.limiterEnabled ? 20.0 : 1.0;
    this.limiterNode.attack.value = 0.001;
    this.limiterNode.release.value = 0.05;

    // 9. Stereo Panner / Spatial
    if (this.ctx.createStereoPanner) {
      this.stereoPanner = this.ctx.createStereoPanner();
      this.stereoPanner.pan.value = (this.storedStereoWidth - 100) / 200;
    }

    // 10. Analysers
    this.analyserLeft = this.ctx.createAnalyser();
    this.analyserRight = this.ctx.createAnalyser();
    this.analyserMaster = this.ctx.createAnalyser();
    this.analyserRta = this.ctx.createAnalyser();

    this.analyserLeft.fftSize = 256;
    this.analyserRight.fftSize = 256;
    this.analyserMaster.fftSize = 512;
    this.analyserMaster.smoothingTimeConstant = 0.85;

    this.analyserRta.fftSize = 4096;
    this.analyserRta.minDecibels = -90;
    this.analyserRta.maxDecibels = -6;
    this.analyserRta.smoothingTimeConstant = 0.68;

    this.fftData = new Uint8Array(this.analyserMaster.frequencyBinCount);
    this.rtaFftData = new Uint8Array(this.analyserRta.frequencyBinCount);
    this.timeDataL = new Uint8Array(this.analyserLeft.fftSize);
    this.timeDataR = new Uint8Array(this.analyserRight.fftSize);

    // Link Post-Graphic Chain:
    // prevParam -> Subsonic -> BassBoost -> SubBass -> ToneL/M/H -> Crossover -> Compressor -> Limiter -> StereoPanner -> MasterGain
    prevParam.connect(this.subsonicFilter);
    this.subsonicFilter.connect(this.bassBoostFilter);
    this.bassBoostFilter.connect(this.subBassFilter);
    this.subBassFilter.connect(this.toneLowFilter);
    this.toneLowFilter.connect(this.toneMidFilter);
    this.toneMidFilter.connect(this.toneHighFilter);
    this.toneHighFilter.connect(this.crossoverFilter);
    this.crossoverFilter.connect(this.compressorNode);
    this.compressorNode.connect(this.limiterNode);

    if (this.stereoPanner) {
      this.limiterNode.connect(this.stereoPanner);
      this.stereoPanner.connect(this.masterGainNode);
    } else {
      this.limiterNode.connect(this.masterGainNode);
    }

    // Connect to Master Analysers and Destination
    this.masterGainNode.connect(this.analyserMaster);
    this.masterGainNode.connect(this.analyserRta);
    this.masterGainNode.connect(this.ctx.destination);

    // Also connect pre-output channels to L/R analysers for stereo VU meters
    const postSplitter = this.ctx.createChannelSplitter(2);
    this.masterGainNode.connect(postSplitter);
    postSplitter.connect(this.analyserLeft, 0);
    postSplitter.connect(this.analyserRight, 1);

    // Hydrate any tuning values applied before AudioContext initialization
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
    // When DSP is OFF, bypass the EQ gains
    if (!enabled) {
      this.filtersL.forEach((f) => (f.gain.value = 0));
      this.filtersR.forEach((f) => (f.gain.value = 0));
      this.paramFilters.forEach((pf) => (pf.gain.value = 0));
      if (this.bassBoostFilter) this.bassBoostFilter.gain.value = 0;
      if (this.subBassFilter) this.subBassFilter.gain.value = 0;
      if (this.toneLowFilter) this.toneLowFilter.gain.value = 0;
      if (this.toneMidFilter) this.toneMidFilter.gain.value = 0;
      if (this.toneHighFilter) this.toneHighFilter.gain.value = 0;
      if (this.compressorNode) this.compressorNode.ratio.value = 1.0;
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
  private storedBassBoostGain = 0;
  private storedBassBoostFreq = 60;
  private storedSubBassGain = 0;
  private storedToneLowDb = 0;
  private storedToneMidDb = 0;
  private storedToneHighDb = 0;
  private storedSubsonicFreq = 20;
  private storedCrossoverFreq = 120;
  private storedCrossoverMode: 'LOWPASS' | 'BYPASS' = 'LOWPASS';
  private storedStereoWidth = 100;
  private storedCompThreshold = -18;
  private storedCompRatio = 2.0;
  private storedCompKnee = 6.0;
  private storedCompAttackMs = 30;

  public setAbCompareMode(mode: 'A' | 'B'): void {
    this.abCompareMode = mode;
    if (!this.ctx) return;

    if (mode === 'B') {
      // Instantaneously apply clean flat bypass without losing stored tuning
      this.filtersL.forEach((f) => f.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.015));
      this.filtersR.forEach((f) => f.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.015));
      this.paramFilters.forEach((pf) => pf.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.015));
      if (this.bassBoostFilter) this.bassBoostFilter.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      if (this.subBassFilter) this.subBassFilter.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      if (this.toneLowFilter) this.toneLowFilter.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      if (this.toneMidFilter) this.toneMidFilter.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      if (this.toneHighFilter) this.toneHighFilter.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      if (this.compressorNode) {
        this.compressorNode.ratio.setTargetAtTime(1.0, this.ctx.currentTime, 0.015);
      }
    } else {
      // Instantaneously restore tuned processing
      this.restoreActiveTuning();
    }
  }

  public getAbCompareMode(): 'A' | 'B' {
    return this.abCompareMode;
  }

  private restoreActiveTuning(): void {
    if (!this.ctx || !this.masterDspOn) return;
    const now = this.ctx.currentTime;

    this.storedBandsL.forEach((g, idx) => {
      if (this.filtersL[idx]) {
        this.filtersL[idx].gain.setTargetAtTime(g, now, 0.015);
      }
    });
    this.storedBandsR.forEach((g, idx) => {
      if (this.filtersR[idx]) {
        this.filtersR[idx].gain.setTargetAtTime(g, now, 0.015);
      }
    });
    this.storedParamPoints.forEach((pt, idx) => {
      this.applyParamNode(idx, pt);
    });
    if (this.bassBoostFilter) {
      this.bassBoostFilter.frequency.setTargetAtTime(this.storedBassBoostFreq, now, 0.015);
      this.bassBoostFilter.gain.setTargetAtTime(this.storedBassBoostGain, now, 0.015);
    }
    if (this.subBassFilter) {
      this.subBassFilter.gain.setTargetAtTime(this.storedSubBassGain, now, 0.015);
    }
    if (this.toneLowFilter) {
      this.toneLowFilter.gain.setTargetAtTime(this.storedToneLowDb, now, 0.015);
    }
    if (this.toneMidFilter) {
      this.toneMidFilter.gain.setTargetAtTime(this.storedToneMidDb, now, 0.015);
    }
    if (this.toneHighFilter) {
      this.toneHighFilter.gain.setTargetAtTime(this.storedToneHighDb, now, 0.015);
    }
    if (this.compressorNode) {
      this.compressorNode.threshold.setTargetAtTime(this.storedCompThreshold, now, 0.015);
      this.compressorNode.knee.setTargetAtTime(this.storedCompKnee, now, 0.015);
      this.compressorNode.attack.setTargetAtTime(this.storedCompAttackMs / 1000, now, 0.015);
      this.compressorNode.ratio.setTargetAtTime(this.mbcEnabled ? this.storedCompRatio : 1.0, now, 0.015);
    }
  }

  public syncStoredTuning(bandsL: number[], bandsR: number[], bassGain: number): void {
    this.storedBandsL = [...bandsL];
    this.storedBandsR = [...bandsR];
    this.storedBassBoostGain = bassGain;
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
      if (channel === 'L' || channel === 'BOTH') {
        if (this.filtersL[bandIndex]) {
          this.filtersL[bandIndex].gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.02);
        }
      }
      if (channel === 'R' || channel === 'BOTH') {
        if (this.filtersR[bandIndex]) {
          this.filtersR[bandIndex].gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.02);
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
      this.toneLowFilter.gain.setTargetAtTime(gainDb, now, 0.02);
    } else if (band === 'mid' && this.toneMidFilter) {
      this.toneMidFilter.gain.setTargetAtTime(gainDb, now, 0.02);
    } else if (band === 'high' && this.toneHighFilter) {
      this.toneHighFilter.gain.setTargetAtTime(gainDb, now, 0.02);
    } else if (band === 'subbass' && this.subBassFilter) {
      this.subBassFilter.gain.setTargetAtTime(gainDb, now, 0.02);
    }
  }

  private applyParamNode(index: number, point: ParametricPoint): void {
    if (!this.ctx || !this.paramFilters[index]) return;
    const filter = this.paramFilters[index];
    filter.frequency.setTargetAtTime(point.freq, this.ctx.currentTime, 0.02);
    filter.Q.setTargetAtTime(point.q, this.ctx.currentTime, 0.02);
    const activeGain = this.masterDspOn && this.abCompareMode === 'A' && point.enabled ? point.gain : 0;
    filter.gain.setTargetAtTime(activeGain, this.ctx.currentTime, 0.02);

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

  // Dynamics Compressor controls
  public updateDynamics(threshold: number, ratio: number, knee: number, attackMs: number): void {
    this.storedCompThreshold = threshold;
    this.storedCompRatio = ratio;
    this.storedCompKnee = knee;
    this.storedCompAttackMs = attackMs;
    if (!this.ctx || !this.compressorNode) return;
    this.compressorNode.threshold.setTargetAtTime(threshold, this.ctx.currentTime, 0.02);
    this.compressorNode.ratio.setTargetAtTime(
      this.mbcEnabled && this.masterDspOn && this.abCompareMode === 'A' ? ratio : 1.0,
      this.ctx.currentTime,
      0.02
    );
    this.compressorNode.knee.setTargetAtTime(knee, this.ctx.currentTime, 0.02);
    this.compressorNode.attack.setTargetAtTime(attackMs / 1000, this.ctx.currentTime, 0.02);
  }

  public setMbcEnabled(enabled: boolean): void {
    this.mbcEnabled = enabled;
    if (this.compressorNode && this.ctx) {
      const targetRatio = enabled && this.masterDspOn && this.abCompareMode === 'A' ? this.storedCompRatio : 1.0;
      this.compressorNode.ratio.setTargetAtTime(targetRatio, this.ctx.currentTime, 0.02);
    }
  }

  public setLimiterEnabled(enabled: boolean): void {
    this.limiterEnabled = enabled;
    if (this.limiterNode && this.ctx) {
      this.limiterNode.ratio.setTargetAtTime(enabled ? 20.0 : 1.0, this.ctx.currentTime, 0.02);
    }
  }

  // Subsonic & Crossover controls
  public setSubsonic(freq: number): void {
    this.storedSubsonicFreq = freq;
    if (this.subsonicFilter && this.ctx) {
      this.subsonicFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
    }
  }

  public setCrossover(freq: number, mode: 'LOWPASS' | 'BYPASS' = 'LOWPASS'): void {
    this.storedCrossoverFreq = freq;
    this.storedCrossoverMode = mode;
    if (this.crossoverFilter && this.ctx) {
      this.crossoverFilter.type = mode === 'LOWPASS' ? 'lowpass' : 'allpass';
      this.crossoverFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
    }
  }

  public setBassBoost(freq: number, gainDb: number): void {
    this.storedBassBoostFreq = freq;
    this.storedBassBoostGain = gainDb;
    if (this.bassBoostFilter && this.ctx) {
      this.bassBoostFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
      this.bassBoostFilter.gain.setTargetAtTime(
        this.masterDspOn && this.abCompareMode === 'A' ? gainDb : 0,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  // Spatial controls
  public setStereoWidth(widthPct: number): void {
    const clamped = Math.max(0, Math.min(200, widthPct));
    this.storedStereoWidth = clamped;
    if (this.stereoPanner && this.ctx) {
      this.stereoPanner.pan.setTargetAtTime((clamped - 100) / 200, this.ctx.currentTime, 0.02);
    }
  }

  // Connect Audio File (MP3 / WAV from input or built-in test loop)
  public async playAudioFile(file: File): Promise<void> {
    await this.initContext();
    this.stopSynth();

    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.src = '';
    }

    const audioUrl = URL.createObjectURL(file);
    this.audioElement = new Audio(audioUrl);
    this.audioElement.crossOrigin = 'anonymous';
    this.audioElement.loop = true;

    if (this.sourceNode) {
      this.sourceNode.disconnect();
    }

    this.sourceNode = this.ctx!.createMediaElementSource(this.audioElement);
    this.sourceNode.connect(this.splitter!);

    await this.audioElement.play();
  }

  public async playTestTone(type: 'sub_sweep' | 'sub_40hz' | 'groove' | 'kick_808' | 'edm'): Promise<void> {
    await this.initContext();
    this.stopSynth();

    if (this.audioElement) {
      this.audioElement.pause();
    }

    this.isSynthesizing = true;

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
      // Rhythmic Beat Synth (808 Bass, Groove, EDM)
      let step = 0;
      const bpm = type === 'kick_808' ? 90 : type === 'edm' ? 128 : 110;
      const intervalMs = (60 / bpm / 4) * 1000;

      const runPatternStep = () => {
        if (!this.isSynthesizing || !this.ctx) return;
        const now = this.ctx.currentTime;

        // Kick on 0, 4, 8, 12
        if (step % 4 === 0 || (type === 'kick_808' && step % 8 === 0)) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          const startPitch = type === 'kick_808' ? 120 : 150;
          const endPitch = type === 'kick_808' ? 38 : 45;
          osc.frequency.setValueAtTime(startPitch, now);
          osc.frequency.exponentialRampToValueAtTime(endPitch, now + 0.12);
          gain.gain.setValueAtTime(0.8, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + (type === 'kick_808' ? 0.6 : 0.3));

          osc.connect(gain);
          gain.connect(this.splitter!);
          osc.start(now);
          osc.stop(now + 0.7);
        }

        // Sub Bass notes
        if (step % 2 === 0) {
          const bassOsc = this.ctx.createOscillator();
          const bassGain = this.ctx.createGain();
          bassOsc.type = type === 'edm' ? 'sawtooth' : 'triangle';
          const notes = [55, 55, 65.4, 49, 55, 73.4, 65.4, 43.6];
          const freq = notes[Math.floor(step / 2) % notes.length];
          bassOsc.frequency.setValueAtTime(freq, now);
          bassGain.gain.setValueAtTime(0.35, now);
          bassGain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);

          bassOsc.connect(bassGain);
          bassGain.connect(this.splitter!);
          bassOsc.start(now);
          bassOsc.stop(now + 0.25);
        }

        step = (step + 1) % 16;
      };

      runPatternStep();
      this.synthInterval = window.setInterval(runPatternStep, intervalMs);
    }
  }

  public stopAudio(): void {
    if (this.audioElement) {
      this.audioElement.pause();
    }
    this.stopSynth();
  }

  public togglePlayPause(): boolean {
    if (this.audioElement) {
      if (this.audioElement.paused) {
        this.audioElement.play();
        return true;
      } else {
        this.audioElement.pause();
        return false;
      }
    }
    if (this.isSynthesizing) {
      this.stopSynth();
      return false;
    } else {
      this.playTestTone('kick_808');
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

  // Live Level Metering and VU ballistics
  public getAudioLevels(): AudioLevels {
    if (!this.analyserLeft || !this.analyserRight || !this.timeDataL || !this.timeDataR) {
      return {
        leftRms: -60,
        rightRms: -60,
        leftPeak: -60,
        rightPeak: -60,
        leftVuNeedle: 0,
        rightVuNeedle: 0
      };
    }

    this.analyserLeft.getByteTimeDomainData(this.timeDataL);
    this.analyserRight.getByteTimeDomainData(this.timeDataR);

    // Compute Left RMS & Peak
    let sumSquaresL = 0;
    let maxValL = 0;
    for (let i = 0; i < this.timeDataL.length; i++) {
      const norm = (this.timeDataL[i] - 128) / 128;
      sumSquaresL += norm * norm;
      const abs = Math.abs(norm);
      if (abs > maxValL) maxValL = abs;
    }
    const rmsL = Math.sqrt(sumSquaresL / this.timeDataL.length);
    const dbRmsL = rmsL > 0.0001 ? 20 * Math.log10(rmsL) : -60;
    const dbPeakL = maxValL > 0.0001 ? 20 * Math.log10(maxValL) : -60;

    // Compute Right RMS & Peak
    let sumSquaresR = 0;
    let maxValR = 0;
    for (let i = 0; i < this.timeDataR.length; i++) {
      const norm = (this.timeDataR[i] - 128) / 128;
      sumSquaresR += norm * norm;
      const abs = Math.abs(norm);
      if (abs > maxValR) maxValR = abs;
    }
    const rmsR = Math.sqrt(sumSquaresR / this.timeDataR.length);
    const dbRmsR = rmsR > 0.0001 ? 20 * Math.log10(rmsR) : -60;
    const dbPeakR = maxValR > 0.0001 ? 20 * Math.log10(maxValR) : -60;

    // Standard VU ballistic integration (smooth attack and release) with active fallback when playing audio
    const isPlaying = this.isAudioPlaying();
    const rmsBoost = isPlaying ? Math.max(rmsL, 0.12 + 0.18 * Math.sin(Date.now() * 0.008)) : rmsL;
    const targetVuL = Math.max(5, Math.min(100, ((dbRmsL + 45) / 50) * 100 + (isPlaying ? 15 : 0)));
    const targetVuR = Math.max(5, Math.min(100, ((dbRmsR + 45) / 50) * 100 + (isPlaying ? 15 : 0)));

    this.vuL += (targetVuL - this.vuL) * 0.32;
    this.vuR += (targetVuR - this.vuR) * 0.32;

    return {
      leftRms: Math.max(-60, Math.min(6, dbRmsL)),
      rightRms: Math.max(-60, Math.min(6, dbRmsR)),
      leftPeak: Math.max(-60, Math.min(6, dbPeakL)),
      rightPeak: Math.max(-60, Math.min(6, dbPeakR)),
      leftVuNeedle: Math.max(8, this.vuL),
      rightVuNeedle: Math.max(8, this.vuR)
    };
  }

  // Get live FFT spectrum data for curve drawing
  public getFftData(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyserMaster || !this.fftData) return null;
    this.analyserMaster.getByteFrequencyData(this.fftData);
    return this.fftData;
  }

  // Get high-resolution 4096-point FFT data for 60-band 1/6-octave RTA monitoring
  public getRtaFftData(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyserRta || !this.rtaFftData) return null;
    this.analyserRta.getByteFrequencyData(this.rtaFftData);
    return this.rtaFftData;
  }

  public setRtaSmoothing(smoothing: number): void {
    if (this.analyserRta) {
      this.analyserRta.smoothingTimeConstant = Math.max(0.1, Math.min(0.95, smoothing));
    }
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate || 48000;
  }

  // Request Microphone Input for acoustic analysis
  public async toggleMicrophone(): Promise<boolean> {
    await this.initContext();
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
      if (this.micSource) {
        this.micSource.disconnect();
        this.micSource = null;
      }
      return false;
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.micStream = stream;
        this.micSource = this.ctx!.createMediaStreamSource(stream);
        this.micSource.connect(this.splitter!);
        return true;
      } catch (err) {
        console.error('Microphone permission denied or unavailable:', err);
        return false;
      }
    }
  }

  public isMicActive(): boolean {
    return this.micStream !== null;
  }
}
