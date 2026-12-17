import { DEFAULT_MBC_BANDS, cloneMbcBands, type MbcBandConfig } from './mbc';

export type ConsoleTab =
  | 'MIXER'
  | 'EQ 30'
  | 'PARAM'
  | 'CONSOLE'
  | 'PRESETS'
  | 'FX / DSP'
  | 'DYNAMICS'
  | 'SPATIAL'
  | 'VU / SIGNAL'
  | 'XOVER'
  | 'SUB LAB'
  | 'ROUTING';

export type AbCompareMode = 'A' | 'B';

export type PresetCategory = 'Bluetooth' | 'Outdoor' | 'Live' | 'General' | 'CarAudio';

export type RtaColorPaletteId =
  | 'CLASSIC'
  | 'ICE'
  | 'EMBER'
  | 'AURORA'
  | 'VIOLET'
  | 'AMBER'
  | 'NEON'
  | 'FIRE'
  | 'SILVER'
  | 'PRISM';

export type RtaVisualStyleId = 'LENS' | 'DOT' | 'SLIT' | 'TWIN';

export interface ConsoleTuningState {
  bandsL: number[];
  bandsR: number[];
  lVol: number;
  rVol: number;
  linkLR: boolean;
  paramPoints: ParametricPoint[];
  mbcEnabled: boolean;
  mbcBands?: MbcBandConfig[];
  limiterEnabled: boolean;
  crossoverFreq: number;
  subsonicFreq: number;
  bassBoostEnabled: boolean;
  bassBoostGain: number;
  bassBoostFreq: number;
  subBassDb: number;
  lowTrimDb: number;
  midTrimDb: number;
  highTrimDb: number;
  stereoWidth: number;
  superDspOn?: boolean;
  micLevelDb?: number;
  fxMixPct?: number;
  channelSends?: Record<string, number>;
  channelMutes?: Record<string, boolean>;
}

export type BandMode =
  | 'EQ 5'
  | 'EQ 10'
  | 'EQ 15'
  | 'EQ 30'
  | 'EQ 31'
  | 'EQ 35'
  | 'EQ 45'
  | 'EQ 60'
  | 'EQ 100';

export type FilterType = 'BELL' | 'LOW SHELF' | 'HIGH SHELF' | 'HPF' | 'LPF';

export interface ParametricPoint {
  id: number;
  freq: number; // Hz (10 to 20000)
  gain: number; // dB (-20 to +20)
  q: number; // 0.1 to 10.0
  type: FilterType;
  enabled: boolean;
}

export interface DynamicsBand {
  id: string;
  name: string;
  freqRange: string;
  threshold: number; // -40 to 0 dBFS
  ratio: number; // 1.0 to 20.0
  knee: number; // 0 to 12 dB
  attack: number; // 1 to 100 ms
  release: number; // 10 to 500 ms
  gain: number; // -12 to +12 dB
  enabled: boolean;
}

export interface SubBassLevels {
  leftRmsDb: number; // 25–80 Hz filtered L channel RMS in dBFS
  rightRmsDb: number; // 25–80 Hz filtered R channel RMS in dBFS
  leftPeakDb: number; // sample peak in dBFS
  rightPeakDb: number;
  leftNeedle: number; // 0–100 mapped from -20 to +3 dBFS
  rightNeedle: number;
  leftPeakLed: boolean; // true at or above 0 dBFS
  rightPeakLed: boolean;
}

export interface AudioLevels {
  leftRms: number; // -60 to +6 dB
  rightRms: number;
  leftPeak: number;
  rightPeak: number;
  leftVuNeedle: number; // 0 to 100% position
  rightVuNeedle: number;
  subLeftRms?: number; // 25Hz-80Hz L channel RMS dB
  subRightRms?: number; // 25Hz-80Hz R channel RMS dB
  subLeftVuNeedle?: number; // 25Hz-80Hz L SUB VU 0-100%
  subRightVuNeedle?: number; // 25Hz-80Hz R SUB VU 0-100%
}

export type AudioContextHealthState =
  | 'uninitialized'
  | 'running'
  | 'suspended'
  | 'closed'
  | 'interrupted';

export type AudioHealthOverallStatus = 'optimal' | 'standby' | 'attention';

export type AudioSourceKind =
  | 'none'
  | 'file'
  | 'test_beat'
  | 'microphone'
  | 'line_in'
  | 'system_capture';

export type SystemCaptureStatus =
  | 'idle'
  | 'starting'
  | 'active'
  | 'restricted_browser'
  | 'blocked_by_app'
  | 'permission_denied'
  | 'error';

export interface InputMeterLevels {
  leftPeakDb: number;
  rightPeakDb: number;
  leftRmsDb: number;
  rightRmsDb: number;
  clipping: boolean;
  active: boolean;
}

export type AudioHealthIssueCode =
  | 'context_uninitialized'
  | 'context_suspended'
  | 'context_interrupted'
  | 'context_closed'
  | 'mic_permission_denied'
  | 'playback_error'
  | 'limiter_active'
  | 'clipping_detected'
  | 'dsp_bypassed';

export interface AudioHealthDiagnostics {
  overallStatus: AudioHealthOverallStatus;
  contextState: AudioContextHealthState;
  sampleRate: number;
  baseLatencyMs: number | null;
  outputLatencyMs: number | null;
  channelCount: number;
  maxChannelCount: number;
  activeSource: AudioSourceKind;
  systemCaptureStatus: SystemCaptureStatus;
  dspGraphConnected: boolean;
  dspNodeCount: number;
  masterDspOn: boolean;
  abCompareMode: AbCompareMode;
  limiterActive: boolean;
  limiterReductionDb: number;
  compressorReductionDb: number;
  clippingDetected: boolean;
  peakHeadroomDb: number;
  issues: AudioHealthIssueCode[];
  checkedAt: number;
}

export interface NowPlayingTrack {
  title: string;
  artist: string;
  album: string;
  sourceApp: string; // e.g. "Spotify", "Apple Music", "YouTube Music", "Mixer-360 Native"
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  sampleRate: number;
  bitDepth: number;
  channels: number;
}

