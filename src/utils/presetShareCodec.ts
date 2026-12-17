import { AudioPreset, FilterType, ParametricPoint, PresetCategory } from '../types/dsp';
import type { MbcBandConfig } from '../types/mbc';
import { DEFAULT_MBC_BANDS } from '../types/mbc';

export interface CurrentDspSnapshotInput {
  name: string;
  category: PresetCategory;
  linkLR: boolean;
  bandsL: number[];
  bandsR: number[];
  paramPoints: ParametricPoint[];
  mixer: {
    lowDb: number;
    midDb: number;
    highDb: number;
    bassBoostPct: number;
    subsonicHz: number;
    subBassDb: number;
    limiterEnabled: boolean;
  };
  dynamics: {
    mbcEnabled: boolean;
    thresholdDb: number;
    ratio: number;
    kneeDb: number;
    attackMs: number;
    releaseMs?: number;
    bands?: MbcBandConfig[];
  };
  spatial: {
    enabled: boolean;
    widthPct: number;
  };
  crossoverFreq?: number;
  lVol?: number;
  rVol?: number;
}

export interface DecodedDspConfig {
  preset: AudioPreset;
  bandsR?: number[];
  crossoverFreq?: number;
  lVol?: number;
  rVol?: number;
}

const FILTER_TYPES: FilterType[] = ['BELL', 'LOW SHELF', 'HIGH SHELF', 'HPF', 'LPF'];

interface CompactPayloadV1 {
  v: 1 | 2;
  n: string;
  c: PresetCategory;
  lr: 0 | 1;
  b: number[];
  br?: number[];
  p: [number, number, number, number, number, 0 | 1][];
  m: [number, number, number, number, number, number, 0 | 1];
  d: [0 | 1, number, number, number, number];
  mb?: [0 | 1, number, number, number, number, number, number, number][];
  s: [0 | 1, number];
  x?: [number, number, number];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildPresetFromSnapshot(input: CurrentDspSnapshotInput): AudioPreset {
  const bandsL = Array.from({ length: 30 }, (_, i) => clamp(round1(input.bandsL[i] ?? 0), -12, 12));
  return {
    id: `qr_${Date.now()}`,
    name: input.name.trim() || 'TK EQ Master DSP Config',
    category: input.category,
    description: 'Shared via TK EQ Master QR Configuration',
    isFactory: false,
    linkLR: input.linkLR,
    eq30Bands: bandsL,
    parametricPoints: input.paramPoints.map((pt) => ({
      ...pt,
      freq: Math.round(clamp(pt.freq, 10, 20000)),
      gain: clamp(round1(pt.gain), -20, 20),
      q: clamp(Math.round(pt.q * 100) / 100, 0.1, 10)
    })),
    mixer: {
      lowDb: round1(input.mixer.lowDb),
      midDb: round1(input.mixer.midDb),
      highDb: round1(input.mixer.highDb),
      bassBoostPct: Math.round(input.mixer.bassBoostPct),
      subsonicHz: Math.round(input.mixer.subsonicHz),
      subBassDb: round1(input.mixer.subBassDb),
      limiterEnabled: input.mixer.limiterEnabled
    },
    dynamics: {
      mbcEnabled: input.dynamics.mbcEnabled,
      thresholdDb: round1(input.dynamics.thresholdDb),
      ratio: round1(input.dynamics.ratio),
      kneeDb: round1(input.dynamics.kneeDb),
      attackMs: Math.round(input.dynamics.attackMs),
      releaseMs: Math.round(input.dynamics.releaseMs ?? 150),
      bands: input.dynamics.bands?.map((band) => ({ ...band }))
    },
    spatial: {
      enabled: input.spatial.enabled,
      widthPct: Math.round(input.spatial.widthPct)
    }
  };
}

export function encodeCompactToken(input: CurrentDspSnapshotInput): string {
  const bandsL = Array.from({ length: 30 }, (_, i) => clamp(round1(input.bandsL[i] ?? 0), -12, 12));
  const bandsR = Array.from({ length: 30 }, (_, i) => clamp(round1(input.bandsR[i] ?? 0), -12, 12));
  const channelsDiffer = !input.linkLR && bandsR.some((v, idx) => v !== bandsL[idx]);

  const payload: CompactPayloadV1 = {
    v: input.dynamics.bands?.length === 10 ? 2 : 1,
    n: (input.name || 'TK EQ Master Setup').slice(0, 48),
    c: input.category,
    lr: input.linkLR ? 1 : 0,
    b: bandsL,
    ...(channelsDiffer ? { br: bandsR } : {}),
    p: input.paramPoints.slice(0, 8).map((pt) => [
      pt.id,
      Math.round(clamp(pt.freq, 10, 20000)),
      clamp(round1(pt.gain), -20, 20),
      clamp(Math.round(pt.q * 100) / 100, 0.1, 10),
      Math.max(0, FILTER_TYPES.indexOf(pt.type)),
      pt.enabled ? 1 : 0
    ]),
    m: [
      round1(input.mixer.lowDb),
      round1(input.mixer.midDb),
      round1(input.mixer.highDb),
      Math.round(input.mixer.bassBoostPct),
      Math.round(input.mixer.subsonicHz),
      round1(input.mixer.subBassDb),
      input.mixer.limiterEnabled ? 1 : 0
    ],
    d: [
      input.dynamics.mbcEnabled ? 1 : 0,
      round1(input.dynamics.thresholdDb),
      round1(input.dynamics.ratio),
      round1(input.dynamics.kneeDb),
      Math.round(input.dynamics.attackMs)
    ],
    s: [input.spatial.enabled ? 1 : 0, Math.round(input.spatial.widthPct)],
    ...(input.dynamics.bands?.length === 10 ? {
      mb: input.dynamics.bands.map((band) => [
        band.enabled ? 1 : 0,
        Math.round(band.cutoffHz),
        round1(band.thresholdDb),
        round1(band.ratio),
        round1(band.kneeDb),
        round1(band.attackMs),
        round1(band.releaseMs),
        round1(band.makeupGainDb)
      ])
    } : {}),
    ...(input.crossoverFreq !== undefined || input.lVol !== undefined || input.rVol !== undefined
      ? {
          x: [
            Math.round(input.crossoverFreq ?? 120),
            round1(input.lVol ?? 0),
            round1(input.rVol ?? 0)
          ]
        }
      : {})
  };

  return toBase64Url(JSON.stringify(payload));
}

export function encodeShareUrl(input: CurrentDspSnapshotInput): string {
  const token = encodeCompactToken(input);
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${window.location.pathname}#m360=${token}`;
  }
  return `#m360=${token}`;
}

