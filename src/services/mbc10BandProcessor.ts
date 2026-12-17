import { MbcBandConfig, MbcBandMeter, DEFAULT_MBC_BANDS, cloneMbcBands } from '../types/mbc';

const LR4_Q = Math.SQRT1_2;
const BAND_COUNT = 10;
const CROSSOVER_COUNT = BAND_COUNT - 1;

interface CrossoverPair {
  low1: BiquadFilterNode;
  low2: BiquadFilterNode;
  high1: BiquadFilterNode;
  high2: BiquadFilterNode;
}

/**
 * True 10-band stereo MBC for audio that passes through this app's Web Audio graph.
 * Each band has its own DynamicsCompressorNode and real reduction meter.
 * Nine complementary LR4 crossover splits are used to form ten contiguous bands.
 */
export class Mbc10BandProcessor {
  public readonly input: GainNode;
  public readonly output: GainNode;

  private readonly crossovers: CrossoverPair[] = [];
  private readonly compressors: DynamicsCompressorNode[] = [];
  private readonly makeup: GainNode[] = [];
  private readonly sum: GainNode;
  private readonly dryGain: GainNode;
  private readonly wetGain: GainNode;
  private bands: MbcBandConfig[];
  private enabled = false;
  private sampleRate: number;

  constructor(context: AudioContext, initialBands: MbcBandConfig[] = DEFAULT_MBC_BANDS) {
    this.sampleRate = context.sampleRate;
    this.input = context.createGain();
    this.output = context.createGain();
    this.sum = context.createGain();
    this.dryGain = context.createGain();
    this.wetGain = context.createGain();
    this.dryGain.gain.value = 1;
    this.wetGain.gain.value = 0;
    this.input.connect(this.dryGain);
    this.dryGain.connect(this.output);
    this.wetGain.connect(this.output);
    this.sum.connect(this.wetGain);
    this.bands = cloneMbcBands(initialBands);

    let remaining: AudioNode = this.input;

    for (let index = 0; index < CROSSOVER_COUNT; index++) {
      const low1 = context.createBiquadFilter();
      const low2 = context.createBiquadFilter();
      const high1 = context.createBiquadFilter();
      const high2 = context.createBiquadFilter();

      low1.type = 'lowpass';
      low2.type = 'lowpass';
      high1.type = 'highpass';
      high2.type = 'highpass';

      for (const filter of [low1, low2, high1, high2]) {
        filter.Q.value = LR4_Q;
        filter.frequency.value = this.bands[index].cutoffHz;
      }

      remaining.connect(low1);
      low1.connect(low2);
      this.createBandPath(context, low2, index);

      remaining.connect(high1);
      high1.connect(high2);
      remaining = high2;

      this.crossovers.push({ low1, low2, high1, high2 });
    }

    this.createBandPath(context, remaining, BAND_COUNT - 1);
    this.setBands(this.bands);
    this.setEnabled(false);
  }

  private createBandPath(context: AudioContext, source: AudioNode, index: number): void {
    const compressor = context.createDynamicsCompressor();
    const makeup = context.createGain();

    compressor.channelCount = 2;
    compressor.channelCountMode = 'explicit';
    compressor.channelInterpretation = 'speakers';

    source.connect(compressor);
    compressor.connect(makeup);
    makeup.connect(this.sum);

    this.compressors[index] = compressor;
    this.makeup[index] = makeup;
  }