export interface AudioPreset {
  id: string;
  name: string;
  category: PresetCategory;
  description: string;
  isFactory?: boolean;
  linkLR: boolean;
  /** ค่า EQ 30 แบนด์ (หน่วย dB, ช่วง -12 ถึง +12 dB) เรียงจาก 25Hz ถึง 20kHz */
  eq30Bands: number[];
  parametricPoints?: ParametricPoint[];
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
  fx?: {
    enabled: boolean;
    virtualizerEnabled?: boolean;
    preset: 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR' | 'CUSTOM';
    reverbTime: number;
    echoDelayMs: number;
    echoFeedbackPct: number;
    fxMixPct: number;
  };
}

export const EQ_30_FREQUENCIES = [
  '25Hz', '31.5Hz', '40Hz', '50Hz', '63Hz', '80Hz', '100Hz', '125Hz', '160Hz', '200Hz',
  '250Hz', '315Hz', '400Hz', '500Hz', '630Hz', '800Hz', '1kHz', '1.25kHz', '1.6kHz', '2kHz',
  '2.5kHz', '3.15kHz', '4kHz', '5kHz', '6.3kHz', '8kHz', '10kHz', '12.5kHz', '16kHz', '20kHz'
];

export const DEFAULT_PARAM_POINTS: ParametricPoint[] = [
  { id: 1, freq: 80, gain: 0, q: 0.9, type: 'BELL', enabled: true },
  { id: 2, freq: 250, gain: 0, q: 1.1, type: 'BELL', enabled: true },
  { id: 3, freq: 800, gain: 0, q: 1.2, type: 'BELL', enabled: true },
  { id: 4, freq: 2500, gain: 0, q: 1.2, type: 'BELL', enabled: true },
  { id: 5, freq: 8000, gain: 0, q: 1.0, type: 'BELL', enabled: true },
  { id: 6, freq: 16000, gain: 0, q: 0.8, type: 'BELL', enabled: true }
];


/**
 * Additional factory DSP profiles. EQ curves are interpolated from ten musical
 * anchor points; every profile also owns ten distinct MBC compressor settings.
 * The values are intentionally conservative to preserve headroom on mobile audio.
 */
type ProPresetProfile = {
  id: string;
  name: string;
  category: PresetCategory;
  description: string;
  eq: number[];
  threshold: number;
  ratio: number;
  attack: number;
  release: number;
  makeup: number;
  lowDb: number;
  midDb: number;
  highDb: number;
  bassBoostPct: number;
  subBassDb: number;
  widthPct: number;
  fxMixPct: number;
};

