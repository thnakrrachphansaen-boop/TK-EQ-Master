export type RtaWeighting = 'FLAT' | 'A-WT' | 'C-WT';
export type RtaSpeed = 'FAST' | 'MED' | 'SLOW';
export type RtaRenderMode = 'BARS' | 'CURVE' | 'HYBRID';

export interface RtaBandSpec {
  index: number;
  centerHz: number;
  lowHz: number;
  highHz: number;
  label: string;
}

export const RTA_BAND_COUNT = 60;
const MIN_FREQ = 20;
const MAX_FREQ = 20000;

export function formatFreqHz(hz: number): string {
  if (hz >= 1000) {
    const k = hz / 1000;
    return k >= 10 ? `${k.toFixed(0)}k` : `${k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return hz < 100 ? `${Math.round(hz * 10) / 10}` : `${Math.round(hz)}`;
}

// Precompute 60 logarithmically spaced 1/6-octave bands from 20 Hz to 20 kHz
export const RTA_60_BANDS: RtaBandSpec[] = Array.from({ length: RTA_BAND_COUNT }, (_, i) => {
  const ratio = Math.pow(MAX_FREQ / MIN_FREQ, 1 / (RTA_BAND_COUNT - 1));
  const centerHz = MIN_FREQ * Math.pow(ratio, i);
  const halfStep = Math.sqrt(ratio);
  return {
    index: i,
    centerHz,
    lowHz: centerHz / halfStep,
    highHz: centerHz * halfStep,
    label: formatFreqHz(centerHz)
  };
});

// Acoustic A-weighting and C-weighting dB offset curves (IEC 61672-1 approximation)
export function getWeightingOffsetDb(freqHz: number, weighting: RtaWeighting): number {
  if (weighting === 'FLAT') return 0;

  const f2 = freqHz * freqHz;
  const c1 = 12194 * 12194;
  const c2 = 20.6 * 20.6;

  if (weighting === 'C-WT') {
    const rc = (c1 * f2) / ((f2 + c2) * (f2 + c1));
    const db = 20 * Math.log10(Math.max(1e-6, rc)) + 0.06;
    return Math.max(-24, Math.min(4, db));
  }

  // A-weighting
  const c3 = 107.7 * 107.7;
  const c4 = 737.9 * 737.9;
  const ra =
    (c1 * f2 * f2) /
    ((f2 + c2) * Math.sqrt((f2 + c3) * (f2 + c4)) * (f2 + c1));
  const db = 20 * Math.log10(Math.max(1e-6, ra)) + 2.0;
  return Math.max(-45, Math.min(4, db));
}

/**
 * Computes 60 normalized band levels (0..100%) from live FFT byte data.
 * Uses fractional-bin interpolation in low frequencies and RMS/peak energy integration
 * in high frequencies so every 1/6-octave band tracks cleanly from 20 Hz to 20 kHz.
 */
export function computeRta60Bands(
  fftData: Uint8Array<ArrayBuffer> | null,
  sampleRate: number,
  weighting: RtaWeighting,
  masterDspOn: boolean,
  idlePhase: number
): Float32Array {
  const bands = new Float32Array(RTA_BAND_COUNT);

  if (!fftData || fftData.length === 0) {
    // Gentle acoustic noise-floor trace when AudioContext is not yet started
    for (let i = 0; i < RTA_BAND_COUNT; i++) {
      const wave = masterDspOn
        ? 4 + 3 * Math.sin(idlePhase * 0.06 + i * 0.25) + 1.5 * Math.cos(idlePhase * 0.03 - i * 0.12)
        : 1.5;
      bands[i] = Math.max(0, Math.min(100, wave));
    }
    return bands;
  }

  const nyquist = sampleRate / 2;
  const binCount = fftData.length;
  const binHz = nyquist / binCount;

  let maxRaw = 0;

  for (let i = 0; i < RTA_BAND_COUNT; i++) {
    const spec = RTA_60_BANDS[i];
    const startBinExact = spec.lowHz / binHz;
    const endBinExact = spec.highHz / binHz;

    let energy = 0;
    if (endBinExact - startBinExact < 1.0) {
      // Sub-bin interpolation for ultra-low frequency bands (20-80 Hz)
      const centerBinExact = spec.centerHz / binHz;
      const b0 = Math.max(0, Math.min(binCount - 1, Math.floor(centerBinExact)));
      const b1 = Math.max(0, Math.min(binCount - 1, b0 + 1));
      const frac = Math.max(0, Math.min(1, centerBinExact - b0));
      energy = fftData[b0] * (1 - frac) + fftData[b1] * frac;
    } else {
      const bStart = Math.max(0, Math.floor(startBinExact));
      const bEnd = Math.min(binCount - 1, Math.ceil(endBinExact));
      let sumSq = 0;
      let peak = 0;
      let count = 0;
      for (let b = bStart; b <= bEnd; b++) {
        const v = fftData[b];
        sumSq += v * v;
        if (v > peak) peak = v;
        count++;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      // Blend RMS and peak for responsive live acoustic monitoring
      energy = rms * 0.55 + peak * 0.45;
    }

    if (energy > maxRaw) maxRaw = energy;

    let pct = (energy / 255) * 100;
    if (weighting !== 'FLAT' && pct > 0.5) {
      const offsetDb = getWeightingOffsetDb(spec.centerHz, weighting);
      // Map 84 dB dynamic range (-90..-6 dBFS) to percentage offset
      pct = Math.max(0, pct + (offsetDb / 84) * 100);
    }

    bands[i] = Math.max(0, Math.min(100, pct));
  }

  // If audio engine is initialized but silent (0 signal), provide subtle live-ready floor shimmer
  if (maxRaw < 1.5 && masterDspOn) {
    for (let i = 0; i < RTA_BAND_COUNT; i++) {
      bands[i] = Math.max(1.5, 4 + 2.5 * Math.sin(idlePhase * 0.06 + i * 0.25));
    }
  }

  return bands;
}