  public setBands(nextBands: MbcBandConfig[]): void {
    if (nextBands.length !== BAND_COUNT) {
      throw new Error('MBC requires exactly 10 independent band configurations');
    }

    const sorted = cloneMbcBands(nextBands);
    for (let index = 0; index < sorted.length; index++) {
      const band = sorted[index];
      if (!Number.isFinite(band.cutoffHz) || band.cutoffHz <= 0) {
        throw new Error(`Invalid MBC cutoff at band ${index + 1}`);
      }
      if (index > 0 && band.cutoffHz <= sorted[index - 1].cutoffHz) {
        throw new Error('MBC cutoff frequencies must be strictly increasing');
      }
      if (band.ratio < 1 || band.ratio > 20 ||
          band.thresholdDb < -80 || band.thresholdDb > 0 ||
          band.attackMs < 0.1 || band.attackMs > 500 ||
          band.releaseMs < 1 || band.releaseMs > 5000 ||
          band.kneeDb < 0 || band.kneeDb > 40 ||
          band.makeupGainDb < -24 || band.makeupGainDb > 24) {
        throw new Error(`MBC parameters out of range at band ${index + 1}`);
      }
    }

    const nyquist = this.sampleRate / 2;
    if (sorted.some((band) => band.cutoffHz >= nyquist)) {
      throw new Error(`MBC cutoff must be below Nyquist (${nyquist} Hz)`);
    }

    this.bands = sorted;
    this.crossovers.forEach((pair, index) => {
      const frequency = sorted[index].cutoffHz;
      for (const filter of [pair.low1, pair.low2, pair.high1, pair.high2]) {
        filter.frequency.setTargetAtTime(frequency, this.output.context.currentTime, 0.01);
      }
    });

    this.compressors.forEach((compressor, index) => {
      const band = sorted[index];
      compressor.threshold.setTargetAtTime(band.thresholdDb, this.output.context.currentTime, 0.01);
      compressor.ratio.setTargetAtTime(
        this.enabled && band.enabled ? band.ratio : 1,
        this.output.context.currentTime,
        0.01
      );
      compressor.knee.setTargetAtTime(band.kneeDb, this.output.context.currentTime, 0.01);
      compressor.attack.setTargetAtTime(band.attackMs / 1000, this.output.context.currentTime, 0.01);
      compressor.release.setTargetAtTime(band.releaseMs / 1000, this.output.context.currentTime, 0.01);
      this.makeup[index].gain.setTargetAtTime(
        this.enabled && band.enabled ? Math.pow(10, band.makeupGainDb / 20) : 1,
        this.output.context.currentTime,
        0.01
      );
    });
  }

  public updateBand(index: number, patch: Partial<MbcBandConfig>): MbcBandConfig[] {
    if (index < 0 || index >= BAND_COUNT) throw new Error('Invalid MBC band index');
    const next = this.bands.map((band, i) => i === index ? { ...band, ...patch } : band);
    this.setBands(next);
    return this.getBands();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const now = this.output.context.currentTime;
    this.dryGain.gain.setTargetAtTime(enabled ? 0 : 1, now, 0.01);
    this.wetGain.gain.setTargetAtTime(enabled ? 1 : 0, now, 0.01);
    this.compressors.forEach((compressor, index) => {
      const band = this.bands[index];
      compressor.ratio.setTargetAtTime(
        enabled && band.enabled ? band.ratio : 1,
        now,
        0.01
      );
      this.makeup[index].gain.setTargetAtTime(
        enabled && band.enabled ? Math.pow(10, band.makeupGainDb / 20) : 1,
        now,
        0.01
      );
    });
  }

  public getBands(): MbcBandConfig[] {
    return cloneMbcBands(this.bands);
  }

  /** Actual per-band DynamicsCompressorNode.reduction readings in dB. */
  public getMeters(): MbcBandMeter[] {
    return this.compressors.map((compressor) => ({
      gainReductionDb: Number(compressor.reduction)
    }));
  }

  public getCrossoverFrequencies(): number[] {
    return this.bands.slice(0, CROSSOVER_COUNT).map((band) => band.cutoffHz);
  }