const PRO_PRESET_PROFILES: ProPresetProfile[] = [
  { id: 'pro-edm-ultra-bass', name: 'EDM ULTRA BASS', category: 'Bluetooth', description: 'เบสลึกและแรงปะทะ คุมไดนามิกย่านต่ำแยกจากเสียงร้อง', eq: [3.5, 4.5, 2.5, 0.5, -1.0, 0.5, 2.0, 3.0, 2.0, 1.0], threshold: -16, ratio: 3.2, attack: 18, release: 145, makeup: 0.5, lowDb: 1.5, midDb: 0.3, highDb: 0.8, bassBoostPct: 18, subBassDb: 2.0, widthPct: 12, fxMixPct: 0 },
  { id: 'pro-hifi-pure', name: 'HI-FI PURE', category: 'General', description: 'สมดุลและโปร่ง เน้นความเที่ยงตรงโดยไม่เร่งเอฟเฟกต์', eq: [0, 0.2, 0.1, 0, 0, 0.2, 0.3, 0.2, 0.1, 0], threshold: -22, ratio: 1.55, attack: 32, release: 220, makeup: 0, lowDb: 0, midDb: 0, highDb: 0, bassBoostPct: 0, subBassDb: 0, widthPct: 4, fxMixPct: 0 },
  { id: 'pro-sweet-vocal', name: 'SWEET VOCAL', category: 'Live', description: 'ย่านเสียงร้องอิ่มหวาน ลดความขุ่นและเพิ่มความชัดอย่างนุ่มนวล', eq: [-1, 0, -1.5, -1, 0.5, 2.0, 2.5, 1.5, 1.2, 0.8], threshold: -19, ratio: 2.0, attack: 24, release: 180, makeup: 0.3, lowDb: 0, midDb: 1.0, highDb: 1.0, bassBoostPct: 0, subBassDb: 0, widthPct: 8, fxMixPct: 8 },
  { id: 'pro-rock-power', name: 'ROCK POWER', category: 'Live', description: 'กลองและกีตาร์มีแรงปะทะ เสียงกลางชัดและคุมพีค', eq: [2.5, 2.0, 0.5, -1.5, -0.5, 1.5, 3.0, 2.5, 1.0, 0.5], threshold: -15, ratio: 2.8, attack: 12, release: 130, makeup: 0.4, lowDb: 1.0, midDb: 0.8, highDb: 1.0, bassBoostPct: 5, subBassDb: 1.0, widthPct: 10, fxMixPct: 0 },
  { id: 'pro-cinema-depth', name: 'CINEMA DEPTH', category: 'General', description: 'เพิ่มน้ำหนักย่านต่ำและความชัดของบทสนทนา พร้อมมิติสเตอริโอ', eq: [2.0, 2.5, 1.0, -1.0, -0.5, 1.0, 1.8, 2.0, 1.5, 1.0], threshold: -18, ratio: 2.2, attack: 22, release: 190, makeup: 0.2, lowDb: 0.8, midDb: 0.5, highDb: 0.8, bassBoostPct: 8, subBassDb: 1.2, widthPct: 22, fxMixPct: 10 },
  { id: 'pro-jazz-warm', name: 'JAZZ WARM', category: 'General', description: 'โทนอุ่น นุ่ม มีเนื้อเสียงเครื่องดนตรีและไม่เร่งปลายแหลม', eq: [1.5, 1.8, 1.0, 0.5, 0, -0.5, 0, 0.5, 0.2, -0.5], threshold: -21, ratio: 1.8, attack: 30, release: 230, makeup: 0.1, lowDb: 0.6, midDb: 0.3, highDb: -0.3, bassBoostPct: 0, subBassDb: 0.5, widthPct: 10, fxMixPct: 6 },
  { id: 'pro-acoustic-natural', name: 'ACOUSTIC NATURAL', category: 'General', description: 'คงความเป็นธรรมชาติของกีตาร์และเสียงร้อง พร้อมไดนามิกเบาๆ', eq: [0.5, 0.8, 0.2, -0.8, -0.2, 0.8, 1.2, 1.0, 0.8, 0.4], threshold: -23, ratio: 1.65, attack: 34, release: 240, makeup: 0, lowDb: 0.2, midDb: 0.2, highDb: 0.4, bassBoostPct: 0, subBassDb: 0.2, widthPct: 12, fxMixPct: 5 },
  { id: 'pro-spatial-depth', name: 'SPATIAL DEPTH', category: 'General', description: 'เพิ่มความกว้างและความลึกผ่านมิดไซด์ โดยไม่จำลองช่องเสียงรอบทิศทาง', eq: [0.5, 0.5, 0, -0.5, 0, 0.5, 1.0, 1.2, 1.0, 0.5], threshold: -20, ratio: 1.9, attack: 28, release: 210, makeup: 0.1, lowDb: 0, midDb: 0.2, highDb: 0.5, bassBoostPct: 0, subBassDb: 0, widthPct: 28, fxMixPct: 4 },
  { id: 'pro-classical-reference', name: 'CLASSICAL REFERENCE', category: 'General', description: 'สมดุลสำหรับออร์เคสตรา เก็บไดนามิกและรายละเอียดเครื่องสาย', eq: [0.2, 0.3, 0, -0.3, 0, 0.3, 0.5, 0.6, 0.4, 0.2], threshold: -25, ratio: 1.45, attack: 42, release: 280, makeup: 0, lowDb: 0, midDb: 0, highDb: 0.2, bassBoostPct: 0, subBassDb: 0, widthPct: 14, fxMixPct: 0 },
  { id: 'pro-podcast-speech', name: 'PODCAST SPEECH', category: 'Live', description: 'เน้นความชัดของคำพูด ควบคุมเสียงพูดให้สม่ำเสมอ', eq: [-2, -1, -1.5, 0, 1.0, 2.0, 1.5, 0.5, -0.5, -1.0], threshold: -20, ratio: 2.5, attack: 8, release: 115, makeup: 0.5, lowDb: -0.5, midDb: 1.0, highDb: 0.5, bassBoostPct: 0, subBassDb: -0.5, widthPct: 0, fxMixPct: 0 },
  { id: 'pro-deep-house', name: 'DEEP HOUSE', category: 'Bluetooth', description: 'เบสแน่นลึก จังหวะนุ่มและปลายเสียงเปิดพอดี', eq: [2.8, 3.5, 2.0, 0.5, -0.5, 0.3, 1.2, 1.8, 1.2, 0.5], threshold: -17, ratio: 2.7, attack: 20, release: 165, makeup: 0.3, lowDb: 1.0, midDb: 0, highDb: 0.5, bassBoostPct: 10, subBassDb: 1.5, widthPct: 16, fxMixPct: 5 },
  { id: 'pro-hiphop-punch', name: 'HIP-HOP PUNCH', category: 'Bluetooth', description: 'กระชับแรงกระแทกของ kick และ bass พร้อมรักษาเสียงร้อง', eq: [3.0, 3.8, 2.2, 0.2, -0.8, 0.8, 1.8, 1.5, 0.8, 0.2], threshold: -16, ratio: 3.0, attack: 14, release: 140, makeup: 0.4, lowDb: 1.2, midDb: 0.2, highDb: 0.3, bassBoostPct: 12, subBassDb: 1.8, widthPct: 8, fxMixPct: 0 },
  { id: 'pro-metal-attack', name: 'METAL ATTACK', category: 'Live', description: 'แยกความชัดของกลองคู่และกีตาร์แตก ควบคุมพลังย่านกลางสูง', eq: [1.5, 2.0, 0.5, -1.0, 0.5, 2.0, 2.5, 1.5, 0.5, 0], threshold: -15, ratio: 3.1, attack: 9, release: 125, makeup: 0.3, lowDb: 0.8, midDb: 0.5, highDb: 0.5, bassBoostPct: 3, subBassDb: 0.8, widthPct: 10, fxMixPct: 0 },
  { id: 'pro-chill-lounge', name: 'CHILL LOUNGE', category: 'General', description: 'ฟังสบาย ลดความจัดจ้าน เพิ่มความอิ่มและความนุ่ม', eq: [1.0, 1.2, 0.8, 0, -0.5, 0, 0.5, 0.5, 0, -0.5], threshold: -22, ratio: 1.7, attack: 35, release: 250, makeup: 0, lowDb: 0.5, midDb: 0, highDb: -0.3, bassBoostPct: 0, subBassDb: 0.4, widthPct: 12, fxMixPct: 8 },
  { id: 'pro-pop-bright', name: 'POP BRIGHT', category: 'Bluetooth', description: 'เสียงร้องเด่น จังหวะกระชับและเพิ่มประกายปลายแหลมอย่างพอดี', eq: [1.5, 1.8, 0.5, -0.8, 0, 1.2, 2.0, 2.0, 1.5, 1.0], threshold: -18, ratio: 2.2, attack: 18, release: 155, makeup: 0.2, lowDb: 0.5, midDb: 0.5, highDb: 0.8, bassBoostPct: 3, subBassDb: 0.5, widthPct: 14, fxMixPct: 0 },
  { id: 'pro-car-balanced', name: 'CAR AUDIO BALANCED', category: 'CarAudio', description: 'ชดเชยการฟังในรถอย่างสุภาพ คุมเบสและลดความขุ่นช่วงโลว์มิด', eq: [2.0, 2.5, 1.0, -1.2, -1.0, 0, 0.8, 1.2, 0.8, 0.2], threshold: -18, ratio: 2.4, attack: 16, release: 155, makeup: 0.2, lowDb: 0.8, midDb: -0.2, highDb: 0.4, bassBoostPct: 4, subBassDb: 0.8, widthPct: 6, fxMixPct: 0 }
];

