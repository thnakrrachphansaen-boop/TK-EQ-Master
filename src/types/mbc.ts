export type MbcProcessorMode = 'APP_DSP' | 'NATIVE_SESSION_0';

export interface MbcBandConfig {
  id: string;
  label: string;
  enabled: boolean;
  cutoffHz: number;
  thresholdDb: number;
  ratio: number;
  kneeDb: number;
  attackMs: number;
  releaseMs: number;
  makeupGainDb: number;
}

export interface MbcBandMeter {
  gainReductionDb: number;
}

export const DEFAULT_MBC_BANDS: MbcBandConfig[] = [
  ['SUB', 60],
  ['BASS', 120],
  ['LOW MID', 250],
  ['MID', 500],
  ['UPPER MID', 1000],
  ['PRESENCE', 2000],
  ['BRILLIANCE', 4000],
  ['TREBLE', 8000],
  ['AIR', 12000],
  ['TOP', 20000]
].map(([label, cutoff], index) => ({
  id: `mbc-${index + 1}`,
  label: String(label),
  enabled: true,
  cutoffHz: Number(cutoff),
  thresholdDb: -18,
  ratio: 3,
  kneeDb: 6,
  attackMs: 20,
  releaseMs: 150,
  makeupGainDb: 0
}));

export function cloneMbcBands(bands: MbcBandConfig[] = DEFAULT_MBC_BANDS): MbcBandConfig[] {
  return bands.map((band) => ({ ...band }));
}