  /**
   * Offline transfer-function check of the LR4 network.
   * This checks the software crossover only; it cannot validate the physical
   * phase response of a Bluetooth speaker, DAC, amplifier, or loudspeaker.
   */
  public async validateCrossover(): Promise<{
    passed: boolean;
    magnitudePassed: boolean;
    phasePassed: boolean;
    maxMagnitudeErrorDb: number;
    maxAdjacentPhaseErrorDeg: number;
    sampleRate: number;
    devicePhaseVerified: false;
  }> {
    const length = 16384;
    const offline = new OfflineAudioContext(BAND_COUNT, length, this.sampleRate);
    const impulse = offline.createBuffer(1, length, this.sampleRate);
    impulse.getChannelData(0)[0] = 1;
    const source = offline.createBufferSource();
    source.buffer = impulse;

    const merger = offline.createChannelMerger(BAND_COUNT);
    let remaining: AudioNode = source;
    const bandPaths: AudioNode[] = [];

    for (let index = 0; index < CROSSOVER_COUNT; index++) {
      const frequency = this.bands[index].cutoffHz;
      const low1 = offline.createBiquadFilter();
      const low2 = offline.createBiquadFilter();
      const high1 = offline.createBiquadFilter();
      const high2 = offline.createBiquadFilter();
      low1.type = low2.type = 'lowpass';
      high1.type = high2.type = 'highpass';
      for (const filter of [low1, low2, high1, high2]) {
        filter.frequency.value = frequency;
        filter.Q.value = LR4_Q;
      }
      remaining.connect(low1);
      low1.connect(low2);
      bandPaths.push(low2);
      remaining.connect(high1);
      high1.connect(high2);
      remaining = high2;
    }
    bandPaths.push(remaining);

    bandPaths.forEach((path, index) => path.connect(merger, 0, index));
    merger.connect(offline.destination);
    source.start(0);

    const rendered = await offline.startRendering();
    let maxMagnitudeErrorDb = 0;
    let maxAdjacentPhaseErrorDeg = 0;

    for (let index = 0; index < CROSSOVER_COUNT; index++) {
      const frequency = this.bands[index].cutoffHz;
      const bandA = this.complexResponse(rendered.getChannelData(index), frequency);
      const bandB = this.complexResponse(rendered.getChannelData(index + 1), frequency);
      const sum = bandPaths.reduce((total, _path, bandIndex) => {
        const response = this.complexResponse(rendered.getChannelData(bandIndex), frequency);
        return { re: total.re + response.re, im: total.im + response.im };
      }, { re: 0, im: 0 });
      const magnitudeDb = 20 * Math.log10(Math.max(1e-9, Math.hypot(sum.re, sum.im)));
      maxMagnitudeErrorDb = Math.max(maxMagnitudeErrorDb, Math.abs(magnitudeDb));

      const phaseA = Math.atan2(bandA.im, bandA.re);
      const phaseB = Math.atan2(bandB.im, bandB.re);
      let phaseDelta = Math.abs(phaseA - phaseB) * 180 / Math.PI;
      if (phaseDelta > 180) phaseDelta = 360 - phaseDelta;
      maxAdjacentPhaseErrorDeg = Math.max(maxAdjacentPhaseErrorDeg, phaseDelta);
    }

    const magnitudePassed = maxMagnitudeErrorDb <= 1.5;
    const phasePassed = maxAdjacentPhaseErrorDeg <= 20;
    return {
      passed: magnitudePassed && phasePassed,
      magnitudePassed,
      phasePassed,
      maxMagnitudeErrorDb: Number(maxMagnitudeErrorDb.toFixed(2)),
      maxAdjacentPhaseErrorDeg: Number(maxAdjacentPhaseErrorDeg.toFixed(2)),
      sampleRate: this.sampleRate,
      devicePhaseVerified: false
    };
  }

  private complexResponse(
    samples: Float32Array,
    frequency: number
  ): { re: number; im: number } {
    let re = 0;
    let im = 0;
    const omega = 2 * Math.PI * frequency / this.sampleRate;
    for (let index = 0; index < samples.length; index++) {
      const angle = omega * index;
      re += samples[index] * Math.cos(angle);
      im -= samples[index] * Math.sin(angle);
    }
    return { re, im };
  }
}