const createProPreset = (profile: ProPresetProfile): AudioPreset => {
  const eq30Bands = Array.from({ length: 30 }, (_, index) => {
    const position = (index / 29) * (profile.eq.length - 1);
    const lower = Math.floor(position);
    const upper = Math.min(profile.eq.length - 1, lower + 1);
    const fraction = position - lower;
    const value = profile.eq[lower] + (profile.eq[upper] - profile.eq[lower]) * fraction;
    return Number(Math.max(-8, Math.min(8, value)).toFixed(2));
  });
  const bands = cloneMbcBands(DEFAULT_MBC_BANDS).map((band, index) => ({
    ...band,
    enabled: true,
    thresholdDb: Math.max(-36, Math.min(-6, profile.threshold + (index - 4.5) * 0.65)),
    ratio: Number(Math.max(1.2, Math.min(5, profile.ratio + (index - 4.5) * 0.075)).toFixed(2)),
    kneeDb: 5.5,
    attackMs: Number(Math.max(5, Math.min(80, profile.attack + (index - 4.5) * 1.5)).toFixed(1)),
    releaseMs: Number(Math.max(60, Math.min(420, profile.release + (index - 4.5) * 9)).toFixed(1)),
    makeupGainDb: Number(Math.max(-1.5, Math.min(2.5, profile.makeup + (index - 4.5) * 0.12)).toFixed(2))
  }));
  return {
    id: profile.id,
    name: profile.name,
    category: profile.category,
    description: profile.description,
    isFactory: true,
    linkLR: true,
    eq30Bands,
    parametricPoints: [
      { id: 1, freq: 80, gain: profile.eq[1], q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: profile.eq[3], q: 1.1, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: profile.eq[5], q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: profile.eq[6], q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: profile.eq[8], q: 0.9, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 16000, gain: profile.eq[9], q: 0.8, type: 'HIGH SHELF', enabled: true }
    ],
    mixer: {
      lowDb: profile.lowDb,
      midDb: profile.midDb,
      highDb: profile.highDb,
      bassBoostPct: profile.bassBoostPct,
      subsonicHz: 25,
      subBassDb: profile.subBassDb,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: profile.threshold,
      ratio: profile.ratio,
      kneeDb: 5.5,
      attackMs: profile.attack,
      releaseMs: profile.release,
      bands
    },
    spatial: { enabled: profile.widthPct > 0, widthPct: profile.widthPct },
    fx: {
      enabled: profile.fxMixPct > 0,
      preset: profile.fxMixPct > 0 ? 'STUDIO' : 'STUDIO',
      reverbTime: 1.1,
      echoDelayMs: 105,
      echoFeedbackPct: 12,
      fxMixPct: profile.fxMixPct
    }
  };
};

const PRO_STYLE_PRESETS: AudioPreset[] = PRO_PRESET_PROFILES.map(createProPreset);

