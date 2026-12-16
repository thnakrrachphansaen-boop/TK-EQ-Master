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
  | 'EXT / IO';

export type AbCompareMode = 'A' | 'B';

export type PresetCategory = 'Bluetooth' | 'Outdoor' | 'Live' | 'General' | 'CarAudio';

export interface ConsoleTuningState {
  bandsL: number[];
  bandsR: number[];
  lVol: number;
  rVol: number;
  linkLR: boolean;
  paramPoints: ParametricPoint[];
  mbcEnabled: boolean;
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
}

export type BandMode = 'EQ 5' | 'EQ 10' | 'EQ 15' | 'EQ 30' | 'EQ 31' | 'EQ 45';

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

export interface AudioLevels {
  leftRms: number; // -60 to +6 dB
  rightRms: number;
  leftPeak: number;
  rightPeak: number;
  leftVuNeedle: number; // 0 to 100% position
  rightVuNeedle: number;
}

export type AudioContextHealthState =
  | 'uninitialized'
  | 'running'
  | 'suspended'
  | 'closed'
  | 'interrupted';

export type AudioHealthOverallStatus = 'optimal' | 'standby' | 'attention';

export type AudioSourceKind = 'none' | 'file' | 'test_beat' | 'microphone';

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
  };
  spatial: {
    enabled: boolean;
    widthPct: number;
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

export const BUILTIN_PRESETS: AudioPreset[] = [
  {
    id: 'factory-flat',
    name: 'ค่ามาตรฐาน (Flat)',
    category: 'General',
    description: 'เสียงต้นฉบับไม่ปรุงแต่ง',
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
    }
  },
  {
    id: 'factory-live-pa',
    name: 'เวทีแสดงสด (Live PA)',
    category: 'Live',
    description: 'ตัดย่านเสียงก้องและเสียงหอน เพิ่มความคมชัดพุ่งไกลสำหรับงานกลางแจ้ง',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-3, -2, -1, 0, 1.5, 2, 1.5, 0, -1, -1.5, -1.5, -1, 0, 1, 1.5, 2, 2.5, 3, 3, 2, 1.5, 1, 2, 2.5, 3, 2.5, 1.5, 0, -1, -2],
    parametricPoints: [
      { id: 1, freq: 30, gain: 0, q: 0.7, type: 'HPF', enabled: true },
      { id: 2, freq: 220, gain: -1.5, q: 1.5, type: 'BELL', enabled: true },
      { id: 3, freq: 1250, gain: 1.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: -1.0, q: 2.0, type: 'BELL', enabled: true },
      { id: 5, freq: 6300, gain: 1.5, q: 1.1, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 18000, gain: -1.0, q: 0.8, type: 'LPF', enabled: false }
    ],
    mixer: {
      lowDb: 1.0,
      midDb: 1.5,
      highDb: 1.5,
      bassBoostPct: 10,
      subsonicHz: 30,
      subBassDb: 0.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -10,
      ratio: 2.4,
      kneeDb: 5.0,
      attackMs: 15
    },
    spatial: {
      enabled: false,
      widthPct: 0
    }
  },
  {
    id: 'factory-acoustic-studio',
    name: 'ห้องอัดอะคูสติก (Acoustic Studio)',
    category: 'General',
    description: 'เสียงใสเป็นธรรมชาติ เก็บรายละเอียดเครื่องดนตรีสดและเสียงร้องได้ครบถ้วน',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-1, 0, 0.5, 1, 1.5, 1.5, 1, 0, 0, -0.5, -0.5, 0, 0, 0.5, 1, 1.5, 1.5, 2, 2, 1.5, 1.5, 2, 2.5, 3, 3, 2.5, 2, 1.5, 1, 0],
    parametricPoints: [
      { id: 1, freq: 65, gain: 1.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 220, gain: -0.8, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1250, gain: 1.2, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 1.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 6300, gain: 1.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 12500, gain: 1.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 0.8,
      midDb: 1.0,
      highDb: 1.5,
      bassBoostPct: 8,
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
      widthPct: 18
    }
  },
  {
    id: 'factory-vocal-clarity',
    name: 'เน้นเสียงร้องคมชัด (Vocal Clarity)',
    category: 'Live',
    description: 'ลดเสียงเบสกลบ ดันย่านเสียงกลางและปลายเสียงพูด/ร้องให้ชัดเจน',
    isFactory: true,
    linkLR: true,
    eq30Bands: [-3, -2.5, -2, -1.5, -1, -0.5, 0, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3, 2.5, 2.5, 3, 3, 2.5, 2, 1.5, 1.5, 1, 1, 0.5, 0, -0.5, -1, -1.5],
    parametricPoints: [
      { id: 1, freq: 55, gain: 0, q: 0.7, type: 'HPF', enabled: true },
      { id: 2, freq: 500, gain: 2.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 1250, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 2500, gain: 1.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 5, freq: 6300, gain: 0.5, q: 1.3, type: 'HIGH SHELF', enabled: true },
      { id: 6, freq: 16000, gain: -0.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: -0.5,
      midDb: 2.0,
      highDb: 1.0,
      bassBoostPct: 0,
      subsonicHz: 35,
      subBassDb: 0,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -12,
      ratio: 2.2,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: false,
      widthPct: 5
    }
  },
  {
    id: 'factory-loudness-contour',
    name: 'ชดเชยความดัง (Loudness Contour)',
    category: 'Bluetooth',
    description: 'ยกย่านเบสและเสียงแหลมให้ฟังสนุกมีมิติแม้เปิดเสียงเบา (V-Shape นุ่มนวล)',
    isFactory: true,
    linkLR: true,
    eq30Bands: [2.5, 3, 3.5, 3, 2.5, 2, 1.5, 0.5, 0, -0.5, -1, -1, -1, -0.5, -0.5, 0, 0, 0.5, 1, 1.5, 1.5, 2, 2.5, 3, 3, 3, 2.5, 2, 1.5, 1],
    parametricPoints: [
      { id: 1, freq: 45, gain: 2.0, q: 0.8, type: 'BELL', enabled: true },
      { id: 2, freq: 315, gain: -1.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 0.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 1.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 2.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 1.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 0.0,
      highDb: 2.0,
      bassBoostPct: 15,
      subsonicHz: 24,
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
      widthPct: 22
    }
  },
  {
    id: 'factory-sub-bass-boost',
    name: 'เพิ่มซับเบสหนักแน่น (Sub Bass Boost)',
    category: 'Outdoor',
    description: 'เน้นย่านความถี่ต่ำลึก (25Hz - 80Hz) สำหรับตู้ซับวูฟเฟอร์โดยเฉพาะ',
    isFactory: true,
    linkLR: true,
    eq30Bands: [4, 5, 5.5, 5, 4, 3, 2, 1, 0, -0.5, -0.5, 0, 0, 0, 0, 0, 0.5, 0.5, 1, 1, 1, 1.5, 1.5, 1.5, 1, 1, 0.5, 0, 0, 0],
    parametricPoints: [
      { id: 1, freq: 42, gain: 2.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 80, gain: 1.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 200, gain: -1.0, q: 1.3, type: 'BELL', enabled: true },
      { id: 4, freq: 2500, gain: 1.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 5000, gain: 1.2, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 0.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 0.5,
      highDb: 1.0,
      bassBoostPct: 25,
      subsonicHz: 22,
      subBassDb: 2.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -10,
      ratio: 2.5,
      kneeDb: 6.0,
      attackMs: 20
    },
    spatial: {
      enabled: false,
      widthPct: 10
    }
  },
  {
    id: 'factory-club',
    name: 'คลับ / แดนซ์ (Club)',
    category: 'Outdoor',
    description: 'เบสกระชับเป็นลูก จังหวะกลองเด่น และปลายแหลมใสพุ่ง',
    isFactory: true,
    linkLR: true,
    eq30Bands: [2.5, 3, 4, 4, 3, 2.5, 1.5, 0, -1, -1, -0.5, 0, 0, 0.5, 1, 1.5, 1.5, 1.5, 2, 2, 2.5, 3, 3.5, 3.5, 3, 2.5, 1.5, 1, 0.5, 0],
    parametricPoints: [
      { id: 1, freq: 50, gain: 2.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 180, gain: -1.0, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 1.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 1.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 0.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 0.8,
      highDb: 2.0,
      bassBoostPct: 20,
      subsonicHz: 26,
      subBassDb: 2.0,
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
      widthPct: 25
    }
  },
  {
    id: 'factory-hiphop-heavy',
    name: 'ฮิปฮอปเบสหนัก (Hip-Hop Heavy)',
    category: 'Bluetooth',
    description: 'เน้นเสียงเบส 808 ลึกและย่านเสียงแร็ปที่ชัดเจน',
    isFactory: true,
    linkLR: true,
    eq30Bands: [3, 4.5, 5, 4.5, 3.5, 2.5, 1.5, 0, -0.5, -1, -1, -0.5, 0, 1, 1.5, 1.5, 2, 2, 1.5, 1, 1, 1.5, 2, 2.5, 2.5, 2, 1.5, 1, 0, 0],
    parametricPoints: [
      { id: 1, freq: 40, gain: 2.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 220, gain: -1.0, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 1.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 1.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 5, freq: 6300, gain: 2.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 14000, gain: 0.5, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 1.0,
      highDb: 1.5,
      bassBoostPct: 22,
      subsonicHz: 24,
      subBassDb: 2.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -11,
      ratio: 2.4,
      kneeDb: 5.0,
      attackMs: 16
    },
    spatial: {
      enabled: true,
      widthPct: 20
    }
  },
  {
    id: 'factory-rock-metal',
    name: 'ร็อก & เมทัล (Rock & Metal)',
    category: 'Live',
    description: 'ดันเสียงกระเดื่องกลองและกีตาร์ไฟฟ้าให้ดุดัน ตัดย่านเสียงบวม',
    isFactory: true,
    linkLR: true,
    eq30Bands: [2, 2.5, 3, 2.5, 2, 1.5, 0.5, -0.5, -1, -1.5, -1.5, -1, -0.5, 0.5, 1, 1.5, 2, 2.5, 2.5, 2, 2, 2.5, 3, 3, 2.5, 2, 1.5, 1, 0, 0],
    parametricPoints: [
      { id: 1, freq: 45, gain: 2.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 220, gain: -1.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1250, gain: 1.8, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 2.2, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 1.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 0.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.2,
      midDb: 1.5,
      highDb: 1.8,
      bassBoostPct: 12,
      subsonicHz: 28,
      subBassDb: 1.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -11,
      ratio: 2.3,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: true,
      widthPct: 15
    }
  },
  {
    id: 'factory-jazz-acoustic',
    name: 'แจ๊ส & อะคูสติก (Jazz & Acoustic)',
    category: 'General',
    description: 'โทนเสียงอบอุ่น นุ่มนวล ฟังสบาย เน้นเสียงเครื่องเป่าและดับเบิลเบส',
    isFactory: true,
    linkLR: true,
    eq30Bands: [0.5, 1.5, 2, 2, 1.5, 1, 0.5, 0.5, 0, 0, -0.5, -0.5, 0, 0.5, 1, 1.5, 1.5, 1, 1, 1.5, 1.5, 2, 2, 1.5, 1.5, 2, 2, 1.5, 0.5, 0],
    parametricPoints: [
      { id: 1, freq: 50, gain: 1.2, q: 0.8, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: -0.5, q: 1.2, type: 'BELL', enabled: true },
      { id: 3, freq: 800, gain: 1.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 1.5, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 1.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 0.8, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.0,
      midDb: 0.8,
      highDb: 1.2,
      bassBoostPct: 8,
      subsonicHz: 24,
      subBassDb: 1.0,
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
      widthPct: 20
    }
  },
  {
    id: 'factory-car-audio-hifi',
    name: 'เครื่องเสียงรถยนต์ (Car Audio Hi-Fi)',
    category: 'CarAudio',
    description: 'เบสแน่นกระชับ ลดเสียงก้องในห้องโดยสาร เสียงร้องและปลายแหลมคมชัด',
    isFactory: true,
    linkLR: true,
    eq30Bands: [1.5, 3, 4, 4.5, 4, 3.5, 2.5, 1.5, 0, -0.5, -1.5, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2, 2.5, 2.5, 3, 3, 3, 2.5, 2, 1.5, 1, 0.5],
    parametricPoints: [
      { id: 1, freq: 50, gain: 2.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 250, gain: -1.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 3, freq: 1250, gain: 1.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 2.0, q: 0.9, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 1.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.0,
      midDb: 0.5,
      highDb: 1.5,
      bassBoostPct: 25,
      subsonicHz: 25,
      subBassDb: 2.0,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -11,
      ratio: 2.4,
      kneeDb: 5.5,
      attackMs: 16
    },
    spatial: {
      enabled: true,
      widthPct: 18
    }
  },
  {
    id: 'factory-car-bass-extreme',
    name: 'รถแห่ / เบสหนักในรถยนต์ (Car Bass Extreme)',
    category: 'CarAudio',
    description: 'พลังซับเบสลึกและหัวกระเดื่องหนักแน่น พร้อมคัทซับโซนิกและคุมพีคอัตโนมัติ',
    isFactory: true,
    linkLR: true,
    eq30Bands: [4.5, 6, 6.5, 6, 5, 4, 2.5, 1, -0.5, -1, -1.5, -1, -0.5, 0.5, 1, 1.5, 2, 2, 2.5, 2, 2, 2.5, 3, 3.5, 3.5, 3, 2, 1.5, 1, 0],
    parametricPoints: [
      { id: 1, freq: 45, gain: 2.5, q: 0.95, type: 'BELL', enabled: true },
      { id: 2, freq: 80, gain: 2.0, q: 1.0, type: 'BELL', enabled: true },
      { id: 3, freq: 250, gain: -1.5, q: 1.3, type: 'BELL', enabled: true },
      { id: 4, freq: 3150, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 2.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 6, freq: 16000, gain: 1.0, q: 0.8, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 2.0,
      midDb: 0.5,
      highDb: 1.5,
      bassBoostPct: 45,
      subsonicHz: 25,
      subBassDb: 3.5,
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
      widthPct: 16
    }
  },
  {
    id: 'factory-dance-edm',
    name: 'แดนซ์ EDM (Dance / Club EDM)',
    category: 'Outdoor',
    description: 'จูน V-Shape สไตล์ผับ/แดนซ์ ซับเบสลงลึก กระเดื่องพุ่ง กลางโปร่ง ปลายแหลมระยิบ',
    isFactory: true,
    linkLR: true,
    eq30Bands: [3.5, 4.5, 5.5, 5.5, 4.5, 3.5, 2.5, 0.5, -1, -1.5, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 1.5, 2, 2, 2.5, 3, 3, 3.5, 3.5, 3, 2.5, 2, 1.5, 1],
    parametricPoints: [
      { id: 1, freq: 48, gain: 2.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 2, freq: 200, gain: -1.5, q: 1.25, type: 'BELL', enabled: true },
      { id: 3, freq: 1000, gain: 0.5, q: 1.0, type: 'BELL', enabled: true },
      { id: 4, freq: 4000, gain: 2.0, q: 1.1, type: 'BELL', enabled: true },
      { id: 5, freq: 8000, gain: 2.5, q: 0.9, type: 'BELL', enabled: true },
      { id: 6, freq: 14000, gain: 1.5, q: 0.85, type: 'BELL', enabled: true }
    ],
    mixer: {
      lowDb: 1.5,
      midDb: 0.0,
      highDb: 2.0,
      bassBoostPct: 30,
      subsonicHz: 25,
      subBassDb: 2.5,
      limiterEnabled: true
    },
    dynamics: {
      mbcEnabled: true,
      thresholdDb: -10,
      ratio: 2.6,
      kneeDb: 5.0,
      attackMs: 14
    },
    spatial: {
      enabled: true,
      widthPct: 26
    }
  }
];