export function encodeShareJson(input: CurrentDspSnapshotInput): string {
  const preset = buildPresetFromSnapshot(input);
  return JSON.stringify(
    {
      app: 'TK EQ Master',
      version: 1,
      linkLR: input.linkLR,
      bandsR: input.linkLR ? undefined : input.bandsR.map((v) => clamp(round1(v), -12, 12)),
      crossoverFreq: input.crossoverFreq,
      lVol: input.lVol,
      rVol: input.rVol,
      preset
    },
    null,
    2
  );
}

export function decodeSharedDspInput(rawInput: string): DecodedDspConfig | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // 1. Check for #m360= or ?m360= token inside a URL or raw hash string
  const hashMatch = trimmed.match(/(?:#|\?|&)m360=([A-Za-z0-9_-]+)/);
  const directToken = trimmed.startsWith('m360=') ? trimmed.slice(5) : null;
  const token = hashMatch?.[1] || directToken;

  if (token) {
    try {
      const jsonStr = fromBase64Url(token);
      const parsed = JSON.parse(jsonStr);
      if (parsed && (parsed.v === 1 || parsed.v === 2) && Array.isArray(parsed.b)) {
        const c = parsed as CompactPayloadV1;
        const bandsL = Array.from({ length: 30 }, (_, i) => clamp(Number(c.b[i] ?? 0), -12, 12));
        const bandsR = Array.isArray(c.br)
          ? Array.from({ length: 30 }, (_, i) => clamp(Number(c.br![i] ?? 0), -12, 12))
          : undefined;

        const importedMbcBands: MbcBandConfig[] | undefined =
          Array.isArray(c.mb) && c.mb.length === 10
            ? c.mb.map((tuple, index) => ({
                ...DEFAULT_MBC_BANDS[index],
                enabled: tuple[0] === 1,
                cutoffHz: clamp(Number(tuple[1]), 20, 22000),
                thresholdDb: clamp(Number(tuple[2]), -80, 0),
                ratio: clamp(Number(tuple[3]), 1, 20),
                kneeDb: clamp(Number(tuple[4]), 0, 40),
                attackMs: clamp(Number(tuple[5]), 0.1, 500),
                releaseMs: clamp(Number(tuple[6]), 1, 5000),
                makeupGainDb: clamp(Number(tuple[7]), -24, 24)
              }))
            : undefined;

        const paramPoints: ParametricPoint[] = Array.isArray(c.p)
          ? c.p.map((tuple, idx) => ({
              id: Number(tuple[0] ?? idx + 1),
              freq: clamp(Number(tuple[1] ?? 1000), 10, 20000),
              gain: clamp(Number(tuple[2] ?? 0), -20, 20),
              q: clamp(Number(tuple[3] ?? 1), 0.1, 10),
              type: FILTER_TYPES[Number(tuple[4] ?? 0)] || 'BELL',
              enabled: tuple[5] !== 0
            }))
          : [];

        const preset: AudioPreset = {
          id: `qr_${Date.now()}`,
          name: typeof c.n === 'string' && c.n.trim() ? c.n.trim() : 'QR Imported Preset',
          category:
            c.c === 'Bluetooth' ||
            c.c === 'Outdoor' ||
            c.c === 'Live' ||
            c.c === 'General' ||
            c.c === 'CarAudio'
              ? c.c
              : 'General',
          description: 'Imported from TK EQ Master QR Code',
          isFactory: false,
          linkLR: c.lr !== 0,
          eq30Bands: bandsL,
          ...(paramPoints.length > 0 ? { parametricPoints: paramPoints } : {}),
          mixer: {
            lowDb: clamp(Number(c.m?.[0] ?? 0), -12, 12),
            midDb: clamp(Number(c.m?.[1] ?? 0), -12, 12),
            highDb: clamp(Number(c.m?.[2] ?? 0), -12, 12),
            bassBoostPct: clamp(Number(c.m?.[3] ?? 0), 0, 100),
            subsonicHz: clamp(Number(c.m?.[4] ?? 20), 15, 50),
            subBassDb: clamp(Number(c.m?.[5] ?? 0), 0, 15),
            limiterEnabled: c.m?.[6] !== 0
          },
          dynamics: {
            mbcEnabled: c.d?.[0] === 1,
            thresholdDb: clamp(Number(c.d?.[1] ?? -18), -40, 0),
            ratio: clamp(Number(c.d?.[2] ?? 2), 1, 20),
            kneeDb: clamp(Number(c.d?.[3] ?? 6), 0, 12),
            attackMs: clamp(Number(c.d?.[4] ?? 30), 1, 100),
            ...(importedMbcBands ? { bands: importedMbcBands } : {})
          },
          spatial: {
            enabled: c.s?.[0] === 1,
            widthPct: clamp(Number(c.s?.[1] ?? 0), 0, 100)
          }
        };

        return {
          preset,
          bandsR,
          crossoverFreq: c.x ? clamp(Number(c.x[0] ?? 120), 30, 500) : undefined,
          lVol: c.x ? clamp(Number(c.x[1] ?? 0), -18, 6) : undefined,
          rVol: c.x ? clamp(Number(c.x[2] ?? 0), -18, 6) : undefined
        };
      }
    } catch {
      return null;
    }
  }

  // 2. Try standard JSON formula format
  try {
    const parsed = JSON.parse(trimmed);
    const data: AudioPreset = parsed.preset || parsed;
    if (data && Array.isArray(data.eq30Bands)) {
      const bandsL = Array.from({ length: 30 }, (_, i) => clamp(Number(data.eq30Bands[i] ?? 0), -12, 12));
      const bandsR = Array.isArray(parsed.bandsR)
        ? Array.from({ length: 30 }, (_, i) => clamp(Number(parsed.bandsR[i] ?? 0), -12, 12))
        : undefined;

      return {
        preset: {
          ...data,
          id: `imported_${Date.now()}`,
          name: data.name || 'Imported Preset',
          category: data.category || 'General',
          description: data.description || 'Imported from JSON formula',
          isFactory: false,
          linkLR: parsed.linkLR ?? data.linkLR ?? true,
          eq30Bands: bandsL
        },
        bandsR,
        crossoverFreq: typeof parsed.crossoverFreq === 'number' ? parsed.crossoverFreq : undefined,
        lVol: typeof parsed.lVol === 'number' ? parsed.lVol : undefined,
        rVol: typeof parsed.rVol === 'number' ? parsed.rVol : undefined
      };
    }
  } catch {
    return null;
  }

  return null;
}