export const BUILTIN_PRESETS: AudioPreset[] = [
  {
    id: 'factory-flat',
    name: 'ค่ามาตรฐาน (Flat)',
    category: 'General',
    description: 'เสียงต้นฉบับไม่ปรุงแต่ง เหมาะสำหรับเช็กเสียงเริ่มต้น',
    isFactory: true,
    linkLR: true,
    eq30Bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    parametricPoints: [
      { id: 1, freq: 80, gain: 0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: 0, q: 1.1, type: 'BELL', enabled: true },
      { id: 3, freq: 800, gain: 0, q: 1.2, type: 'BELL', enabled: true },
      { id: 4, freq: 2500, gain: 0, q: 1.2, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 0, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 0,
      midDb: 0,
      highDb: 0,
      bassBoostPct: 0,
      subsonicHz: 20,
      subBassDb: 0,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: false,
      thresholdDb: -18,
      ratio: 2.0,
      kneeDb: 6.0,
      attackMs: 30
    },
    spatial: {
      enabled: false,
      widthPct: 0
    },
    fx: {
      enabled: false,
      preset: 'STUDIO',
      reverbTime: 1.0,
      echoDelayMs: 100,
      echoFeedbackPct: 15,
      fxMixPct: 0
    }
  },
  {
    id: 'factory-live-pa',
    name: 'เวทีแสดงสด (Live PA)',
    category: 'Live',
    description: 'ตัดย่านเสียงก้องและเสียงหอน เพิ่มความคมชัดพุ่งไกลสำหรับงานกลางแจ้ง',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-4.0, -2.0, 0.0, 1.5, 3.5, 4.0, 3.0, 1.5, -0.5, -1.5, -2.5, -2.0, -1.0, 0.5, 1.0, 2.0, 2.5, 3.5, 4.0, 3.5, 2.5, 1.5, -0.5, 1.5, 3.0, 4.0, 3.5, 2.0, 0.0, -2.5],
    parametricPoints: [
      { id: 1, freq: 35, gain: 0, q: 0.7, type: 'HPF', enabled: true },
      { id: 2, freq: 80, gain: 3.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 3, freq: 250, gain: -2.5, q: 1.4, type: 'BELL', enabled: true },
      { id: 4, freq: 2000, gain: 3.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 3.0, q: 1.1, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 18000, gain: -2.0, q: 0.8, type: 'LPF', enabled: false }
    ],
    mixer: {
      lowDb: 1.0,
      midDb: 2.0,
      highDb: 2.5,
      bassBoostPct: 0,
      subsonicHz: 30,
      subBassDb: 1.0,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -12,
      ratio: 2.4,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: true,
      widthPct: 15
    },
    fx: {
      enabled: true,
      preset: 'STADIUM_REVERB',
      reverbTime: 1.8,
      echoDelayMs: 140,
      echoFeedbackPct: 22,
      fxMixPct: 18
    }
  },
  {
    id: 'factory-acoustic-studio',
    name: 'ห้องอัดอะคูสติก (Acoustic Studio)',
    category: 'General',
    description: 'เสียงใสเป็นธรรมชาติ เก็บรายละเอียดเครื่องดนตรีสดและเสียงร้องได้ครบถ้วน',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-1.0, 0.0, 1.0, 1.5, 2.0, 1.5, 1.0, 0.5, 0.0, -0.5, -1.0, -0.5, 0.0, 0.5, 1.0, 1.0, 1.5, 1.5, 2.0, 2.0, 2.5, 3.0, 3.0, 2.5, 3.0, 3.5, 3.5, 3.0, 2.0, 1.0],
    parametricPoints: [
      { id: 1, freq: 63, gain: 1.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: -1.0, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 1.2, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 2.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 3.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 2.0, q: 0.8, type: 'HIGH SHELF', enabled: true }
    ],
    mixer: {
      lowDb: 0.5,
      midDb: 1.0,
      highDb: 1.8,
      bassBoostPct: 0,
      subsonicHz: 22,
      subBassDb: 0.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: false,
      thresholdDb: -18,
      ratio: 2.0,
      kneeDb: 6.0,
      attackMs: 25
    },
    spatial: {
      enabled: true,
      widthPct: 20
    },
    fx: {
      enabled: true,
      preset: 'STUDIO',
      reverbTime: 1.1,
      echoDelayMs: 90,
      echoFeedbackPct: 15,
      fxMixPct: 15
    }
  },
  {
    id: 'factory-vocal-clarity',
    name: 'เน้นเสียงร้องคมชัด (Vocal Clarity)',
    category: 'Live',
    description: 'ลดเสียงเบสกลบ ดันย่านเสียงกลางและปลายเสียงพูด/ร้องให้ชัดเจน',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-5.0, -4.5, -4.0, -3.0, -2.0, -1.5, -1.0, -1.5, -1.5, -1.0, 0.0, 1.0, 1.5, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.0, 4.5, 4.0, 3.5, 3.0, 2.0, 1.5, 1.0, 0.0, -1.5, -3.0],
    parametricPoints: [
      { id: 1, freq: 65, gain: 0, q: 0.7, type: 'HPF', enabled: true },
      { id: 2, freq: 200, gain: -1.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 3, freq: 800, gain: 3.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 2000, gain: 4.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 3500, gain: 4.0, q: 1.2, type: 'BELL', enabled: true },
      { id: 6, freq: 12000, gain: 0.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: -1.5,
      midDb: 3.5,
      highDb: 1.0,
      bassBoostPct: 0,
      subsonicHz: 38,
      subBassDb: -2.0,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -13,
      ratio: 2.5,
      kneeDb: 5.0,
      attackMs: 12
    },
    spatial: {
      enabled: false,
      widthPct: 8
    },
    fx: {
      enabled: true,
      preset: 'VOCAL_AIR',
      reverbTime: 1.5,
      echoDelayMs: 160,
      echoFeedbackPct: 24,
      fxMixPct: 22
    }
  },
  {
    id: 'factory-loudness-contour',
    name: 'ชดเชยความดัง (Loudness Contour)',
    category: 'Bluetooth',
    description: 'ยกย่านเบสและเสียงแหลมให้ฟังสนุกมีมิติแม้เปิดเสียงเบา (V-Shape นุ่มนวล)',
    isFactory: true,
    linkLR: true,
    eq30Bands: [3.5, 4.5, 5.0, 4.5, 4.0, 3.0, 2.0, 1.0, 0.0, -1.0, -1.5, -2.0, -2.0, -2.0, -1.5, -1.0, -0.5, 0.0, 0.5, 1.0, 1.5, 2.5, 3.5, 4.0, 4.5, 5.0, 5.0, 4.5, 3.5, 2.0],
    parametricPoints: [
      { id: 1, freq: 45, gain: 4.5, q: 0.8, type: 'LOW SHELF', enabled: true },
      { id: 2, freq: 400, gain: -2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: -0.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 3.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 4.5, q: 0.9, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 16000, gain: 3.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: -0.5,
      highDb: 2.2,
      bassBoostPct: 0,
      subsonicHz: 22,
      subBassDb: 1.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -12,
      ratio: 2.2,
      kneeDb: 6.0,
      attackMs: 20
    },
    spatial: {
      enabled: true,
      widthPct: 26
    },
    fx: {
      enabled: true,
      preset: 'STUDIO',
      reverbTime: 1.2,
      echoDelayMs: 110,
      echoFeedbackPct: 18,
      fxMixPct: 16
    }
  },
  {
    id: 'factory-sub-bass-boost',
    name: 'เพิ่มซับเบสหนักแน่น (Sub Bass Boost)',
    category: 'Outdoor',
    description: 'เน้นย่านความถี่ต่ำลึก (25Hz - 80Hz) สำหรับตู้ซับวูฟเฟอร์โดยเฉพาะ',
    isFactory: true,
    linkLR: true,
    eq30Bands: [5.0, 6.5, 7.5, 7.5, 6.5, 5.0, 3.5, 1.5, 0.0, -1.5, -2.0, -2.0, -1.0, 0.0, 0.0, 0.5, 0.5, 1.0, 1.0, 1.5, 1.5, 2.0, 2.0, 2.0, 2.0, 2.0, 1.5, 1.0, 0.0, 0.0],
    parametricPoints: [
      { id: 1, freq: 40, gain: 6.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 80, gain: 4.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 250, gain: -2.0, q: 1.3, type: 'BELL', enabled: true },
      { id: 4, freq: 2500, gain: 1.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 6300, gain: 2.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 0.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 0.5,
      highDb: 1.0,
      bassBoostPct: 20,
      subsonicHz: 22,
      subBassDb: 2.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -9,
      ratio: 2.6,
      kneeDb: 6.0,
      attackMs: 18
    },
    spatial: {
      enabled: false,
      widthPct: 12
    },
    fx: {
      enabled: false,
      preset: 'STUDIO',
      reverbTime: 1.0,
      echoDelayMs: 100,
      echoFeedbackPct: 15,
      fxMixPct: 0
    }
  },
  {
    id: 'factory-club',
    name: 'คลับ / แดนซ์ (Club)',
    category: 'Outdoor',
    description: 'เบสกระชับเป็นลูก จังหวะกลองเด่น และปลายแหลมใสพุ่ง',
    isFactory: true,
    linkLR: true,
    eq30Bands: [3.0, 4.5, 5.5, 6.0, 5.5, 4.5, 3.0, 1.0, -0.5, -1.5, -2.5, -2.5, -2.0, -1.0, 0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.0, 5.5, 5.5, 4.5, 3.5, 2.0],
    parametricPoints: [
      { id: 1, freq: 50, gain: 5.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: -2.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 1.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 4.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 5.0, q: 1.0, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 16000, gain: 3.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.2,
      midDb: 1.0,
      highDb: 2.2,
      bassBoostPct: 0,
      subsonicHz: 25,
      subBassDb: 1.8,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -10,
      ratio: 2.5,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: true,
      widthPct: 30
    },
    fx: {
      enabled: true,
      preset: 'CLUB_DELAY',
      reverbTime: 1.4,
      echoDelayMs: 130,
      echoFeedbackPct: 28,
      fxMixPct: 24
    }
  },
  {
    id: 'factory-hiphop-heavy',
    name: 'ฮิปฮอปเบสหนัก (Hip-Hop Heavy)',
    category: 'Bluetooth',
    description: 'เน้นเสียงเบส 808 ลึกและย่านเสียงแร็ปที่ชัดเจน',
    isFactory: true,
    linkLR: true,
    eq30Bands: [4.5, 6.5, 7.5, 7.0, 5.5, 4.0, 2.5, 0.5, -1.0, -2.0, -2.5, -2.0, -1.0, 0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.0, 3.5, 4.0, 4.0, 4.0, 4.5, 5.0, 4.5, 3.5, 2.0, 1.0],
    parametricPoints: [
      { id: 1, freq: 40, gain: 6.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: -2.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 3.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 4.5, q: 1.0, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 14000, gain: 2.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 1.2,
      highDb: 2.0,
      bassBoostPct: 0,
      subsonicHz: 24,
      subBassDb: 2.0,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -10,
      ratio: 2.6,
      kneeDb: 5.0,
      attackMs: 16
    },
    spatial: {
      enabled: true,
      widthPct: 22
    },
    fx: {
      enabled: false,
      preset: 'STUDIO',
      reverbTime: 1.1,
      echoDelayMs: 110,
      echoFeedbackPct: 18,
      fxMixPct: 10
    }
  },
  {
    id: 'factory-rock-metal',
    name: 'ร็อก & เมทัล (Rock & Metal)',
    category: 'Live',
    description: 'ดันเสียงกระเดื่องกลองและกีตาร์ไฟฟ้าให้ดุดัน ตัดย่านเสียงบวม',
    isFactory: true,
    linkLR: true,
    eq30Bands: [2.0, 3.5, 4.5, 5.0, 5.0, 4.0, 2.0, 0.0, -1.0, -2.0, -3.0, -3.0, -2.5, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0, 3.5, 4.5, 5.0, 5.0, 4.5, 4.5, 4.0, 3.5, 3.0, 1.5, 0.0],
    parametricPoints: [
      { id: 1, freq: 55, gain: 4.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 315, gain: -3.0, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1250, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 3500, gain: 4.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 3.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 1.0, q: 0.8, type: 'HIGH SHELF', enabled: true }
    ],
    mixer: {
      lowDb: 1.2,
      midDb: 1.5,
      highDb: 2.5,
      bassBoostPct: 0,
      subsonicHz: 28,
      subBassDb: 1.2,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -11,
      ratio: 2.4,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: true,
      widthPct: 18
    },
    fx: {
      enabled: true,
      preset: 'STADIUM_REVERB',
      reverbTime: 1.6,
      echoDelayMs: 120,
      echoFeedbackPct: 20,
      fxMixPct: 18
    }
  },
  {
    id: 'factory-jazz-acoustic',
    name: 'แจ๊ส & อะคูสติก (Jazz & Acoustic)',
    category: 'General',
    description: 'โทนเสียงอบอุ่น นุ่มนวล ฟังสบาย เน้นเสียงเครื่องเป่าและดับเบิลเบส',
    isFactory: true,
    linkLR: true,
    eq30Bands: [0.0, 1.0, 2.0, 3.0, 3.5, 3.0, 2.0, 1.5, 1.0, 0.5, 0.0, 0.0, 0.5, 1.0, 1.5, 1.5, 1.5, 2.0, 2.0, 2.0, 2.5, 2.5, 2.5, 2.5, 2.5, 3.0, 2.5, 2.0, 1.0, 0.0],
    parametricPoints: [
      { id: 1, freq: 63, gain: 3.0, q: 0.8, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: 0.0, q: 1.2, type: 'BELL', enabled: true },
      { id: 3, freq: 800, gain: 1.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 2.2, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 2.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 1.0, q: 0.8, type: 'HIGH SHELF', enabled: true }
    ],
    mixer: {
      lowDb: 0.8,
      midDb: 1.0,
      highDb: 1.5,
      bassBoostPct: 0,
      subsonicHz: 24,
      subBassDb: 0.8,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: false,
      thresholdDb: -18,
      ratio: 2.0,
      kneeDb: 6.0,
      attackMs: 30
    },
    spatial: {
      enabled: true,
      widthPct: 22
    },
    fx: {
      enabled: true,
      preset: 'STUDIO',
      reverbTime: 1.2,
      echoDelayMs: 95,
      echoFeedbackPct: 16,
      fxMixPct: 16
    }
  },
  {
    id: 'factory-car-audio-hifi',
    name: 'เครื่องเสียงรถยนต์ (Car Audio Hi-Fi)',
    category: 'CarAudio',
    description: 'เบสแน่นกระชับ ลดเสียงก้องในห้องโดยสาร เสียงร้องและปลายแหลมคมชัด',
    isFactory: true,
    linkLR: true,
    eq30Bands: [2.5, 4.0, 5.5, 6.0, 5.5, 4.5, 3.0, 1.0, -0.5, -1.5, -2.5, -2.5, -1.5, -0.5, 0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.0, 3.5, 3.5, 3.0, 3.5, 4.0, 4.5, 5.0, 4.0, 2.5],
    parametricPoints: [
      { id: 1, freq: 50, gain: 5.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 220, gain: -2.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1250, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 3500, gain: 3.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 4.5, q: 0.9, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 16000, gain: 2.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.0,
      midDb: 1.0,
      highDb: 2.0,
      bassBoostPct: 0,
      subsonicHz: 25,
      subBassDb: 1.8,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -11,
      ratio: 2.5,
      kneeDb: 5.5,
      attackMs: 15
    },
    spatial: {
      enabled: true,
      widthPct: 22
    },
    fx: {
      enabled: true,
      preset: 'STUDIO',
      reverbTime: 1.0,
      echoDelayMs: 100,
      echoFeedbackPct: 18,
      fxMixPct: 15
    }
  },
  {
    id: 'factory-car-bass-extreme',
    name: 'รถแห่ / เบสหนักในรถยนต์ (Car Bass Extreme)',
    category: 'CarAudio',
    description: 'พลังซับเบสลึกและหัวกระเดื่องหนักแน่น พร้อมคัทซับโซนิกและคุมพีคอัตโนมัติ',
    isFactory: true,
    linkLR: true,
    eq30Bands: [2.0, 7.5, 8.5, 8.0, 7.0, 5.5, 3.5, 1.5, 0.0, -1.0, -2.0, -2.5, -2.0, -1.0, 0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 5.5, 5.0, 4.5, 3.5, 2.0],
    parametricPoints: [
      { id: 1, freq: 42, gain: 8.0, q: 0.95, type: 'BELL', enabled: true },
      { id: 2, freq: 80, gain: 5.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 250, gain: -2.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 4.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 5.0, q: 1.0, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 16000, gain: 2.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 1.0,
      highDb: 2.2,
      bassBoostPct: 0,
      subsonicHz: 25,
      subBassDb: 2.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -8,
      ratio: 3.0,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: true,
      widthPct: 20
    },
    fx: {
      enabled: false,
      preset: 'STUDIO',
      reverbTime: 1.0,
      echoDelayMs: 100,
      echoFeedbackPct: 15,
      fxMixPct: 0
    }
  },
  {
    id: 'factory-dance-edm',
    name: 'แดนซ์ EDM (Dance / Club EDM)',
    category: 'Outdoor',
    description: 'จูน V-Shape สไตล์ผับ/แดนซ์ ซับเบสลงลึก กระเดื่องพุ่ง กลางโปร่ง ปลายแหลมระยิบ',
    isFactory: true,
    linkLR: true,
    eq30Bands: [4.0, 6.0, 7.5, 7.5, 6.5, 5.0, 3.0, 1.0, 0.0, -1.0, -2.5, -3.0, -3.0, -2.0, -1.0, 0.0, 1.0, 1.5, 2.0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.0, 5.5, 4.5, 3.5],
    parametricPoints: [
      { id: 1, freq: 45, gain: 7.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: -3.0, q: 1.25, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 1.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 4.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 6.0, q: 0.9, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 16000, gain: 4.0, q: 0.85, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.2,
      midDb: 0.5,
      highDb: 2.4,
      bassBoostPct: 0,
      subsonicHz: 25,
      subBassDb: 2.0,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -9,
      ratio: 2.8,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: true,
      widthPct: 32
    },
    fx: {
      enabled: true,
      preset: 'CLUB_DELAY',
      reverbTime: 1.5,
      echoDelayMs: 135,
      echoFeedbackPct: 30,
      fxMixPct: 25
    }
  },
  {
    id: 'outdoor-balanced-pa',
    name: 'กลางแจ้งมาตรฐาน (Outdoor Balanced PA)',
    category: 'Outdoor',
    description: 'เสียงพุ่งไกล เบสกระชับแน่น (50-100Hz) ตัดย่านขุ่น (250-400Hz) และแหลมคมชัดพุ่งไกล',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-2.0, -1.0, 1.0, 3.5, 4.0, 3.5, 2.0, 0.5, -1.5, -2.5, -3.0, -2.5, -1.5, 0.0, 1.0, 2.0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 5.0, 4.5, 4.0, 3.5, 3.0, 2.0, 1.0, 0.0],
    parametricPoints: [
      { id: 1, freq: 35, gain: 0, q: 0.7, type: 'HPF', enabled: true },
      { id: 2, freq: 80, gain: 4.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 300, gain: -2.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 4, freq: 3500, gain: 4.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 10000, gain: 4.5, q: 0.9, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 18000, gain: 2.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: { lowDb: 1.0, midDb: 0.5, highDb: 2.2, bassBoostPct: 0, subsonicHz: 35, subBassDb: 1.2, limiterEnabled: true },
    dynamics: { mbcEnabled: true, thresholdDb: -10, ratio: 2.5, kneeDb: 5.0, attackMs: 12 },
    spatial: { enabled: true, widthPct: 15 },
    fx: { enabled: true, preset: 'STADIUM_REVERB', reverbTime: 1.6, echoDelayMs: 140, echoFeedbackPct: 22, fxMixPct: 18 }
  },
  {
    id: 'outdoor-parade-heavy-bass',
    name: 'รถแห่ / อัดเบสกลางแจ้ง (Outdoor Parade / Heavy Bass)',
    category: 'Outdoor',
    description: 'ซับเบสสะใจ หัวกระเดื่องกระแทกอก (63-125Hz) พร้อมคัทซับโซนิกเซฟดอกลำโพงและลิมิตเตอร์กันแตก',
    isFactory: true,
    linkLR: true,
    eq30Bands: [3.5, 7.0, 8.5, 8.0, 7.5, 6.0, 4.0, 2.0, 0.0, -1.5, -2.5, -2.0, -1.0, 0.5, 1.5, 2.5, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.0, 5.5, 5.0, 4.5, 4.0, 3.0, 2.0, 1.0],
    parametricPoints: [
      { id: 1, freq: 38, gain: 0, q: 0.8, type: 'HPF', enabled: true },
      { id: 2, freq: 75, gain: 7.5, q: 0.95, type: 'BELL', enabled: true },
      { id: 3, freq: 250, gain: -2.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 4.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 10000, gain: 5.0, q: 0.9, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 18000, gain: 3.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: { lowDb: 1.5, midDb: 1.0, highDb: 2.2, bassBoostPct: 15, subsonicHz: 35, subBassDb: 2.5, limiterEnabled: true },
    dynamics: { mbcEnabled: true, thresholdDb: -8, ratio: 3.2, kneeDb: 4.5, attackMs: 10 },
    spatial: { enabled: true, widthPct: 18 },
    fx: { enabled: false, preset: 'STUDIO', reverbTime: 1.0, echoDelayMs: 100, echoFeedbackPct: 15, fxMixPct: 0 }
  },
  {
    id: 'outdoor-speech-mc',
    name: 'งานพิธี / เสียงพูดชัดกลางแจ้ง (Outdoor Speech & MC)',
    category: 'Outdoor',
    description: 'ตัดเสียงลม/รบกวนความถี่ต่ำ (HPF 80Hz) ลดเสียงก้องขุ่น และบูสความชัดเจนเสียงพูด (2-5kHz)',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-8.0, -7.5, -6.0, -4.5, -3.0, -1.5, 0.0, -1.0, -2.0, -2.5, -2.0, -1.0, 0.5, 2.0, 3.5, 4.5, 5.5, 6.0, 6.0, 5.5, 4.5, 3.5, 2.5, 1.5, 0.5, 0.0, -1.0, -2.0, -3.5, -5.0],
    parametricPoints: [
      { id: 1, freq: 80, gain: 0, q: 0.7, type: 'HPF', enabled: true },
      { id: 2, freq: 350, gain: -2.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 2500, gain: 5.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 4500, gain: 5.0, q: 1.2, type: 'BELL', enabled: true },
      { id: 5, freq: 10000, gain: 1.0, q: 0.8, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 18000, gain: -4.0, q: 0.8, type: 'LPF', enabled: true }
    ],
    mixer: { lowDb: -2.5, midDb: 4.0, highDb: 1.0, bassBoostPct: 0, subsonicHz: 80, subBassDb: -3.0, limiterEnabled: true },
    dynamics: { mbcEnabled: true, thresholdDb: -12, ratio: 2.8, kneeDb: 5.0, attackMs: 8 },
    spatial: { enabled: false, widthPct: 5 },
    fx: { enabled: true, preset: 'VOCAL_AIR', reverbTime: 1.3, echoDelayMs: 140, echoFeedbackPct: 15, fxMixPct: 15 }
  },
  {
    id: 'bluetooth-headphones',
    name: 'หูฟังบลูทูธ (Bluetooth Headphones / Earbuds)',
    category: 'Bluetooth',
    description: 'เสียงกว้างเป็นธรรมชาติ เบสอิ่มนุ่มลึก (31.5-63Hz +3.5dB) ผ่อนคลายย่านหู้าล้า (2-4kHz -1.5dB) และประกายแหลมโปร่ง',
    isFactory: true,
    linkLR: true,
    eq30Bands: [3.0, 4.0, 4.5, 3.5, 2.5, 1.5, 0.5, 0.0, -0.5, -1.0, -1.5, -1.5, -1.0, 0.0, 0.5, 1.0, 1.5, 1.8, 2.0, 2.2, 2.5, 2.8, 3.0, 3.2, 3.5, 3.2, 2.8, 2.0, 1.0, 0.0],
    parametricPoints: [
      { id: 1, freq: 40, gain: 3.5, q: 0.85, type: 'LOW SHELF', enabled: true },
      { id: 2, freq: 3000, gain: -1.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 3, freq: 8000, gain: 3.0, q: 1.0, type: 'HIGH SHELF', enabled: true },
      { id: 4, freq: 16000, gain: 2.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: { lowDb: 1.0, midDb: -0.5, highDb: 1.8, bassBoostPct: 0, subsonicHz: 20, subBassDb: 1.2, limiterEnabled: true },
    dynamics: { mbcEnabled: false, thresholdDb: -16, ratio: 2.0, kneeDb: 6.0, attackMs: 20 },
    spatial: { enabled: true, widthPct: 32 },
    fx: { enabled: true, preset: 'STUDIO', reverbTime: 1.1, echoDelayMs: 90, echoFeedbackPct: 15, fxMixPct: 12 }
  },
  {
    id: 'diy-bluetooth-speaker',
    name: 'เครื่องเสียงบลูทูธ DIY (DIY Bluetooth Speaker)',
    category: 'Bluetooth',
    description: 'จูนพิเศษสำหรับตู้ลำโพงประกอบเอง / พาสซีฟเรดิเอเตอร์: ตัดซับโซนิกเซฟดอกเล็ก (45Hz) บูสเบสหนา (63-125Hz +4.5dB) และแหลมใสชัด',
    isFactory: true,
    linkLR: true,
    eq30Bands: [1.0, 3.0, 5.0, 5.5, 5.0, 4.0, 2.5, 1.0, 0.0, -1.0, -1.5, -1.0, 0.5, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.2, 4.5, 4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0, 0.5, 0.0],
    parametricPoints: [
      { id: 1, freq: 45, gain: 0, q: 0.8, type: 'HPF', enabled: true },
      { id: 2, freq: 90, gain: 5.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 2500, gain: 2.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 10000, gain: 3.5, q: 0.9, type: 'HIGH SHELF', enabled: true }
    ],
    mixer: { lowDb: 1.2, midDb: 0.8, highDb: 2.0, bassBoostPct: 0, subsonicHz: 45, subBassDb: 1.8, limiterEnabled: true },
    dynamics: { mbcEnabled: true, thresholdDb: -10, ratio: 2.6, kneeDb: 5.0, attackMs: 14 },
    spatial: { enabled: true, widthPct: 24 },
    fx: { enabled: false, preset: 'STUDIO', reverbTime: 1.0, echoDelayMs: 100, echoFeedbackPct: 15, fxMixPct: 0 }
  },
  {
    id: 'indoor-room-listening',
    name: 'ฟังในห้อง (Indoor / Room Listening)',
    category: 'General',
    description: 'ปรับสมดุลแก้ปัญหาเสียงบวมสะท้อนในห้อง (125-315Hz -2.5dB) คงเสียงร้องอบอุ่นธรรมชาติ และเพิ่มรายละเอียดอ่อนๆ',
    isFactory: true,
    linkLR: true,
    eq30Bands: [0.5, 1.5, 2.0, 1.5, 0.5, -0.5, -1.5, -2.5, -3.0, -2.5, -1.5, -0.5, 0.5, 1.0, 1.5, 1.5, 1.8, 2.0, 2.0, 2.2, 2.5, 2.5, 2.2, 2.0, 1.8, 1.5, 1.2, 1.0, 0.5, 0.0],
    parametricPoints: [
      { id: 1, freq: 200, gain: -2.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 2, freq: 1000, gain: 1.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 8000, gain: 2.0, q: 0.9, type: 'HIGH SHELF', enabled: true },
      { id: 4, freq: 16000, gain: 1.2, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: { lowDb: 0.5, midDb: 0.5, highDb: 1.5, bassBoostPct: 0, subsonicHz: 25, subBassDb: 0.8, limiterEnabled: true },
    dynamics: { mbcEnabled: false, thresholdDb: -18, ratio: 2.0, kneeDb: 6.0, attackMs: 25 },
    spatial: { enabled: true, widthPct: 18 },
    fx: { enabled: true, preset: 'STUDIO', reverbTime: 1.2, echoDelayMs: 95, echoFeedbackPct: 15, fxMixPct: 14 }
  },
  ...PRO_STYLE_PRESETS
];

