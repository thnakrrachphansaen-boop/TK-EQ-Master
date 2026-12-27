import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ConsoleTab,
  BandMode,
  ParametricPoint,
  AudioPreset,
  BUILTIN_PRESETS,
  DEFAULT_PARAM_POINTS,
  AudioLevels,
  NowPlayingTrack,
  AbCompareMode,
  ConsoleTuningState,
  AudioHealthDiagnostics,
  InputMeterLevels,
  SystemCaptureStatus
} from './types/dsp';
import type { MbcBandConfig, MbcProcessorMode } from './types/mbc';
import { DEFAULT_MBC_BANDS, cloneMbcBands } from './types/mbc';
import { AudioDspEngine } from './services/audioDspEngine';
import { AudioDspPlugin } from './plugins/audioDsp';
import { useConsoleHistory } from './hooks/useConsoleHistory';
import { ConsoleHeader } from './components/header/ConsoleHeader';
import { TouchLockOverlay } from './components/common/TouchLockOverlay';
import { MixerView } from './components/mixer/MixerView';
import { Eq30View } from './components/eq30/Eq30View';
import { ParametricView } from './components/param/ParametricView';
import { ConsoleView } from './components/console/ConsoleView';
import { DynamicsView } from './components/dynamics/DynamicsView';
import { SpatialView, FxPresetId } from './components/spatial/SpatialView';
import { PresetsView } from './components/presets/PresetsView';
import { PresetQrModal } from './components/presets/PresetQrModal';
import { SignalVuView } from './components/signal/SignalVuView';
import { SystemAudioDiagnosticsPanel } from './components/signal/SystemAudioDiagnosticsPanel';
import { CrossoverView } from './components/xover/CrossoverView';
import { SubLabView } from './components/sublab/SubLabView';
import { RoutingView } from './components/routing/RoutingView';
import { RtaSpeed } from './utils/rtaAnalyzer';
import { getTranslation, LanguageCode } from './i18n/translations';
import { DecodedDspConfig, decodeSharedDspInput } from './utils/presetShareCodec';
import { StudioSplashIntro } from './components/common/StudioSplashIntro';
import { Smartphone } from 'lucide-react';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';

const PERSISTED_STATE_KEY = 'tk_eq_master_state_v1';

interface PersistedAppState {
  version: 1;
  activeTab: ConsoleTab;
  masterDspOn: boolean;
  abCompareMode: AbCompareMode;
  linkLR: boolean;
  eqBandMode: BandMode;
  eqFineTune: boolean;
  selectedPresetId: string;
  lVol: number;
  rVol: number;
  bandsL: number[];
  bandsR: number[];
  paramPoints: ParametricPoint[];
  mbcEnabled: boolean;
  limiterEnabled: boolean;
  autoMakeupEnabled: boolean;
  headroomMode: boolean;
  compThreshold: number;
  compRatio: number;
  compKnee: number;
  compAttackMs: number;
  mbcBands: MbcBandConfig[];
  mbcProcessorMode: MbcProcessorMode;
  crossoverActive: boolean;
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
  fxEnabled: boolean;
  virtualizerEnabled: boolean;
  fxPreset: FxPresetId;
  reverbTime: number;
  echoDelay: number;
  echoFeedback: number;
  fxMix: number;
  superDspOn: boolean;
  micLevelDb: number;
  channelSends: Record<string, number>;
  channelMutes: Record<string, boolean>;
}

const VALID_TABS: ConsoleTab[] = [
  'MIXER', 'EQ 30', 'PARAM', 'CONSOLE', 'PRESETS', 'FX / DSP',
  'DYNAMICS', 'SPATIAL', 'VU / SIGNAL', 'XOVER', 'SUB LAB', 'ROUTING'
];

const VALID_BAND_MODES: BandMode[] = ['EQ 5', 'EQ 10', 'EQ 15', 'EQ 30', 'EQ 31', 'EQ 35', 'EQ 45', 'EQ 60', 'EQ 100'];

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function loadPersistedAppState(): Partial<PersistedAppState> {
  try {
    const raw = localStorage.getItem(PERSISTED_STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};

    const sanitizeBands = (arr: unknown): number[] | undefined =>
      Array.isArray(arr) && arr.length === 30
        ? arr.map((v) => clampNum(v, -12, 12, 0))
        : undefined;
    const sanitizeMbcBands = (arr: unknown): MbcBandConfig[] | undefined => {
      if (!Array.isArray(arr) || arr.length !== 10) return undefined;
      const sanitized = arr.map((raw, index) => {
        const value = raw && typeof raw === 'object' ? raw as Partial<MbcBandConfig> : {};
        const fallback = DEFAULT_MBC_BANDS[index];
        return {
          ...fallback,
          enabled: typeof value.enabled === 'boolean' ? value.enabled : fallback.enabled,
          cutoffHz: clampNum(value.cutoffHz, 20, 22000, fallback.cutoffHz),
          thresholdDb: clampNum(value.thresholdDb, -80, 0, fallback.thresholdDb),
          ratio: clampNum(value.ratio, 1, 20, fallback.ratio),
          kneeDb: clampNum(value.kneeDb, 0, 40, fallback.kneeDb),
          attackMs: clampNum(value.attackMs, 0.1, 500, fallback.attackMs),
          releaseMs: clampNum(value.releaseMs, 1, 5000, fallback.releaseMs),
          makeupGainDb: clampNum(value.makeupGainDb, -24, 24, fallback.makeupGainDb)
        };
      });
      return sanitized.every((band, index) => index === 0 || band.cutoffHz > sanitized[index - 1].cutoffHz)
        ? sanitized
        : undefined;
    };

    return {
      activeTab: VALID_TABS.includes(parsed.activeTab) ? parsed.activeTab : undefined,
      masterDspOn: typeof parsed.masterDspOn === 'boolean' ? parsed.masterDspOn : undefined,
      abCompareMode: parsed.abCompareMode === 'A' || parsed.abCompareMode === 'B' ? parsed.abCompareMode : undefined,
      linkLR: typeof parsed.linkLR === 'boolean' ? parsed.linkLR : undefined,
      eqBandMode: VALID_BAND_MODES.includes(parsed.eqBandMode) ? parsed.eqBandMode : undefined,
      eqFineTune: typeof parsed.eqFineTune === 'boolean' ? parsed.eqFineTune : undefined,
      selectedPresetId: typeof parsed.selectedPresetId === 'string' ? parsed.selectedPresetId : undefined,
      lVol: typeof parsed.lVol === 'number' ? clampNum(parsed.lVol, -18, 6, 0) : undefined,
      rVol: typeof parsed.rVol === 'number' ? clampNum(parsed.rVol, -18, 6, 0) : undefined,
      bandsL: sanitizeBands(parsed.bandsL),
      bandsR: sanitizeBands(parsed.bandsR),
      paramPoints: Array.isArray(parsed.paramPoints) && parsed.paramPoints.length > 0 ? parsed.paramPoints : undefined,
      mbcEnabled: typeof parsed.mbcEnabled === 'boolean' ? parsed.mbcEnabled : undefined,
      limiterEnabled: typeof parsed.limiterEnabled === 'boolean' ? parsed.limiterEnabled : undefined,
      autoMakeupEnabled: typeof parsed.autoMakeupEnabled === 'boolean' ? parsed.autoMakeupEnabled : undefined,
      headroomMode: typeof parsed.headroomMode === 'boolean' ? parsed.headroomMode : undefined,
      compThreshold: typeof parsed.compThreshold === 'number' ? clampNum(parsed.compThreshold, -40, 0, -18) : undefined,
      compRatio: typeof parsed.compRatio === 'number' ? clampNum(parsed.compRatio, 1, 20, 2) : undefined,
      compKnee: typeof parsed.compKnee === 'number' ? clampNum(parsed.compKnee, 0, 12, 6) : undefined,
      compAttackMs: typeof parsed.compAttackMs === 'number' ? clampNum(parsed.compAttackMs, 1, 100, 30) : undefined,
      mbcBands: sanitizeMbcBands(parsed.mbcBands),
      mbcProcessorMode: parsed.mbcProcessorMode === 'NATIVE_SESSION_0' ? 'NATIVE_SESSION_0' : 'APP_DSP',
      crossoverActive: typeof parsed.crossoverActive === 'boolean' ? parsed.crossoverActive : undefined,
      crossoverFreq: typeof parsed.crossoverFreq === 'number' ? clampNum(parsed.crossoverFreq, 40, 250, 120) : undefined,
      subsonicFreq: typeof parsed.subsonicFreq === 'number' ? clampNum(parsed.subsonicFreq, 0, 50, 20) : undefined,
      bassBoostEnabled: typeof parsed.bassBoostEnabled === 'boolean' ? parsed.bassBoostEnabled : undefined,
      bassBoostGain: typeof parsed.bassBoostGain === 'number' ? clampNum(parsed.bassBoostGain, 0, 12, 0) : undefined,
      bassBoostFreq: typeof parsed.bassBoostFreq === 'number' ? clampNum(parsed.bassBoostFreq, 30, 150, 63) : undefined,
      subBassDb: typeof parsed.subBassDb === 'number' ? clampNum(parsed.subBassDb, 0, 15, 0) : undefined,
      lowTrimDb: typeof parsed.lowTrimDb === 'number' ? clampNum(parsed.lowTrimDb, -12, 12, 0) : undefined,
      midTrimDb: typeof parsed.midTrimDb === 'number' ? clampNum(parsed.midTrimDb, -12, 12, 0) : undefined,
      highTrimDb: typeof parsed.highTrimDb === 'number' ? clampNum(parsed.highTrimDb, -12, 12, 0) : undefined,
      stereoWidth: typeof parsed.stereoWidth === 'number' ? clampNum(parsed.stereoWidth, 0, 200, 100) : undefined,
      fxEnabled: typeof parsed.fxEnabled === 'boolean' ? parsed.fxEnabled : undefined,
      virtualizerEnabled: typeof parsed.virtualizerEnabled === 'boolean' ? parsed.virtualizerEnabled : undefined,
      fxPreset:
        parsed.fxPreset === 'STUDIO' ||
        parsed.fxPreset === 'CLUB_DELAY' ||
        parsed.fxPreset === 'STADIUM_REVERB' ||
        parsed.fxPreset === 'VOCAL_AIR' ||
        parsed.fxPreset === 'CUSTOM'
          ? parsed.fxPreset
          : undefined,
      reverbTime: typeof parsed.reverbTime === 'number' ? clampNum(parsed.reverbTime, 0.2, 8, 1.2) : undefined,
      echoDelay: typeof parsed.echoDelay === 'number' ? clampNum(parsed.echoDelay, 50, 800, 120) : undefined,
      echoFeedback: typeof parsed.echoFeedback === 'number' ? clampNum(parsed.echoFeedback, 0, 80, 20) : undefined,
      fxMix: typeof parsed.fxMix === 'number' ? clampNum(parsed.fxMix, 0, 100, 28) : undefined,
      superDspOn: typeof parsed.superDspOn === 'boolean' ? parsed.superDspOn : undefined,
      micLevelDb: typeof parsed.micLevelDb === 'number' ? clampNum(parsed.micLevelDb, -36, 12, -18) : undefined,
      channelSends:
        parsed.channelSends && typeof parsed.channelSends === 'object'
          ? (parsed.channelSends as Record<string, number>)
          : undefined,
      channelMutes:
        parsed.channelMutes && typeof parsed.channelMutes === 'object'
          ? (parsed.channelMutes as Record<string, boolean>)
          : undefined
    };
  } catch {
    return {};
  }
}

export default function App() {
  const engine = AudioDspEngine.getInstance();
  const [savedInit] = useState<Partial<PersistedAppState>>(() => loadPersistedAppState());

  // Multi-Language i18n State (persisted in localStorage)
  const [language, setLanguage] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('mixer360_lang');
    return saved === 'th' || saved === 'en' || saved === 'lo' ? saved : 'th';
  });
  const t = getTranslation(language);

  const handleChangeLanguage = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    localStorage.setItem('mixer360_lang', nextLang);
  };

  // Navigation & EQ Mode State
  const [activeTab, setActiveTab] = useState<ConsoleTab>(() => savedInit.activeTab ?? 'MIXER');
  const tabHistoryRef = useRef<ConsoleTab[]>(
    savedInit.activeTab && savedInit.activeTab !== 'MIXER' ? ['MIXER', savedInit.activeTab] : ['MIXER']
  );

  const handleSelectTab = useCallback((nextTab: ConsoleTab) => {
    setActiveTab((prev) => {
      if (prev === nextTab) return prev;
      const stack = tabHistoryRef.current;
      if (stack[stack.length - 1] !== nextTab) {
        stack.push(nextTab);
        if (stack.length > 24) {
          stack.splice(0, stack.length - 24);
        }
      }
      return nextTab;
    });
  }, []);

  const [masterDspOn, setMasterDspOn] = useState<boolean>(() => savedInit.masterDspOn ?? true);
  const [superDspOn, setSuperDspOn] = useState<boolean>(() => savedInit.superDspOn ?? false);
  const [linkLR, setLinkLR] = useState<boolean>(() => savedInit.linkLR ?? true);
  const [eqBandMode, setEqBandMode] = useState<BandMode>(() => savedInit.eqBandMode ?? 'EQ 30');
  const [eqFineTune, setEqFineTune] = useState<boolean>(() => savedInit.eqFineTune ?? false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    () => savedInit.selectedPresetId ?? BUILTIN_PRESETS[0].id
  );

  // Professional startup intro; stable callback prevents the meter loop from restarting its timer.
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  // Workflow & Safety Feature 1: A/B Bypass Compare
  const [abCompareMode, setAbCompareMode] = useState<AbCompareMode>(() => savedInit.abCompareMode ?? 'A');

  // Workflow & Safety Feature 3: Quick Lock Touch
  const [isTouchLocked, setIsTouchLocked] = useState<boolean>(false);

  // Digital Mixer LED Strips Toggle (persisted)
  const [ledBarEnabled, setLedBarEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('mixer360_led_bar_enabled');
    return saved === null ? true : saved === 'true';
  });

  const handleToggleLedBar = () => {
    setLedBarEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('mixer360_led_bar_enabled', String(next));
      return next;
    });
  };

  // Master Output 60-Band RTA Spectrum Overlay Toggle (persisted)
  const [rtaOverlayEnabled, setRtaOverlayEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('mixer360_rta_overlay');
    return saved === null ? true : saved === 'true';
  });
  const [rtaExpanded, setRtaExpanded] = useState<boolean>(false);

  const handleToggleRtaOverlay = () => {
    setRtaOverlayEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('mixer360_rta_overlay', String(next));
      if (next && activeTab !== 'MIXER' && activeTab !== 'CONSOLE') {
        handleSelectTab('MIXER');
      }
      return next;
    });
  };

  const handleChangeRtaSpeed = (speed: RtaSpeed) => {
    const smoothing = speed === 'FAST' ? 0.55 : speed === 'MED' ? 0.72 : 0.86;
    engine.setRtaSmoothing(smoothing);
  };

  // Audio Volumes & Gains
  const [lVol, setLVol] = useState<number>(() => savedInit.lVol ?? 0);
  const [rVol, setRVol] = useState<number>(() => savedInit.rVol ?? 0);
  const [bandsL, setBandsL] = useState<number[]>(() => savedInit.bandsL ?? new Array(30).fill(0));
  const [bandsR, setBandsR] = useState<number[]>(() => savedInit.bandsR ?? new Array(30).fill(0));

  // Parametric Points
  const [paramPoints, setParamPoints] = useState<ParametricPoint[]>(
    () => savedInit.paramPoints ?? JSON.parse(JSON.stringify(DEFAULT_PARAM_POINTS))
  );

  // Dynamics, Filter & Mixer Level settings
  const [mbcEnabled, setMbcEnabled] = useState<boolean>(() =>
    (savedInit.mbcEnabled ?? false) && savedInit.mbcProcessorMode === 'NATIVE_SESSION_0'
  );
  const [limiterEnabled, setLimiterEnabled] = useState<boolean>(() => savedInit.limiterEnabled ?? true);
  const [autoMakeupEnabled, setAutoMakeupEnabled] = useState<boolean>(() => savedInit.autoMakeupEnabled ?? true);
  const [headroomMode, setHeadroomMode] = useState<boolean>(() => savedInit.headroomMode ?? false);
  const [compThreshold, setCompThreshold] = useState<number>(() => savedInit.compThreshold ?? -18);
  const [compRatio, setCompRatio] = useState<number>(() => savedInit.compRatio ?? 2.0);
  const [compKnee, setCompKnee] = useState<number>(() => savedInit.compKnee ?? 6.0);
  const [compAttackMs, setCompAttackMs] = useState<number>(() => savedInit.compAttackMs ?? 30);
  const [mbcBands, setMbcBands] = useState<MbcBandConfig[]>(() => cloneMbcBands(savedInit.mbcBands ?? DEFAULT_MBC_BANDS));
  const [mbcProcessorMode, setMbcProcessorMode] = useState<MbcProcessorMode>(() => savedInit.mbcProcessorMode ?? 'APP_DSP');
  const [mbcMeters, setMbcMeters] = useState<number[] | null>(null);
  const [nativeMbcStatus, setNativeMbcStatus] = useState<string>('Native MBC not selected');
  const [crossoverValidation, setCrossoverValidation] = useState<Awaited<ReturnType<AudioDspEngine['validateMbcCrossover']>>>(null);
  const [crossoverActive, setCrossoverActive] = useState<boolean>(() => savedInit.crossoverActive ?? false);
  const [crossoverFreq, setCrossoverFreq] = useState<number>(() => savedInit.crossoverFreq ?? 120);
  const [subsonicFreq, setSubsonicFreq] = useState<number>(() => savedInit.subsonicFreq ?? 20);
  const [bassBoostEnabled, setBassBoostEnabled] = useState<boolean>(
    () => savedInit.bassBoostEnabled ?? ((savedInit.bassBoostGain ?? 0) > 0)
  );
  const [bassBoostGain, setBassBoostGain] = useState<number>(() => savedInit.bassBoostGain ?? 0);
  const [bassBoostFreq, setBassBoostFreq] = useState<number>(() => savedInit.bassBoostFreq ?? 63);
  const [subBassDb, setSubBassDb] = useState<number>(() => savedInit.subBassDb ?? 0);
  const [lowTrimDb, setLowTrimDb] = useState<number>(() => savedInit.lowTrimDb ?? 0);
  const [midTrimDb, setMidTrimDb] = useState<number>(() => savedInit.midTrimDb ?? 0);
  const [highTrimDb, setHighTrimDb] = useState<number>(() => savedInit.highTrimDb ?? 0);
  const [stereoWidth, setStereoWidth] = useState<number>(() => savedInit.stereoWidth ?? 100);

  // Real-Time Digital FX Bus State (persists across tabs, synced live to Web Audio FX bus)
  const [fxEnabled, setFxEnabled] = useState<boolean>(() => savedInit.fxEnabled ?? false);
  const [virtualizerEnabled, setVirtualizerEnabled] = useState<boolean>(() => savedInit.virtualizerEnabled ?? true);
  const [fxPreset, setFxPreset] = useState<FxPresetId>(() => savedInit.fxPreset ?? 'STUDIO');
  const [reverbTime, setReverbTime] = useState<number>(() => savedInit.reverbTime ?? 1.2);
  const [echoDelay, setEchoDelay] = useState<number>(() => savedInit.echoDelay ?? 120);
  const [echoFeedback, setEchoFeedback] = useState<number>(() => savedInit.echoFeedback ?? 20);
  const [fxMix, setFxMix] = useState<number>(() => savedInit.fxMix ?? 28);
  const [micLevelDb, setMicLevelDb] = useState<number>(() => savedInit.micLevelDb ?? -18);
  const [channelSends, setChannelSends] = useState<Record<string, number>>(
    () =>
      savedInit.channelSends ?? {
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
      }
  );
  const [channelMutes, setChannelMutes] = useState<Record<string, boolean>>(
    () => savedInit.channelMutes ?? {}
  );

  // Presets Bank initialized with BUILTIN_PRESETS + persisted user custom presets below
  const [presets, setPresets] = useState<AudioPreset[]>(() => {
    try {
      const savedCustom = localStorage.getItem('mixer360_custom_presets');
      if (savedCustom) {
        const parsed = JSON.parse(savedCustom);
        if (Array.isArray(parsed)) {
          const factoryIds = new Set(BUILTIN_PRESETS.map((p) => p.id));
          const customOnly = parsed.filter(
            (p: AudioPreset) => p && !p.isFactory && !factoryIds.has(p.id)
          );
          return [...BUILTIN_PRESETS, ...customOnly];
        }
      }
    } catch {
      // Ignore malformed storage
    }
    return BUILTIN_PRESETS;
  });

  // Workflow & Safety Feature 2: Undo / Redo History Stack (up to 30 steps)
  const initialHistoryState: ConsoleTuningState = {
    bandsL,
    bandsR,
    lVol,
    rVol,
    linkLR,
    paramPoints,
    mbcEnabled,
    mbcBands,
    limiterEnabled,
    crossoverFreq,
    subsonicFreq,
    bassBoostEnabled,
    bassBoostGain,
    bassBoostFreq,
    subBassDb,
    lowTrimDb,
    midTrimDb,
    highTrimDb,
    stereoWidth,
    superDspOn,
    micLevelDb,
    fxMixPct: fxMix,
    channelSends,
    channelMutes
  };

  const { canUndo, canRedo, undo, redo, recordSnapshot } = useConsoleHistory(initialHistoryState);

  // Helper to snapshot current state
  const getCurrentStateSnapshot = useCallback((): ConsoleTuningState => {
    return {
      bandsL: [...bandsL],
      bandsR: [...bandsR],
      lVol,
      rVol,
      linkLR,
      paramPoints: JSON.parse(JSON.stringify(paramPoints)),
      mbcEnabled,
      mbcBands: cloneMbcBands(mbcBands),
      limiterEnabled,
      crossoverFreq,
      subsonicFreq,
      bassBoostEnabled,
      bassBoostGain,
      bassBoostFreq,
      subBassDb,
      lowTrimDb,
      midTrimDb,
      highTrimDb,
      stereoWidth,
      superDspOn,
      micLevelDb,
      fxMixPct: fxMix,
      channelSends: { ...channelSends },
      channelMutes: { ...channelMutes }
    };
  }, [
    bandsL,
    bandsR,
    lVol,
    rVol,
    linkLR,
    paramPoints,
    mbcEnabled,
    mbcBands,
    limiterEnabled,
    crossoverFreq,
    subsonicFreq,
    bassBoostEnabled,
    bassBoostGain,
    bassBoostFreq,
    subBassDb,
    lowTrimDb,
    midTrimDb,
    highTrimDb,
    stereoWidth,
    superDspOn,
    micLevelDb,
    fxMix,
    channelSends,
    channelMutes
  ]);

  // Apply restored snapshot from Undo/Redo into UI and AudioDsp engine
  const applySnapshotToConsole = useCallback(
    (st: ConsoleTuningState) => {
      setBandsL([...st.bandsL]);
      setBandsR([...st.bandsR]);
      setLVol(st.lVol);
      setRVol(st.rVol);
      setLinkLR(st.linkLR);
      setParamPoints(JSON.parse(JSON.stringify(st.paramPoints)));
      const restoredBands = st.mbcBands ? cloneMbcBands(st.mbcBands) : mbcBands;
      const restoredCrossoverChanged = restoredBands.some((band, index) => band.cutoffHz !== mbcBands[index]?.cutoffHz);
      if (restoredCrossoverChanged) setCrossoverValidation(null);
      const restoredMbcEnabled = st.mbcEnabled &&
        (mbcProcessorMode === 'NATIVE_SESSION_0' || (!restoredCrossoverChanged && crossoverValidation?.passed === true));
      setMbcEnabled(restoredMbcEnabled);
      if (st.mbcBands) {
        setMbcBands(cloneMbcBands(st.mbcBands));
        engine.setMbcBands(st.mbcBands);
      }
      setLimiterEnabled(st.limiterEnabled);
      setCrossoverFreq(st.crossoverFreq);
      setSubsonicFreq(st.subsonicFreq);
      setBassBoostEnabled(st.bassBoostEnabled);
      setBassBoostGain(st.bassBoostGain);
      setBassBoostFreq(st.bassBoostFreq);
      setSubBassDb(st.subBassDb);
      setLowTrimDb(st.lowTrimDb);
      setMidTrimDb(st.midTrimDb);
      setHighTrimDb(st.highTrimDb);
      setStereoWidth(st.stereoWidth);
      if (typeof st.superDspOn === 'boolean') {
        setSuperDspOn(st.superDspOn);
        engine.setSuperDsp(st.superDspOn);
      }
      if (typeof st.micLevelDb === 'number') {
        setMicLevelDb(st.micLevelDb);
        engine.setMicLevel(st.micLevelDb, st.channelMutes?.mic_level !== true);
      }
      if (typeof st.fxMixPct === 'number') {
        setFxMix(st.fxMixPct);
      }
      if (st.channelSends) {
        setChannelSends({ ...st.channelSends });
        Object.entries(st.channelSends).forEach(([id, pct]) => {
          engine.setChannelSend(id, pct, st.channelMutes?.[id] !== true);
        });
      }
      if (st.channelMutes) {
        setChannelMutes({ ...st.channelMutes });
        Object.entries(st.channelMutes).forEach(([id, muted]) => {
          engine.setChannelMute(id, muted);
        });
      }

      // Push restored values to AudioDsp engine immediately
      st.bandsL.forEach((g, idx) => engine.setBandGain('L', idx, g));
      st.bandsR.forEach((g, idx) => engine.setBandGain('R', idx, g));
      engine.syncStoredTuning(st.bandsL, st.bandsR, st.bassBoostGain, st.bassBoostEnabled);
      engine.setChannelVolume('L', st.lVol);
      engine.setChannelVolume('R', st.rVol);
      st.paramPoints.forEach((p, idx) => engine.updateParamPoint(idx, p));
      engine.setMbcBands(restoredBands);
      engine.setMbcEnabled(restoredMbcEnabled);
      if (mbcProcessorMode === 'NATIVE_SESSION_0') {
        void AudioDspPlugin.setNativeMbc({ enabled: restoredMbcEnabled, bands: restoredBands });
      }
      engine.setLimiterEnabled(st.limiterEnabled);
      engine.setCrossover(st.crossoverFreq, crossoverActive ? 'LOWPASS' : 'BYPASS');
      engine.setSubsonic(st.subsonicFreq);
      engine.setBassBoost(st.bassBoostFreq, st.bassBoostGain, st.bassBoostEnabled);
      engine.setMixerTone('low', st.lowTrimDb);
      engine.setMixerTone('mid', st.midTrimDb);
      engine.setMixerTone('high', st.highTrimDb);
      engine.setMixerTone('subbass', st.subBassDb);
      engine.setStereoWidth(st.stereoWidth);

      // Sync to Native Android Capacitor Plugin
      AudioDspPlugin.setAllBands({ channel: 'L', gains: st.bandsL });
      AudioDspPlugin.setAllBands({ channel: 'R', gains: st.bandsR });
      AudioDspPlugin.setVolume({ channel: 'L', gainDb: st.lVol });
      AudioDspPlugin.setVolume({ channel: 'R', gainDb: st.rVol });
      AudioDspPlugin.setBassBoost({
        enabled: st.bassBoostEnabled && st.bassBoostGain > 0,
        strength: (st.bassBoostGain / 12) * 1000
      });
    },
    [engine, crossoverActive, mbcBands, mbcProcessorMode, crossoverValidation]
  );

  const handleUndo = () => {
    const prevState = undo();
    if (prevState) {
      applySnapshotToConsole(prevState);
    }
  };

  const handleRedo = () => {
    const nextState = redo();
    if (nextState) {
      applySnapshotToConsole(nextState);
    }
  };

  // Toggle A/B Bypass Compare
  const handleToggleAbCompare = () => {
    const nextMode: AbCompareMode = abCompareMode === 'A' ? 'B' : 'A';
    setAbCompareMode(nextMode);
    engine.syncStoredTuning(bandsL, bandsR, bassBoostGain, bassBoostEnabled);
    engine.setAbCompareMode(nextMode);
  };

  // Toggle Quick Lock Touch
  const handleToggleTouchLock = () => {
    setIsTouchLocked((prev) => !prev);
  };

  // Metering & Realtime Analyser Levels
  const [levels, setLevels] = useState<AudioLevels>({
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
  });
  const [fftData, setFftData] = useState<Uint8Array<ArrayBuffer> | null>(null);
  const [rtaFftData, setRtaFftData] = useState<Uint8Array<ArrayBuffer> | null>(null);
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [isLineInActive, setIsLineInActive] = useState<boolean>(false);
  const [systemCaptureStatus, setSystemCaptureStatus] = useState<SystemCaptureStatus>('idle');
  const [inputLevels, setInputLevels] = useState<InputMeterLevels>({
    leftPeakDb: -60,
    rightPeakDb: -60,
    leftRmsDb: -60,
    rightRmsDb: -60,
    clipping: false,
    active: false
  });
  const [outputDeviceLabel, setOutputDeviceLabel] = useState<string | undefined>(undefined);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [diagnostics, setDiagnostics] = useState<AudioHealthDiagnostics>(() => engine.getDiagnostics());

  // Now Playing metadata
  const [nowPlaying, setNowPlaying] = useState<NowPlayingTrack>({
    title: '',
    artist: '',
    album: '',
    sourceApp: 'No active media session',
    duration: 0,
    currentTime: 0,
    isPlaying: false,
    sampleRate: 48000,
    bitDepth: 24,
    channels: 2
  });

  // Keep the source-app card synchronized with Android MediaSessionManager.
  // Missing notification-listener access is reported as unavailable, never as fake playback.
  useEffect(() => {
    let disposed = false;
    const refreshNowPlaying = async () => {
      if (!Capacitor.isNativePlatform()) return;
      try {
        const meta = await AudioDspPlugin.getMediaSessionStatus();
        if (disposed) return;
        setNowPlaying((prev) => ({
          ...prev,
          title: meta.title,
          artist: meta.artist,
          album: meta.album,
          sourceApp: meta.diagnostic || meta.sourceApp,
          isPlaying: meta.isPlaying
        }));
      } catch {
        if (disposed) return;
        setNowPlaying((prev) => ({ ...prev, sourceApp: 'Media session access unavailable', isPlaying: false }));
      }
    };
    void refreshNowPlaying();
    const timer = window.setInterval(() => { void refreshNowPlaying(); }, 3000);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, []);

  // Mobile portrait orientation detector
  const [isPortrait, setIsPortrait] = useState<boolean>(false);
  const [dismissPortraitWarning, setDismissPortraitWarning] = useState<boolean>(false);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortrait(portrait);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Configure Capacitor SystemBars on native Android/iOS platforms
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => {
      // Ignore if running on older WebView fallback
    });
    SystemBars.show().catch(() => {
      // Ignore
    });
  }, []);

  // Refs for stable RAF loop & zero-allocation double-buffered FFT updates
  const animationFrameRef = useRef<number | null>(null);
  const lastMeterUpdateRef = useRef<number>(0);
  const lastDiagUpdateRef = useRef<number>(0);
  const settleFramesRef = useRef<number>(0);
  const activeTabRef = useRef<ConsoleTab>(activeTab);
  const ledBarEnabledRef = useRef<boolean>(ledBarEnabled);
  const rtaOverlayEnabledRef = useRef<boolean>(rtaOverlayEnabled);
  const fftDoubleBufferRef = useRef<[Uint8Array<ArrayBuffer> | null, Uint8Array<ArrayBuffer> | null]>([
    null,
    null
  ]);
  const rtaDoubleBufferRef = useRef<[Uint8Array<ArrayBuffer> | null, Uint8Array<ArrayBuffer> | null]>([
    null,
    null
  ]);
  const fftPingPongIdxRef = useRef<0 | 1>(0);
  const [idlePhase, setIdlePhase] = useState<number>(0);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    ledBarEnabledRef.current = ledBarEnabled;
  }, [ledBarEnabled]);

  useEffect(() => {
    rtaOverlayEnabledRef.current = rtaOverlayEnabled;
  }, [rtaOverlayEnabled]);

  // One-time startup hydration of AudioDspEngine & Native Android Capacitor Plugin from restored state
  useEffect(() => {
    const startupMbcEnabled = mbcEnabled && mbcProcessorMode === 'NATIVE_SESSION_0';
    if (mbcEnabled && mbcProcessorMode === 'APP_DSP') setMbcEnabled(false);
    engine.hydrateFullState({
      masterDspOn,
      abCompareMode,
      bandsL,
      bandsR,
      lVol,
      rVol,
      paramPoints,
      mbcEnabled: startupMbcEnabled,
      mbcBands,
      mbcProcessorMode,
      limiterEnabled,
      autoMakeupEnabled,
      headroomTrimDb: headroomMode ? -2.0 : 0,
      crossoverFreq,
      crossoverMode: crossoverActive ? 'LOWPASS' : 'BYPASS',
      subsonicFreq,
      bassBoostEnabled,
      bassBoostGain,
      bassBoostFreq,
      subBassGain: subBassDb,
      lowTrimDb,
      midTrimDb,
      highTrimDb,
      stereoWidth,
      compThreshold,
      compRatio,
      compKnee,
      compAttackMs,
      fxEnabled,
      fxVirtualizer: virtualizerEnabled,
      fxPreset,
      fxReverbTime: reverbTime,
      fxEchoDelayMs: echoDelay,
      fxEchoFeedbackPct: echoFeedback,
      fxMixPct: fxMix,
      superDspOn,
      micLevelDb,
      channelSends,
      channelMutes
    });

    engine.setMbcProcessorMode(mbcProcessorMode);
    engine.setEqBandMode(eqBandMode);
    AudioDspPlugin.setMasterDsp({ enabled: masterDspOn });
    AudioDspPlugin.setAllBands({ channel: 'L', gains: bandsL });
    AudioDspPlugin.setAllBands({ channel: 'R', gains: bandsR });
    AudioDspPlugin.setVolume({ channel: 'L', gainDb: lVol });
    AudioDspPlugin.setVolume({ channel: 'R', gainDb: rVol });
    AudioDspPlugin.setBassBoost({
      enabled: bassBoostEnabled && bassBoostGain > 0,
      strength: (bassBoostGain / 12) * 1000
    });
    AudioDspPlugin.setLimiter({ enabled: limiterEnabled });
    AudioDspPlugin.setNativeMbc({
      enabled: mbcProcessorMode === 'NATIVE_SESSION_0' && mbcEnabled,
      bands: mbcBands
    }).then((result) => {
      setNativeMbcStatus(result.note || result.mode);
      if (mbcProcessorMode === 'NATIVE_SESSION_0' && !result.configured) {
        setMbcProcessorMode('APP_DSP');
        engine.setMbcProcessorMode('APP_DSP');
        engine.setMbcEnabled(false);
        setMbcEnabled(false);
        showAppToast('Native MBC ไม่รองรับบนอุปกรณ์นี้ — เปลี่ยนเป็น App DSP; ต้องตรวจ LR4 ก่อนเปิด MBC');
      }
    }).catch(() => {
      setNativeMbcStatus('Native MBC configuration failed');
      if (mbcProcessorMode === 'NATIVE_SESSION_0') {
        setMbcProcessorMode('APP_DSP');
        engine.setMbcProcessorMode('APP_DSP');
        engine.setMbcEnabled(false);
        setMbcEnabled(false);
      }
    });
    AudioDspPlugin.setVirtualizer({
      enabled: stereoWidth !== 100,
      strength: (stereoWidth / 200) * 1000
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build & persist full console state automatically (debounced + immediate flush on background/unload)
  const latestPersistedStateRef = useRef<PersistedAppState | null>(null);
  const currentPersistedPayload: PersistedAppState = {
    version: 1,
    activeTab,
    masterDspOn,
    abCompareMode,
    linkLR,
    eqBandMode,
    eqFineTune,
    selectedPresetId,
    lVol,
    rVol,
    bandsL,
    bandsR,
    paramPoints,
    mbcEnabled,
    mbcBands,
    mbcProcessorMode,
    limiterEnabled,
    autoMakeupEnabled,
    headroomMode,
    compThreshold,
    compRatio,
    compKnee,
    compAttackMs,
    crossoverActive,
    crossoverFreq,
    subsonicFreq,
    bassBoostEnabled,
    bassBoostGain,
    bassBoostFreq,
    subBassDb,
    lowTrimDb,
    midTrimDb,
    highTrimDb,
    stereoWidth,
    fxEnabled,
    virtualizerEnabled,
    fxPreset,
    reverbTime,
    echoDelay,
    echoFeedback,
    fxMix,
    superDspOn,
    micLevelDb,
    channelSends,
    channelMutes
  };
  latestPersistedStateRef.current = currentPersistedPayload;

  const flushPersistedState = useCallback(() => {
    if (!latestPersistedStateRef.current) return;
    try {
      localStorage.setItem(PERSISTED_STATE_KEY, JSON.stringify(latestPersistedStateRef.current));
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(flushPersistedState, 160);
    return () => window.clearTimeout(timer);
  }, [
    flushPersistedState,
    activeTab,
    masterDspOn,
    abCompareMode,
    linkLR,
    eqBandMode,
    eqFineTune,
    selectedPresetId,
    lVol,
    rVol,
    bandsL,
    bandsR,
    paramPoints,
    mbcEnabled,
    mbcBands,
    mbcProcessorMode,
    limiterEnabled,
    autoMakeupEnabled,
    headroomMode,
    compThreshold,
    compRatio,
    compKnee,
    compAttackMs,
    crossoverActive,
    crossoverFreq,
    subsonicFreq,
    bassBoostEnabled,
    bassBoostGain,
    bassBoostFreq,
    subBassDb,
    lowTrimDb,
    midTrimDb,
    highTrimDb,
    stereoWidth,
    fxEnabled,
    virtualizerEnabled,
    fxPreset,
    reverbTime,
    echoDelay,
    echoFeedback,
    fxMix,
    superDspOn,
    micLevelDb,
    channelSends,
    channelMutes
  ]);

  // Automatic AudioContext & DSP recovery on focus return, background resume, or screen unlock + flush persistence
  useEffect(() => {
    const refreshDiagnostics = () => {
      setDiagnostics(engine.getDiagnostics());
      setIsAudioPlaying(engine.isAudioPlaying());
      setIsMicActive(engine.isMicActive());
      setIsLineInActive(engine.isLineInActive());
      setSystemCaptureStatus(engine.getSystemCaptureStatus());
      setInputLevels(engine.getInputMeterLevels());
    };

    const unsubscribe = engine.subscribeStateChange(refreshDiagnostics);

    const handleVisibilityOrResume = () => {
      if (document.visibilityState === 'hidden') {
        flushPersistedState();
        return;
      }
      void engine.ensureResumed().then(() => {
        void engine.tryAutoResumeSystemCapture().finally(refreshDiagnostics);
      });
    };

    const handleForceResume = () => {
      void engine.ensureResumed().then(() => {
        void engine.tryAutoResumeSystemCapture().finally(refreshDiagnostics);
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityOrResume);
    document.addEventListener('resume', handleForceResume);
    window.addEventListener('focus', handleForceResume);
    window.addEventListener('pageshow', handleForceResume);
    window.addEventListener('pagehide', flushPersistedState);
    window.addEventListener('beforeunload', flushPersistedState);

    // Cold-launch recovery: if the user previously opted into System Capture,
    // initiate it as soon as the native app is foregrounded. Android may show
    // its required MediaProjection consent dialog for a fresh session.
    if (Capacitor.isNativePlatform()) {
      void engine.tryAutoResumeSystemCapture().finally(refreshDiagnostics);
    }

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityOrResume);
      document.removeEventListener('resume', handleForceResume);
      window.removeEventListener('focus', handleForceResume);
      window.removeEventListener('pageshow', handleForceResume);
      window.removeEventListener('pagehide', flushPersistedState);
      window.removeEventListener('beforeunload', flushPersistedState);
    };
  }, [engine, flushPersistedState]);

  // Browser / OS Media Session API for lock-screen & background playback continuity
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: nowPlaying.title,
          artist: nowPlaying.artist,
          album: nowPlaying.album
        });
      }
      ms.playbackState = isAudioPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore MediaMetadata errors in unsupported environments
    }

    const safeAction = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported action handlers
      }
    };

    safeAction('play', () => {
      void engine.resumePlayback().then((playing) => {
        setIsAudioPlaying(playing);
      });
    });
    safeAction('pause', () => {
      engine.pauseAudio();
      setIsAudioPlaying(false);
    });
    safeAction('stop', () => {
      engine.stopAudio();
      setIsAudioPlaying(false);
    });

    return () => {
      safeAction('play', null);
      safeAction('pause', null);
      safeAction('stop', null);
    };
  }, [engine, isAudioPlaying, nowPlaying.title, nowPlaying.artist, nowPlaying.album]);

  // Adaptive RAF loop: ~24fps when audio/mic active (zero-GC ping-pong buffers), ~6fps idle pulse
  useEffect(() => {
    let isRunning = true;

    const updateMeters = (timestamp: number) => {
      if (!isRunning) return;

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        animationFrameRef.current = requestAnimationFrame(updateMeters);
        return;
      }

      const audioActive = engine.hasAnyActiveSignalSource();
      if (audioActive) {
        settleFramesRef.current = 40;
      }

      const tab = activeTabRef.current;
      const needsRta =
        ((tab === 'MIXER' || tab === 'CONSOLE') && rtaOverlayEnabledRef.current) ||
        tab === 'VU / SIGNAL';
      const needsIdlePulse = ledBarEnabledRef.current || needsRta;

      const minIntervalMs = audioActive || settleFramesRef.current > 0 ? 42 : 165;

      if (timestamp - lastMeterUpdateRef.current >= minIntervalMs) {
        lastMeterUpdateRef.current = timestamp;

        if (audioActive || settleFramesRef.current > 0) {
          if (!audioActive && settleFramesRef.current > 0) {
            settleFramesRef.current -= 1;
          }

          const currentLevels = engine.getAudioLevels();
          setLevels(currentLevels);
          setIsAudioPlaying(engine.isAudioPlaying());
          setIsLineInActive(engine.isLineInActive());
          setSystemCaptureStatus(engine.getSystemCaptureStatus());
          setInputLevels(engine.getInputMeterLevels());
          setMbcMeters(engine.getMbcGainReduction());

          const slot = fftPingPongIdxRef.current;
          fftPingPongIdxRef.current = slot === 0 ? 1 : 0;

          const nextFft = engine.copyFftDataInto(fftDoubleBufferRef.current[slot]);
          if (nextFft) {
            fftDoubleBufferRef.current[slot] = nextFft;
            setFftData(nextFft);
          }

          if (needsRta) {
            const nextRta = engine.copyRtaFftDataInto(rtaDoubleBufferRef.current[slot]);
            if (nextRta) {
              rtaDoubleBufferRef.current[slot] = nextRta;
              setRtaFftData(nextRta);
            }
          }
        } else {
          setMbcMeters(null);
        }

        if (!audioActive && settleFramesRef.current === 0) setMbcMeters(null);

        if (needsIdlePulse) {
          setIdlePhase((p) => (p + 1) % 3600);
        }

        const diagInterval = tab === 'VU / SIGNAL' ? 350 : 1200;
        if (timestamp - lastDiagUpdateRef.current >= diagInterval) {
          lastDiagUpdateRef.current = timestamp;
          setDiagnostics(engine.getDiagnostics());
        }
      }

      animationFrameRef.current = requestAnimationFrame(updateMeters);
    };

    animationFrameRef.current = requestAnimationFrame(updateMeters);

    return () => {
      isRunning = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [engine]);

  // Master DSP Toggle
  const handleToggleMasterDsp = useCallback(() => {
    setMasterDspOn((prev) => {
      const nextVal = !prev;
      engine.setMasterDsp(nextVal);
      AudioDspPlugin.setMasterDsp({ enabled: nextVal });
      setDiagnostics(engine.getDiagnostics());
      return nextVal;
    });
    recordSnapshot(getCurrentStateSnapshot(), true);
  }, [engine, getCurrentStateSnapshot, recordSnapshot]);

  // SUPER DSP Harmonic / Air Contour Toggle
  const handleToggleSuperDsp = useCallback(() => {
    setSuperDspOn((prev) => {
      const nextVal = !prev;
      engine.setSuperDsp(nextVal);
      recordSnapshot({ ...getCurrentStateSnapshot(), superDspOn: nextVal }, true);
      return nextVal;
    });
  }, [engine, getCurrentStateSnapshot, recordSnapshot]);

  // Band Gain Change
  const handleBandGainChange = (channel: 'L' | 'R' | 'BOTH', index: number, value: number) => {
    let nextBandsL = bandsL;
    let nextBandsR = bandsR;

    if (channel === 'L' || channel === 'BOTH') {
      nextBandsL = [...bandsL];
      nextBandsL[index] = value;
      setBandsL(nextBandsL);
      engine.setBandGain('L', index, value);
      AudioDspPlugin.setBandGain({ channel: 'L', bandIndex: index, gainDb: value });
    }

    if (channel === 'R' || channel === 'BOTH') {
      nextBandsR = [...bandsR];
      nextBandsR[index] = value;
      setBandsR(nextBandsR);
      engine.setBandGain('R', index, value);
      AudioDspPlugin.setBandGain({ channel: 'R', bandIndex: index, gainDb: value });
    }

    engine.syncStoredTuning(nextBandsL, nextBandsR, bassBoostGain, bassBoostEnabled);

    // Debounced history record
    recordSnapshot(
      {
        ...getCurrentStateSnapshot(),
        bandsL: nextBandsL,
        bandsR: nextBandsR
      },
      false
    );
  };

  // Batch Band Gain Change (used by interpolated multi-band modes like EQ 31..EQ 100)
  const handleBatchBandGainChange = (
    channel: 'L' | 'R' | 'BOTH',
    updates: Array<{ index: number; value: number }>
  ) => {
    let nextBandsL = bandsL;
    let nextBandsR = bandsR;

    if (channel === 'L' || channel === 'BOTH') {
      nextBandsL = [...bandsL];
      updates.forEach(({ index, value }) => {
        if (index >= 0 && index < nextBandsL.length) {
          nextBandsL[index] = value;
        }
      });
      setBandsL(nextBandsL);
      engine.setAllBands('L', nextBandsL);
      AudioDspPlugin.setAllBands({ channel: 'L', gains: nextBandsL });
    }

    if (channel === 'R' || channel === 'BOTH') {
      nextBandsR = [...bandsR];
      updates.forEach(({ index, value }) => {
        if (index >= 0 && index < nextBandsR.length) {
          nextBandsR[index] = value;
        }
      });
      setBandsR(nextBandsR);
      engine.setAllBands('R', nextBandsR);
      AudioDspPlugin.setAllBands({ channel: 'R', gains: nextBandsR });
    }

    engine.syncStoredTuning(nextBandsL, nextBandsR, bassBoostGain, bassBoostEnabled);

    recordSnapshot(
      {
        ...getCurrentStateSnapshot(),
        bandsL: nextBandsL,
        bandsR: nextBandsR
      },
      false
    );
  };

  // Master Channel Volumes
  const handleVolumeChange = (channel: 'L' | 'R', value: number) => {
    if (channel === 'L') {
      setLVol(value);
      engine.setChannelVolume('L', value);
      AudioDspPlugin.setVolume({ channel: 'L', gainDb: value });
    } else {
      setRVol(value);
      engine.setChannelVolume('R', value);
      AudioDspPlugin.setVolume({ channel: 'R', gainDb: value });
    }
    recordSnapshot(
      {
        ...getCurrentStateSnapshot(),
        lVol: channel === 'L' ? value : lVol,
        rVol: channel === 'R' ? value : rVol
      },
      false
    );
  };

  // Parametric Points
  const handleUpdateParamPoint = (point: ParametricPoint) => {
    const updated = paramPoints.map((p, idx) => {
      if (p.id === point.id) {
        engine.updateParamPoint(idx, point);
        return point;
      }
      return p;
    });
    setParamPoints(updated);
    recordSnapshot({ ...getCurrentStateSnapshot(), paramPoints: updated }, false);
  };

  const handleAddParamPoint = () => {
    if (paramPoints.length >= 8) return;
    const newId = paramPoints.length + 1;
    const newPoint: ParametricPoint = {
      id: newId,
      freq: Math.min(18000, 1000 * Math.pow(1.8, newId - 3)),
      gain: 0,
      q: 1.0,
      type: 'BELL',
      enabled: true
    };
    const updated = [...paramPoints, newPoint];
    setParamPoints(updated);
    engine.updateParamPoint(paramPoints.length, newPoint);
    recordSnapshot({ ...getCurrentStateSnapshot(), paramPoints: updated }, true);
  };

  const handleRemoveParamPoint = (id: number) => {
    if (paramPoints.length <= 1) return;
    const updated = paramPoints.filter((p) => p.id !== id);
    setParamPoints(updated);
    recordSnapshot({ ...getCurrentStateSnapshot(), paramPoints: updated }, true);
  };

  const handleResetParamPoints = () => {
    const reset = paramPoints.map((p) => ({ ...p, gain: 0 }));
    setParamPoints(reset);
    reset.forEach((p, idx) => engine.updateParamPoint(idx, p));
    recordSnapshot({ ...getCurrentStateSnapshot(), paramPoints: reset }, true);
  };

  // Compressor & Dynamics
  const handleToggleMbc = () => {
    const nextVal = !mbcEnabled;
    if (nextVal && mbcProcessorMode === 'APP_DSP' && !crossoverValidation?.passed) {
      showAppToast('ต้อง Run LR4 Crossover / Phase offline check ให้ผ่านก่อนเปิด MBC');
      return;
    }
    setMbcEnabled(nextVal);
    engine.setMbcEnabled(nextVal);
    if (mbcProcessorMode === 'NATIVE_SESSION_0') {
      void AudioDspPlugin.setNativeMbc({ enabled: nextVal, bands: mbcBands })
        .then((result) => {
          setNativeMbcStatus(result.note || result.mode);
          if (!result.configured) {
            setMbcProcessorMode('APP_DSP');
            engine.setMbcProcessorMode('APP_DSP');
            const fallbackEnabled = nextVal && crossoverValidation?.passed === true;
            setMbcEnabled(fallbackEnabled);
            engine.setMbcEnabled(fallbackEnabled);
            showAppToast('Native MBC ไม่พร้อมใช้งาน — เปลี่ยนเป็น App DSP ตามผลตรวจ LR4');
          }
        });
    }
    recordSnapshot({ ...getCurrentStateSnapshot(), mbcEnabled: nextVal }, true);
  };

  const handleUpdateMbcBand = (index: number, patch: Partial<MbcBandConfig>) => {
    const next = mbcBands.map((band, i) => i === index ? { ...band, ...patch } : band);
    if (next.length !== 10) return;
    for (let i = 1; i < next.length; i++) {
      if (next[i].cutoffHz <= next[i - 1].cutoffHz) {
        showAppToast('Crossover cutoff ต้องเรียงความถี่จากต่ำไปสูง');
        return;
      }
    }
    const nyquist = engine.getSampleRate() / 2;
    if (next.some((band) => band.cutoffHz >= nyquist)) {
      showAppToast('Crossover cutoff ต้องต่ำกว่า Nyquist ของ Audio Engine');
      return;
    }
    setMbcBands(next);
    engine.setMbcBands(next);
    if (typeof patch.cutoffHz === 'number') {
      setCrossoverValidation(null);
      if (mbcProcessorMode === 'APP_DSP' && mbcEnabled) {
        setMbcEnabled(false);
        engine.setMbcEnabled(false);
        showAppToast('เปลี่ยน Crossover แล้ว: ปิด MBC จนกว่าจะตรวจ LR4 ใหม่');
      }
    }
    if (mbcProcessorMode === 'NATIVE_SESSION_0') {
      void AudioDspPlugin.setNativeMbc({ enabled: mbcEnabled, bands: next })
        .then((result) => {
          setNativeMbcStatus(result.note || result.mode);
          if (!result.configured) {
            setMbcProcessorMode('APP_DSP');
            engine.setMbcProcessorMode('APP_DSP');
            const fallbackEnabled = mbcEnabled && crossoverValidation?.passed === true;
            setMbcEnabled(fallbackEnabled);
            engine.setMbcEnabled(fallbackEnabled);
            showAppToast('Native MBC ตั้งค่าไม่สำเร็จ — สลับเป็น App DSP ตามผลตรวจ LR4');
          }
        });
    }
    recordSnapshot({ ...getCurrentStateSnapshot(), mbcBands: next }, false);
  };

  const handleChangeMbcProcessorMode = async (mode: MbcProcessorMode) => {
    if (mode === 'NATIVE_SESSION_0') {
      const result = await AudioDspPlugin.setNativeMbc({ enabled: mbcEnabled, bands: mbcBands });
      setNativeMbcStatus(result.note || result.mode);
      if (!result.configured) {
        setMbcProcessorMode('APP_DSP');
        engine.setMbcProcessorMode('APP_DSP');
        const fallbackEnabled = mbcEnabled && crossoverValidation?.passed === true;
        setMbcEnabled(fallbackEnabled);
        engine.setMbcEnabled(fallbackEnabled);
        showAppToast('Native MBC ใช้งานไม่ได้บนอุปกรณ์นี้ — กลับไปใช้ App DSP LR4 หลังตรวจ Crossover ผ่าน');
        return;
      }
    } else {
      const result = await AudioDspPlugin.setNativeMbc({ enabled: false, bands: mbcBands });
      setNativeMbcStatus(result.note || result.mode);
      if (mbcEnabled && !crossoverValidation?.passed) {
        setMbcEnabled(false);
        engine.setMbcEnabled(false);
        showAppToast('App DSP MBC ถูกปิดไว้จนกว่าจะตรวจ LR4 Crossover ผ่าน');
      }
    }
    setMbcProcessorMode(mode);
    engine.setMbcProcessorMode(mode);
  };

  const handleValidateMbcCrossover = async () => {
    try {
      const result = await engine.validateMbcCrossover();
      setCrossoverValidation(result);
      if (result && !result.passed) showAppToast('LR4 offline crossover validation ไม่ผ่าน — MBC ยังไม่ควรใช้');
      else if (result?.passed) showAppToast('LR4 offline check ผ่าน; ต้องตรวจ Phase กับอุปกรณ์จริงต่อ');
    } catch (error) {
      setCrossoverValidation(null);
      showAppToast(error instanceof Error ? error.message : 'Crossover validation failed');
    }
  };

  const handleToggleLimiter = () => {
    const nextVal = !limiterEnabled;
    setLimiterEnabled(nextVal);
    engine.setLimiterEnabled(nextVal);
    AudioDspPlugin.setLimiter({ enabled: nextVal });
    recordSnapshot({ ...getCurrentStateSnapshot(), limiterEnabled: nextVal }, true);
  };

  const handleToggleAutoMakeup = () => {
    const nextVal = !autoMakeupEnabled;
    setAutoMakeupEnabled(nextVal);
    engine.setAutoMakeupEnabled(nextVal);
  };

  const handleToggleHeadroom = () => {
    const nextVal = !headroomMode;
    setHeadroomMode(nextVal);
    engine.setHeadroomTrim(nextVal ? -2.0 : 0);
  };

  // Crossover & Subsonic
  const handleToggleCrossover = () => {
    const nextVal = !crossoverActive;
    setCrossoverActive(nextVal);
    engine.setCrossover(crossoverFreq, nextVal ? 'LOWPASS' : 'BYPASS');
  };

  const handleUpdateCrossover = (freq: number) => {
    setCrossoverFreq(freq);
    engine.setCrossover(freq, crossoverActive ? 'LOWPASS' : 'BYPASS');
    recordSnapshot({ ...getCurrentStateSnapshot(), crossoverFreq: freq }, false);
  };

  const handleUpdateSubsonic = (freq: number) => {
    setSubsonicFreq(freq);
    engine.setSubsonic(freq);
    recordSnapshot({ ...getCurrentStateSnapshot(), subsonicFreq: freq }, false);
  };

  // Bass Boost (dedicated enable toggle + 0-12 dB level + center frequency)
  const handleToggleBassBoost = () => {
    const nextEnabled = !bassBoostEnabled;
    const nextGain = nextEnabled && bassBoostGain <= 0 ? 4.0 : bassBoostGain;
    setBassBoostEnabled(nextEnabled);
    if (nextGain !== bassBoostGain) {
      setBassBoostGain(nextGain);
    }
    engine.setBassBoost(bassBoostFreq, nextGain, nextEnabled);
    engine.syncStoredTuning(bandsL, bandsR, nextGain, nextEnabled);
    AudioDspPlugin.setBassBoost({ enabled: nextEnabled && nextGain > 0, strength: (nextGain / 12) * 1000 });
    recordSnapshot(
      { ...getCurrentStateSnapshot(), bassBoostEnabled: nextEnabled, bassBoostGain: nextGain },
      true
    );
  };

  const handleUpdateBassBoost = (freq: number, gain: number, enabled: boolean = bassBoostEnabled) => {
    setBassBoostFreq(freq);
    setBassBoostGain(gain);
    setBassBoostEnabled(enabled);
    engine.setBassBoost(freq, gain, enabled);
    engine.syncStoredTuning(bandsL, bandsR, gain, enabled);
    AudioDspPlugin.setBassBoost({ enabled: enabled && gain > 0, strength: (gain / 12) * 1000 });
    recordSnapshot(
      { ...getCurrentStateSnapshot(), bassBoostEnabled: enabled, bassBoostGain: gain, bassBoostFreq: freq },
      false
    );
  };

  // Spatial Stereo Width
  const handleUpdateStereoWidth = (width: number) => {
    setStereoWidth(width);
    engine.setStereoWidth(width);
    AudioDspPlugin.setVirtualizer({ enabled: width !== 100, strength: (width / 200) * 1000 });
    recordSnapshot({ ...getCurrentStateSnapshot(), stereoWidth: width }, false);
  };

  // Real-Time Digital FX Bus Synchronization & Live Handlers
  useEffect(() => {
    engine.setFxState({
      enabled: fxEnabled,
      virtualizerEnabled,
      preset: fxPreset,
      reverbTime,
      echoDelayMs: echoDelay,
      echoFeedbackPct: echoFeedback,
      fxMixPct: fxMix
    });
  }, [engine, fxEnabled, virtualizerEnabled, fxPreset, reverbTime, echoDelay, echoFeedback, fxMix]);

  const handleToggleFx = () => {
    void engine.initContext();
    const nextEnabled = !fxEnabled;
    setFxEnabled(nextEnabled);
    engine.setFxState({
      enabled: nextEnabled,
      virtualizerEnabled,
      preset: fxPreset,
      reverbTime,
      echoDelayMs: echoDelay,
      echoFeedbackPct: echoFeedback,
      fxMixPct: fxMix
    });
  };

  const handleToggleVirtualizer = () => {
    void engine.initContext();
    const nextVirt = !virtualizerEnabled;
    setVirtualizerEnabled(nextVirt);
    engine.setFxState({
      enabled: fxEnabled,
      virtualizerEnabled: nextVirt,
      preset: fxPreset,
      reverbTime,
      echoDelayMs: echoDelay,
      echoFeedbackPct: echoFeedback,
      fxMixPct: fxMix
    });
  };

  const handleSelectFxPreset = (preset: 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR') => {
    void engine.initContext();
    let nextRev = 1.2;
    let nextDelay = 120;
    let nextFb = 20;
    let nextMix = 26;
    if (preset === 'CLUB_DELAY') {
      nextRev = 2.0;
      nextDelay = 320;
      nextFb = 45;
      nextMix = 40;
    } else if (preset === 'STADIUM_REVERB') {
      nextRev = 4.2;
      nextDelay = 450;
      nextFb = 30;
      nextMix = 46;
    } else if (preset === 'VOCAL_AIR') {
      nextRev = 1.8;
      nextDelay = 180;
      nextFb = 15;
      nextMix = 28;
    }
    setFxPreset(preset);
    setFxEnabled(true);
    setReverbTime(nextRev);
    setEchoDelay(nextDelay);
    setEchoFeedback(nextFb);
    setFxMix(nextMix);
    engine.setFxState({
      enabled: true,
      virtualizerEnabled,
      preset,
      reverbTime: nextRev,
      echoDelayMs: nextDelay,
      echoFeedbackPct: nextFb,
      fxMixPct: nextMix
    });
  };

  const handleUpdateFxParams = (patch: {
    reverbTime?: number;
    echoDelay?: number;
    echoFeedback?: number;
    fxMix?: number;
  }) => {
    void engine.initContext();
    const nextRev = typeof patch.reverbTime === 'number' ? patch.reverbTime : reverbTime;
    const nextDelay = typeof patch.echoDelay === 'number' ? patch.echoDelay : echoDelay;
    const nextFb = typeof patch.echoFeedback === 'number' ? patch.echoFeedback : echoFeedback;
    const nextMix = typeof patch.fxMix === 'number' ? patch.fxMix : fxMix;
    const nextEnabled = typeof patch.fxMix === 'number' ? (patch.fxMix > 0 ? true : fxEnabled) : true;

    setFxPreset('CUSTOM');
    if (typeof patch.reverbTime === 'number') setReverbTime(nextRev);
    if (typeof patch.echoDelay === 'number') setEchoDelay(nextDelay);
    if (typeof patch.echoFeedback === 'number') setEchoFeedback(nextFb);
    if (typeof patch.fxMix === 'number') setFxMix(nextMix);
    if (nextEnabled !== fxEnabled) setFxEnabled(nextEnabled);

    engine.setFxState({
      enabled: nextEnabled,
      virtualizerEnabled,
      preset: 'CUSTOM',
      reverbTime: nextRev,
      echoDelayMs: nextDelay,
      echoFeedbackPct: nextFb,
      fxMixPct: nextMix
    });
  };

  // Presets Application with full AudioPreset schema (30-band L/R + Parametric + Mixer + Dynamics + Spatial)
  // Presets Application with full AudioPreset schema (30-band L/R + Parametric + Mixer + Dynamics + Spatial + FX)
  // Preserves user's current L VOL / R VOL sliders and engages DSP with real-time auditioning
  const handleApplyPreset = async (preset: AudioPreset) => {
    // Bring up the real processing graph before applying any preset parameters.
    // This makes a one-tap preset self-contained instead of depending on a prior manual DSP setup.
    await engine.initContext();

    // 1. Ensure Master DSP is actively engaged and in tuned Mode A
    setMasterDspOn(true);
    engine.setMasterDsp(true);
    // Re-enable the optional Android session-0 EQ when a preset is explicitly applied.
    // The Web Audio graph remains the authoritative processed-monitor signal path.
    void AudioDspPlugin.setMasterDsp({ enabled: true });
    setAbCompareMode('A');
    engine.setAbCompareMode('A');

    setSelectedPresetId(preset.id);
    // Factory presets carry a 30-band curve, so route the shared EQ bank as EQ 30.
    setEqBandMode('EQ 30');
    engine.setEqBandMode('EQ 30');
    const nextBands = [...preset.eq30Bands];
    setBandsL(nextBands);
    setBandsR([...nextBands]);
    setLinkLR(preset.linkLR);

    // 2. Apply all 30 EQ bands atomically to Web Audio filters and Native Android plugin
    engine.setAllBands('BOTH', nextBands);
    AudioDspPlugin.setAllBands({ channel: 'L', gains: nextBands });
    AudioDspPlugin.setAllBands({ channel: 'R', gains: nextBands });

    // 3. Update Parametric EQ points & curves in real time
    const nextParamPoints: ParametricPoint[] = preset.parametricPoints
      ? JSON.parse(JSON.stringify(preset.parametricPoints))
      : [
          { id: 1, freq: 63, gain: nextBands[4] ?? 0, q: 0.9, type: 'BELL', enabled: true },
          { id: 2, freq: 250, gain: nextBands[10] ?? 0, q: 1.1, type: 'BELL', enabled: true },
          { id: 3, freq: 1000, gain: nextBands[16] ?? 0, q: 1.1, type: 'BELL', enabled: true },
          { id: 4, freq: 3150, gain: nextBands[21] ?? 0, q: 1.1, type: 'BELL', enabled: true },
          { id: 5, freq: 8000, gain: nextBands[25] ?? 0, q: 1.0, type: 'BELL', enabled: true },
          { id: 6, freq: 16000, gain: nextBands[28] ?? 0, q: 0.8, type: 'BELL', enabled: true }
        ];
    setParamPoints(nextParamPoints);
    nextParamPoints.forEach((p, idx) => engine.updateParamPoint(idx, p));

    // 4. Update Mixer tone levels in real time (keeping user L VOL / R VOL untouched)
    setLowTrimDb(preset.mixer.lowDb);
    setMidTrimDb(preset.mixer.midDb);
    setHighTrimDb(preset.mixer.highDb);
    setSubBassDb(preset.mixer.subBassDb);
    engine.setMixerTone('low', preset.mixer.lowDb);
    engine.setMixerTone('mid', preset.mixer.midDb);
    engine.setMixerTone('high', preset.mixer.highDb);
    engine.setMixerTone('subbass', preset.mixer.subBassDb);

    setSubsonicFreq(preset.mixer.subsonicHz);
    engine.setSubsonic(preset.mixer.subsonicHz);

    // Preset owns its Bass Boost profile. Convert the saved percentage to the engine's 0-12 dB range.
    const nextBassBoostGain = Math.max(0, Math.min(12, (preset.mixer.bassBoostPct / 100) * 12));
    const nextBassBoostEnabled = nextBassBoostGain > 0;
    setBassBoostGain(nextBassBoostGain);
    setBassBoostEnabled(nextBassBoostEnabled);
    engine.setBassBoost(bassBoostFreq, nextBassBoostGain, nextBassBoostEnabled);
    engine.syncStoredTuning(nextBands, nextBands, nextBassBoostGain, nextBassBoostEnabled);
    AudioDspPlugin.setBassBoost({
      enabled: nextBassBoostEnabled,
      strength: (nextBassBoostGain / 12) * 1000
    });

    setLimiterEnabled(preset.mixer.limiterEnabled);
    engine.setLimiterEnabled(preset.mixer.limiterEnabled);
    AudioDspPlugin.setLimiter({ enabled: preset.mixer.limiterEnabled });

    // 5. Apply ten independent MBC bands. Legacy presets are expanded to ten
    // independent compressor configs; no broadband compressor receives these values.
    const candidateMbcBands = preset.dynamics.bands?.length === 10
      ? cloneMbcBands(preset.dynamics.bands)
      : DEFAULT_MBC_BANDS.map((band) => ({
          ...band,
          thresholdDb: preset.dynamics.thresholdDb,
          ratio: preset.dynamics.ratio,
          kneeDb: preset.dynamics.kneeDb,
          attackMs: preset.dynamics.attackMs,
          releaseMs: preset.dynamics.releaseMs ?? 250
        }));
    const candidateValid = candidateMbcBands.length === 10 &&
      candidateMbcBands.every((band, index) =>
        band.cutoffHz > 0 &&
        (index === 0 || band.cutoffHz > candidateMbcBands[index - 1].cutoffHz) &&
        band.cutoffHz < engine.getSampleRate() / 2
      );
    const nextMbcBands = candidateValid ? candidateMbcBands : cloneMbcBands(DEFAULT_MBC_BANDS);
    if (!candidateValid) showAppToast('Preset มีค่า MBC/Crossover ไม่ถูกต้อง จึงใช้ค่าเริ่มต้นที่ปลอดภัย');
    const crossoverChanged = nextMbcBands.some((band, index) => band.cutoffHz !== mbcBands[index]?.cutoffHz);
    if (crossoverChanged) setCrossoverValidation(null);
    setMbcBands(nextMbcBands);
    engine.setMbcBands(nextMbcBands);

    // A preset performs its own LR4 software validation on apply. Users no longer
    // need to navigate to the crossover page first; unsafe/invalid crossover
    // configurations remain bypassed and are reported rather than forced on.
    let appCrossoverPassed = false;
    if (preset.dynamics.mbcEnabled && mbcProcessorMode === 'APP_DSP') {
      try {
        const validation = await engine.validateMbcCrossover();
        appCrossoverPassed = validation?.passed === true;
        if (validation) setCrossoverValidation(validation);
      } catch {
        appCrossoverPassed = false;
      }
    }

    const applyMbcEnabled = preset.dynamics.mbcEnabled &&
      (mbcProcessorMode === 'NATIVE_SESSION_0' || appCrossoverPassed);
    setMbcEnabled(applyMbcEnabled);
    engine.setMbcEnabled(applyMbcEnabled);
    if (preset.dynamics.mbcEnabled && !applyMbcEnabled) {
      showAppToast('Preset EQ ถูกใช้แล้ว แต่ MBC ถูกปิดเพื่อความปลอดภัย: ตรวจสอบ LR4 ไม่ผ่านหรือ DSP ยังไม่พร้อม');
    }
    if (mbcProcessorMode === 'NATIVE_SESSION_0') {
      void AudioDspPlugin.setNativeMbc({
        enabled: applyMbcEnabled,
        bands: nextMbcBands
      }).then((result) => {
        setNativeMbcStatus(result.note || result.mode);
        if (!result.configured) {
          setMbcProcessorMode('APP_DSP');
          engine.setMbcProcessorMode('APP_DSP');
          const fallbackEnabled = applyMbcEnabled && !crossoverChanged && crossoverValidation?.passed === true;
          setMbcEnabled(fallbackEnabled);
          engine.setMbcEnabled(fallbackEnabled);
          showAppToast('Native MBC ตั้งค่าไม่สำเร็จ — ใช้ App DSP เมื่อ LR4 ผ่านการตรวจเท่านั้น');
        }
      });
    }

    // 6. Spatial parameters
    const width = preset.spatial.enabled ? 100 + preset.spatial.widthPct : 100;
    setStereoWidth(width);
    engine.setStereoWidth(width);
    AudioDspPlugin.setVirtualizer({
      enabled: width !== 100,
      strength: (width / 200) * 1000
    });

    // 7. Always apply a complete FX state. Missing legacy FX data resets to a neutral, deterministic profile
    // instead of leaking reverb/delay settings from the previously selected preset.
    const nextFx = preset.fx ?? {
      enabled: false,
      virtualizerEnabled: false,
      preset: 'STUDIO' as const,
      reverbTime: 1.2,
      echoDelayMs: 120,
      echoFeedbackPct: 20,
      fxMixPct: 0
    };
    const nextVirtualizer = nextFx.virtualizerEnabled === true;
    setVirtualizerEnabled(nextVirtualizer);
    setFxEnabled(nextFx.enabled);
    setFxPreset(nextFx.preset);
    setReverbTime(nextFx.reverbTime);
    setEchoDelay(nextFx.echoDelayMs);
    setEchoFeedback(nextFx.echoFeedbackPct);
    setFxMix(nextFx.fxMixPct);
    engine.setFxState({
      enabled: nextFx.enabled,
      virtualizerEnabled: nextVirtualizer,
      preset: nextFx.preset,
      reverbTime: nextFx.reverbTime,
      echoDelayMs: nextFx.echoDelayMs,
      echoFeedbackPct: nextFx.echoFeedbackPct,
      fxMixPct: nextFx.fxMixPct
    });
    // Stereo width is processed in the shared Web Audio graph; avoid stacking a global Android effect.
    AudioDspPlugin.setVirtualizer({ enabled: false, strength: 0 });

    // 8. AudioContext was initialized before applying this preset; no demo track is started.

    // 9. Record immediate snapshot in undo history
    recordSnapshot(
      {
        bandsL: nextBands,
        bandsR: [...nextBands],
        lVol,
        rVol,
        linkLR: preset.linkLR,
        paramPoints: nextParamPoints,
        mbcEnabled: applyMbcEnabled,
        mbcBands: nextMbcBands,
        limiterEnabled: preset.mixer.limiterEnabled,
        crossoverFreq,
        subsonicFreq: preset.mixer.subsonicHz,
        bassBoostEnabled: nextBassBoostEnabled,
        bassBoostGain: nextBassBoostGain,
        bassBoostFreq,
        subBassDb: preset.mixer.subBassDb,
        lowTrimDb: preset.mixer.lowDb,
        midTrimDb: preset.mixer.midDb,
        highTrimDb: preset.mixer.highDb,
        stereoWidth: width
      },
      true
    );
  };

  const [longThrowMode, setLongThrowMode] = useState<'OFF' | 'NEAR' | 'MID' | 'FAR'>('OFF');

  const handleUpdateLongThrow = useCallback((mode: 'OFF' | 'NEAR' | 'MID' | 'FAR') => {
    setLongThrowMode(mode);
    const boost = mode === 'FAR' ? 4.5 : mode === 'MID' ? 3.0 : mode === 'NEAR' ? 1.5 : 0.0;
    setBandsL((prev) => {
      const next = [...prev];
      for (let i = 26; i < 30; i++) {
        next[i] = Math.min(12, 0 + boost);
      }
      return next;
    });
    setBandsR((prev) => {
      const next = [...prev];
      for (let i = 26; i < 30; i++) {
        next[i] = Math.min(12, 0 + boost);
      }
      return next;
    });
    for (let i = 26; i < 30; i++) {
      engine.setBandGain('BOTH', i, boost);
    }
    recordSnapshot({ ...getCurrentStateSnapshot() }, false);
  }, [engine, getCurrentStateSnapshot]);



  const handleToggleAudition = async () => {
    await engine.initContext();
    if (engine.isAudioPlaying()) {
      engine.stopAudio();
      setIsAudioPlaying(false);
    } else {
      await engine.playAuditionTrack('groove');
      setIsAudioPlaying(true);
    }
  };


  const handleResetBands = () => {
    const zeroBands = new Array(30).fill(0);
    setBandsL(zeroBands);
    setBandsR(zeroBands);
    zeroBands.forEach((_, idx) => {
      engine.setBandGain('BOTH', idx, 0);
    });
    AudioDspPlugin.setAllBands({ channel: 'L', gains: zeroBands });
    AudioDspPlugin.setAllBands({ channel: 'R', gains: zeroBands });
    engine.syncStoredTuning(zeroBands, zeroBands, bassBoostGain, bassBoostEnabled);
    recordSnapshot({ ...getCurrentStateSnapshot(), bandsL: zeroBands, bandsR: zeroBands }, true);
  };

  const persistCustomPresets = (allPresets: AudioPreset[]) => {
    try {
      const factoryIds = new Set(BUILTIN_PRESETS.map((p) => p.id));
      const customOnly = allPresets.filter((p) => !p.isFactory && !factoryIds.has(p.id));
      localStorage.setItem('mixer360_custom_presets', JSON.stringify(customOnly));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleSavePreset = (newPreset: AudioPreset) => {
    setPresets((prev) => {
      const next = [...prev, newPreset];
      persistCustomPresets(next);
      return next;
    });
  };

  const handleDeletePreset = (id: string) => {
    const factoryIds = new Set(BUILTIN_PRESETS.map((p) => p.id));
    if (factoryIds.has(id)) return;
    setPresets((prev) => {
      const next = prev.filter((p) => p.id !== id);
      persistCustomPresets(next);
      return next;
    });
  };

  const [sharedLoadToast, setSharedLoadToast] = useState<string | null>(null);
  const [headerQrOpen, setHeaderQrOpen] = useState<boolean>(false);
  const [presetsQrOpen, setPresetsQrOpen] = useState<boolean>(false);
  const [presetsImportOpen, setPresetsImportOpen] = useState<boolean>(false);
  const hashImportHandledRef = useRef<boolean>(false);
  const lastRootBackAtRef = useRef<number>(0);

  const showAppToast = useCallback((msg: string, durationMs: number = 3200) => {
    setSharedLoadToast(msg);
    window.setTimeout(() => {
      setSharedLoadToast((prev) => (prev === msg ? null : prev));
    }, durationMs);
  }, []);

  const handleSelectEnvironment = useCallback((presetId: string) => {
    const found = presets.find((p) => p.id === presetId);
    if (found) {
      setSelectedPresetId(found.id);
      handleApplyPreset(found);
      showAppToast(t.presets.toastApplied(found.name), 3000);
    }
  }, [presets, handleApplyPreset, showAppToast, t.presets]);

  const handleApplyDecodedConfig = useCallback((decoded: DecodedDspConfig) => {
    handleApplyPreset(decoded.preset);

    const nextBandsL = [...decoded.preset.eq30Bands];
    const nextBandsR =
      decoded.bandsR && !decoded.preset.linkLR ? [...decoded.bandsR] : [...nextBandsL];

    if (decoded.bandsR && !decoded.preset.linkLR) {
      setBandsR(nextBandsR);
      nextBandsR.forEach((g, idx) => engine.setBandGain('R', idx, g));
      AudioDspPlugin.setAllBands({ channel: 'R', gains: nextBandsR });
      const boostGain = (decoded.preset.mixer.bassBoostPct / 100) * 12;
      engine.syncStoredTuning(nextBandsL, nextBandsR, boostGain, boostGain > 0);
    }

    if (typeof decoded.crossoverFreq === 'number') {
      setCrossoverFreq(decoded.crossoverFreq);
      engine.setCrossover(decoded.crossoverFreq, crossoverActive ? 'LOWPASS' : 'BYPASS');
    }

    if (typeof decoded.lVol === 'number') {
      setLVol(decoded.lVol);
      engine.setChannelVolume('L', decoded.lVol);
      AudioDspPlugin.setVolume({ channel: 'L', gainDb: decoded.lVol });
    }

    if (typeof decoded.rVol === 'number') {
      setRVol(decoded.rVol);
      engine.setChannelVolume('R', decoded.rVol);
      AudioDspPlugin.setVolume({ channel: 'R', gainDb: decoded.rVol });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, crossoverActive]);

  // Auto-import shared QR preset configuration when opened via #m360=... link
  useEffect(() => {
    if (hashImportHandledRef.current) return;
    const rawUrl = window.location.href;
    if (!rawUrl.includes('m360=')) return;

    hashImportHandledRef.current = true;
    const decoded = decodeSharedDspInput(rawUrl);
    if (!decoded) return;

    handleSavePreset(decoded.preset);
    handleApplyDecodedConfig(decoded);
    handleSelectTab('PRESETS');
    showAppToast(t.presets.qrToastAutoLoaded(decoded.preset.name), 4500);

    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // Ignore history restriction in sandboxed frames
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Unified Priority Back Navigation Handler (modals/sub-panels -> previous tab / Mixer -> double-back exit/minimize)
  // Never stops playing audio, resets AudioContext, drops DSP/FX/Bass Boost, or clears EQ/volume tuning.
  const handleBackNavigation = useCallback(
    (source: 'capacitor' | 'popstate' | 'key'): boolean => {
      if (isTouchLocked) {
        return true;
      }

      // Priority 1: Dismiss open modals, dialogs, QR sheets, or expanded overlays
      if (headerQrOpen) {
        setHeaderQrOpen(false);
        return true;
      }
      if (activeTab === 'PRESETS' && presetsImportOpen) {
        setPresetsImportOpen(false);
        return true;
      }
      if (activeTab === 'PRESETS' && presetsQrOpen) {
        setPresetsQrOpen(false);
        return true;
      }
      if (rtaOverlayEnabled && rtaExpanded && (activeTab === 'MIXER' || activeTab === 'CONSOLE')) {
        setRtaExpanded(false);
        return true;
      }

      // On keyboard Escape, stop after dismissing modals/overlays
      if (source === 'key') {
        return false;
      }

      // Priority 2: Return cleanly to previous tab or main MIXER view
      if (activeTab !== 'MIXER') {
        const stack = tabHistoryRef.current;
        while (stack.length > 0 && stack[stack.length - 1] === activeTab) {
          stack.pop();
        }
        const prevTab = stack[stack.length - 1];
        const targetTab: ConsoleTab = prevTab && prevTab !== activeTab ? prevTab : 'MIXER';
        if (targetTab === 'MIXER' && stack.length === 0) {
          stack.push('MIXER');
        }
        lastRootBackAtRef.current = 0;
        setActiveTab(targetTab);
        return true;
      }

      // Priority 3: Root MIXER view with no open modals — require double-back confirmation
      const now = Date.now();
      const audioOngoing = engine.hasAnyActiveSignalSource();
      const withinDoubleBackWindow = now - lastRootBackAtRef.current < 2400;

      if (!withinDoubleBackWindow) {
        lastRootBackAtRef.current = now;
        showAppToast(
          audioOngoing ? t.navigation.exitPromptAudioActive : t.navigation.exitPrompt,
          2400
        );
        return true;
      }

      lastRootBackAtRef.current = 0;
      flushPersistedState();

      if (source === 'capacitor') {
        if (audioOngoing) {
          // Minimize Android activity so ongoing WebAudio / MediaSession playback continues smoothly
          void CapacitorApp.minimizeApp().catch(() => {
            void CapacitorApp.exitApp();
          });
        } else {
          void CapacitorApp.exitApp().catch(() => {
            // Fallback for platforms without exitApp
          });
        }
        return true;
      }

      // Allow browser/WebView back navigation to proceed naturally on second back press
      return false;
    },
    [
      isTouchLocked,
      headerQrOpen,
      presetsImportOpen,
      presetsQrOpen,
      rtaOverlayEnabled,
      rtaExpanded,
      activeTab,
      engine,
      showAppToast,
      t.navigation.exitPromptAudioActive,
      t.navigation.exitPrompt,
      flushPersistedState
    ]
  );

  const handleBackNavigationRef = useRef(handleBackNavigation);
  useEffect(() => {
    handleBackNavigationRef.current = handleBackNavigation;
  }, [handleBackNavigation]);

  const handleApplyDecodedRef = useRef(handleApplyDecodedConfig);
  useEffect(() => {
    handleApplyDecodedRef.current = handleApplyDecodedConfig;
  }, [handleApplyDecodedConfig]);

  // Arm a web history guard entry whenever a modal opens or the user navigates into a sub-tab
  const armWebHistoryGuard = useCallback(() => {
    if (Capacitor.isNativePlatform()) return;
    try {
      if (!window.history.state || window.history.state.tkEqGuard !== true) {
        window.history.pushState({ tkEqGuard: true }, '', window.location.href);
      }
    } catch {
      // Ignore restricted history API in sandboxed iframes
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'MIXER' || headerQrOpen || presetsQrOpen || presetsImportOpen || rtaExpanded) {
      armWebHistoryGuard();
    }
  }, [activeTab, headerQrOpen, presetsQrOpen, presetsImportOpen, rtaExpanded, armWebHistoryGuard]);

  // Wire Capacitor native backButton / appUrlOpen / appStateChange + Web popstate & Escape key
  useEffect(() => {
    armWebHistoryGuard();

    const onPopState = () => {
      if (Capacitor.isNativePlatform()) return;
      const handled = handleBackNavigationRef.current('popstate');
      if (handled) {
        try {
          window.history.pushState({ tkEqGuard: true }, '', window.location.href);
        } catch {
          // Ignore
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (handleBackNavigationRef.current('key')) {
        e.preventDefault();
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);

    let backHandle: { remove: () => Promise<void> } | null = null;
    let urlHandle: { remove: () => Promise<void> } | null = null;
    let stateHandle: { remove: () => Promise<void> } | null = null;
    let cancelled = false;

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('backButton', () => {
        handleBackNavigationRef.current('capacitor');
      }).then((h) => {
        if (cancelled) {
          void h.remove();
        } else {
          backHandle = h;
        }
      }).catch(() => {});

      void CapacitorApp.addListener('appUrlOpen', ({ url }) => {
        if (!url || !url.includes('m360=')) return;
        const decoded = decodeSharedDspInput(url);
        if (!decoded) return;
        handleSavePreset(decoded.preset);
        handleApplyDecodedRef.current(decoded);
        handleSelectTab('PRESETS');
        showAppToast(t.presets.qrToastAutoLoaded(decoded.preset.name), 4500);
      }).then((h) => {
        if (cancelled) {
          void h.remove();
        } else {
          urlHandle = h;
        }
      }).catch(() => {});

      void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) {
          flushPersistedState();
        } else {
          void engine.ensureResumed().then(() => {
            void engine.tryAutoResumeSystemCapture().finally(() => {
              setDiagnostics(engine.getDiagnostics());
              setIsAudioPlaying(engine.isAudioPlaying());
              setSystemCaptureStatus(engine.getSystemCaptureStatus());
            });
          });
        }
      }).then((h) => {
        if (cancelled) {
          void h.remove();
        } else {
          stateHandle = h;
        }
      }).catch(() => {});
    }

    return () => {
      cancelled = true;
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
      if (backHandle) void backHandle.remove();
      if (urlHandle) void urlHandle.remove();
      if (stateHandle) void stateHandle.remove();
    };
  }, [armWebHistoryGuard, engine, flushPersistedState, handleSelectTab, showAppToast, t.presets]);

  // Microphone Acoustic Analyzer toggle
  const handleToggleMic = async () => {
    const active = await engine.toggleMicrophone();
    setIsMicActive(active);
  };

  // Quick Play/Pause Demo Beat or Upload Audio File through full DSP chain
  const handleTogglePlayDemo = async () => {
    await engine.initContext();
    const playing = engine.togglePlayPause();
    setIsAudioPlaying(playing);
  };

  const handleUploadAudioFile = async (file: File) => {
    await engine.playAudioFile(file);
    setIsAudioPlaying(true);
    setNowPlaying((prev) => ({
      ...prev,
      title: file.name,
      isPlaying: true
    }));
  };

  const handleFaderChange = (channelId: string, val: number) => {
    if (channelId === 'mic_level') {
      setMicLevelDb(val);
      engine.setMicLevel(val, channelMutes.mic_level !== true);
      recordSnapshot({ ...getCurrentStateSnapshot(), micLevelDb: val }, false);
    } else if (
      channelId === 'graphic' ||
      channelId === 'eq5' ||
      channelId === 'eq10' ||
      channelId === 'eq15' ||
      channelId === 'eq31' ||
      channelId === 'eq35' ||
      channelId === 'eq45' ||
      channelId === 'eq60' ||
      channelId === 'eq100' ||
      channelId === 'param' ||
      channelId === 'xover'
    ) {
      const nextSends = { ...channelSends, [channelId]: val };
      setChannelSends(nextSends);
      engine.setChannelSend(channelId, val, channelMutes[channelId] !== true);
      if (channelId === 'xover' && val < 99 && !crossoverActive) {
        setCrossoverActive(true);
        engine.setCrossover(crossoverFreq, 'LOWPASS');
      }
      recordSnapshot({ ...getCurrentStateSnapshot(), channelSends: nextSends }, false);
    } else if (channelId === 'low') {
      setLowTrimDb(val);
      engine.setMixerTone('low', val);
      recordSnapshot({ ...getCurrentStateSnapshot(), lowTrimDb: val }, false);
    } else if (channelId === 'mid') {
      setMidTrimDb(val);
      engine.setMixerTone('mid', val);
      recordSnapshot({ ...getCurrentStateSnapshot(), midTrimDb: val }, false);
    } else if (channelId === 'high') {
      setHighTrimDb(val);
      engine.setMixerTone('high', val);
      recordSnapshot({ ...getCurrentStateSnapshot(), highTrimDb: val }, false);
    } else if (channelId === 'bass') {
      handleUpdateBassBoost(bassBoostFreq, val, val > 0 ? true : bassBoostEnabled);
    } else if (channelId === 'subsonic') {
      handleUpdateSubsonic(val);
    } else if (channelId === 'subbass') {
      setSubBassDb(val);
      engine.setMixerTone('subbass', val);
      recordSnapshot({ ...getCurrentStateSnapshot(), subBassDb: val }, false);
    } else if (channelId === 'width') {
      handleUpdateStereoWidth(val);
    } else if (channelId === 'fx_mix') {
      handleUpdateFxParams({ fxMix: val });
    }
  };

  const handleToggleChannelMute = (channelId: string) => {
    const nextMuted = !(channelMutes[channelId] === true);
    const nextMutes = { ...channelMutes, [channelId]: nextMuted };
    setChannelMutes(nextMutes);
    engine.setChannelMute(channelId, nextMuted);

    if (channelId === 'bass') {
      const nextBassActive = !nextMuted;
      setBassBoostEnabled(nextBassActive);
      engine.setBassBoost(bassBoostFreq, bassBoostGain, nextBassActive);
    } else if (channelId === 'xover') {
      const nextXover = !nextMuted;
      setCrossoverActive(nextXover);
      engine.setCrossover(crossoverFreq, nextXover ? 'LOWPASS' : 'BYPASS');
    } else if (channelId === 'fx_mix') {
      setFxEnabled(!nextMuted);
    }

    recordSnapshot({ ...getCurrentStateSnapshot(), channelMutes: nextMutes }, true);
  };

  // Notification Media Listener Request
  const handleRequestNotificationListener = async () => {
    const res = await AudioDspPlugin.requestNotificationListener();
    if (res.enabled) {
      const meta = await AudioDspPlugin.getNowPlayingMetadata();
      setNowPlaying((prev) => ({
        ...prev,
        title: meta.title,
        artist: meta.artist,
        album: meta.album,
        sourceApp: meta.sourceApp,
        isPlaying: meta.isPlaying
      }));
    }
  };

  // Derived current states for preset saving
  const currentMixer = {
    lowDb: lowTrimDb,
    midDb: midTrimDb,
    highDb: highTrimDb,
    bassBoostPct: bassBoostEnabled ? Math.round((bassBoostGain / 12) * 100) : 0,
    subsonicHz: subsonicFreq,
    subBassDb: subBassDb,
    limiterEnabled: limiterEnabled
  };

  const currentDynamics = {
    mbcEnabled: mbcEnabled,
    thresholdDb: compThreshold,
    ratio: compRatio,
    kneeDb: compKnee,
    attackMs: compAttackMs,
    releaseMs: 150,
    bands: mbcBands
  };

  const currentSpatial = {
    enabled: stereoWidth !== 100,
    widthPct: Math.max(0, stereoWidth - 100)
  };

  const currentFx: NonNullable<AudioPreset['fx']> = {
    enabled: fxEnabled,
    virtualizerEnabled,
    preset: fxPreset,
    reverbTime,
    echoDelayMs: echoDelay,
    echoFeedbackPct: echoFeedback,
    fxMixPct: fxMix
  };

  const handleRunHealthCheck = useCallback(async () => {
    const report = await engine.runDiagnosticsAndRecover();
    setDiagnostics(report);
    setIsAudioPlaying(engine.isAudioPlaying());
    setIsMicActive(engine.isMicActive());
  }, [engine]);

  const handleOpenDiagnostics = useCallback(() => {
    void engine.ensureResumed().then(() => {
      setDiagnostics(engine.getDiagnostics());
    });
    handleSelectTab('VU / SIGNAL');
  }, [engine, handleSelectTab]);

  const handleOpenQrShare = useCallback(() => setHeaderQrOpen(true), []);

  return (
    <div
      onClick={() => {
        void engine.initContext();
        armWebHistoryGuard();
      }}
      className="app-safe-shell m-0 bg-[#090b0f] text-slate-100 font-mono-console select-none relative"
    >
      {showSplash && <StudioSplashIntro t={t} onComplete={handleSplashComplete} />}
      {/* Landscape Orientation Recommendation for Mobile Portrait */}
      {isPortrait && !dismissPortraitWarning && (
        <div className="bg-amber-500/20 border-b border-amber-500/60 px-3 py-1.5 flex items-center justify-between text-xs text-amber-300 z-50 font-ui-i18n">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 rotate-90 shrink-0 text-amber-400" />
            <span>{t.rotateHint}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissPortraitWarning(true)}
            className="text-[10px] font-bold bg-amber-500 text-black px-2 py-0.5 rounded ml-2 whitespace-nowrap shrink-0"
          >
            {t.dismiss}
          </button>
        </div>
      )}

      {/* Auto-Loaded Shared QR Preset Notification */}
      {sharedLoadToast && (
        <div className="bg-emerald-950/90 border-b border-emerald-500/70 px-3 py-1.5 flex items-center justify-between text-xs text-emerald-200 z-40 font-ui-i18n">
          <span>{sharedLoadToast}</span>
          <button
            type="button"
            onClick={() => setSharedLoadToast(null)}
            className="text-emerald-300 font-bold px-1.5 ml-2 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Persistent Studio Console Header with Language Switcher, A/B, Undo/Redo, RTA 60, LED BAR, Touch Lock, SUPER DSP */}
      <ConsoleHeader
        activeTab={activeTab}
        language={language}
        t={t}
        masterDspOn={masterDspOn}
        superDspOn={superDspOn}
        mbcActive={mbcEnabled}
        fftData={fftData}
        abCompareMode={abCompareMode}
        canUndo={canUndo}
        canRedo={canRedo}
        isTouchLocked={isTouchLocked}
        ledBarEnabled={ledBarEnabled}
        rtaOverlayEnabled={rtaOverlayEnabled}
        audioHealthStatus={diagnostics.overallStatus}
        isLineInActive={isLineInActive}
        systemCaptureStatus={systemCaptureStatus}
        onSelectTab={handleSelectTab}
        onChangeLanguage={handleChangeLanguage}
        onToggleMasterDsp={handleToggleMasterDsp}
        onToggleSuperDsp={handleToggleSuperDsp}
        onToggleAbCompare={handleToggleAbCompare}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleTouchLock={handleToggleTouchLock}
        onToggleLedBar={handleToggleLedBar}
        onToggleRtaOverlay={handleToggleRtaOverlay}
        onOpenQrShare={handleOpenQrShare}
        onOpenDiagnostics={handleOpenDiagnostics}
      />

      {/* Main Tab View Canvas */}
      <main className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden overscroll-contain flex flex-col relative">
        {activeTab === 'MIXER' && (
          <MixerView
            t={t}
            levels={levels}
            fftData={fftData}
            rtaFftData={rtaFftData}
            sampleRate={engine.getSampleRate()}
            graphicGainsL={bandsL}
            mixerLevels={{
              lowDb: lowTrimDb,
              midDb: midTrimDb,
              highDb: highTrimDb,
              bassBoostEnabled,
              bassBoostGain,
              bassBoostFreq,
              subsonicFreq,
              subBassDb
            }}
            micLevelDb={micLevelDb}
            fxMixPct={fxMix}
            stereoWidth={stereoWidth}
            crossoverActive={crossoverActive}
            eqBandMode={eqBandMode}
            channelSends={channelSends}
            channelMutes={channelMutes}
            limiterActive={limiterEnabled}
            headroomMode={headroomMode}
            masterDspOn={masterDspOn && abCompareMode === 'A'}
            ledBarEnabled={ledBarEnabled}
            rtaOverlayEnabled={rtaOverlayEnabled}
            rtaExpanded={rtaExpanded}
            isMicActive={isMicActive}
            isAudioPlaying={isAudioPlaying}
            idlePhase={idlePhase}
            onToggleLimiter={handleToggleLimiter}
            onToggleHeadroom={handleToggleHeadroom}
            onToggleLedBar={handleToggleLedBar}
            onToggleRtaOverlay={handleToggleRtaOverlay}
            onToggleRtaExpand={() => setRtaExpanded((prev) => !prev)}
            onToggleMic={handleToggleMic}
            onTogglePlayDemo={handleTogglePlayDemo}
            onUploadAudioFile={handleUploadAudioFile}
            onChangeRtaSpeed={handleChangeRtaSpeed}
            onFaderChange={handleFaderChange}
            onToggleChannelMute={handleToggleChannelMute}
            onSelectEqBandMode={setEqBandMode}
            onToggleBassBoost={handleToggleBassBoost}
            onUpdateBassBoost={handleUpdateBassBoost}
            onUpdateSubsonic={handleUpdateSubsonic}
            longThrowMode={longThrowMode}
            limiterReductionDb={diagnostics.limiterReductionDb}
            activePresetId={selectedPresetId}
            onChangeLongThrow={handleUpdateLongThrow}
            onSelectEnvironment={handleSelectEnvironment}
            engine={engine}
            abCompareMode={abCompareMode}
            dspGraphConnected={diagnostics.dspGraphConnected}
            isLineInActive={isLineInActive}
            systemCaptureStatus={systemCaptureStatus}
            activeSource={diagnostics.activeSource}
            inputLevels={inputLevels}
            outputDeviceLabel={outputDeviceLabel}
            onOutputDeviceChanged={setOutputDeviceLabel}
            onShowToast={showAppToast}
          />
        )}

        {activeTab === 'EQ 30' && (
          <Eq30View
            t={t}
            bandsL={bandsL}
            bandsR={bandsR}
            lVol={lVol}
            rVol={rVol}
            linkLR={linkLR}
            levels={levels}
            fftData={fftData}
            masterDspOn={masterDspOn && abCompareMode === 'A'}
            ledBarEnabled={ledBarEnabled}
            idlePhase={idlePhase}
            bandMode={eqBandMode}
            fineTune={eqFineTune}
            onChangeBandMode={(mode) => {
              setEqBandMode(mode);
              engine.setEqBandMode(mode);
            }}
            onToggleFineTune={() => setEqFineTune((prev) => !prev)}
            onBandChange={handleBandGainChange}
            onBatchBandChange={handleBatchBandGainChange}
            onVolumeChange={handleVolumeChange}
            onToggleLinkLR={() => {
              setLinkLR(!linkLR);
              recordSnapshot({ ...getCurrentStateSnapshot(), linkLR: !linkLR }, true);
            }}
            onToggleLedBar={handleToggleLedBar}
            onResetBands={handleResetBands}
          />
        )}

        {activeTab === 'PARAM' && (
          <ParametricView
            t={t}
            points={paramPoints}
            fftData={fftData}
            onUpdatePoint={handleUpdateParamPoint}
            onAddPoint={handleAddParamPoint}
            onRemovePoint={handleRemoveParamPoint}
            onResetPoints={handleResetParamPoints}
          />
        )}

        {activeTab === 'CONSOLE' && (
          <ConsoleView
            t={t}
            levels={levels}
            fftData={fftData}
            rtaFftData={rtaFftData}
            sampleRate={engine.getSampleRate()}
            graphicGainsL={bandsL}
            mixerLevels={{
              lowDb: lowTrimDb,
              midDb: midTrimDb,
              highDb: highTrimDb,
              bassBoostEnabled,
              bassBoostGain,
              subsonicFreq,
              subBassDb
            }}
            micLevelDb={micLevelDb}
            fxMixPct={fxMix}
            stereoWidth={stereoWidth}
            crossoverActive={crossoverActive}
            eqBandMode={eqBandMode}
            channelSends={channelSends}
            channelMutes={channelMutes}
            masterDspOn={masterDspOn && abCompareMode === 'A'}
            ledBarEnabled={ledBarEnabled}
            rtaOverlayEnabled={rtaOverlayEnabled}
            rtaExpanded={rtaExpanded}
            isMicActive={isMicActive}
            isAudioPlaying={isAudioPlaying}
            idlePhase={idlePhase}
            onToggleLedBar={handleToggleLedBar}
            onToggleRtaOverlay={handleToggleRtaOverlay}
            onToggleRtaExpand={() => setRtaExpanded((prev) => !prev)}
            onToggleMic={handleToggleMic}
            onTogglePlayDemo={handleTogglePlayDemo}
            onUploadAudioFile={handleUploadAudioFile}
            onChangeRtaSpeed={handleChangeRtaSpeed}
            onFaderChange={handleFaderChange}
            onToggleChannelMute={handleToggleChannelMute}
            onSelectEqBandMode={setEqBandMode}
            engine={engine}
            abCompareMode={abCompareMode}
            dspGraphConnected={diagnostics.dspGraphConnected}
            isLineInActive={isLineInActive}
            systemCaptureStatus={systemCaptureStatus}
            activeSource={diagnostics.activeSource}
            inputLevels={inputLevels}
            outputDeviceLabel={outputDeviceLabel}
            onOutputDeviceChanged={setOutputDeviceLabel}
            onShowToast={showAppToast}
          />
        )}

        {(activeTab === 'DYNAMICS') && (
          <DynamicsView
            mbcEnabled={mbcEnabled}
            processorMode={mbcProcessorMode}
            bands={mbcBands}
            gainReductionDb={mbcProcessorMode === 'APP_DSP' ? mbcMeters : null}
            nativeStatus={nativeMbcStatus}
            crossoverValidation={crossoverValidation}
            sampleRate={engine.getSampleRate()}
            limiterEnabled={limiterEnabled}
            autoMakeupEnabled={autoMakeupEnabled}
            headroomMode={headroomMode}
            onToggleMbc={handleToggleMbc}
            onChangeProcessorMode={handleChangeMbcProcessorMode}
            onUpdateBand={handleUpdateMbcBand}
            onValidateCrossover={handleValidateMbcCrossover}
            onToggleLimiter={handleToggleLimiter}
            onToggleAutoMakeup={handleToggleAutoMakeup}
          />
        )}

        {(activeTab === 'SPATIAL' || activeTab === 'FX / DSP') && (
          <SpatialView
            t={t}
            fxEnabled={fxEnabled}
            virtualizerEnabled={virtualizerEnabled}
            fxPreset={fxPreset}
            reverbTime={reverbTime}
            echoDelay={echoDelay}
            echoFeedback={echoFeedback}
            fxMix={fxMix}
            stereoWidth={stereoWidth}
            bassBoostEnabled={bassBoostEnabled}
            bassBoostGain={bassBoostGain}
            bassBoostFreq={bassBoostFreq}
            isAudioPlaying={isAudioPlaying}
            onToggleFx={handleToggleFx}
            onToggleVirtualizer={handleToggleVirtualizer}
            onToggleBassBoost={handleToggleBassBoost}
            onSelectFxPreset={handleSelectFxPreset}
            onUpdateFxParams={handleUpdateFxParams}
            onUpdateWidth={handleUpdateStereoWidth}
            onUpdateBassBoost={handleUpdateBassBoost}
            onTogglePlayDemo={handleTogglePlayDemo}
            onUploadAudioFile={handleUploadAudioFile}
          />
        )}

        {activeTab === 'PRESETS' && (
          <PresetsView
            t={t}
            presets={presets}
            activePresetId={selectedPresetId}
            isAudioPlaying={isAudioPlaying}
            onToggleAudition={handleToggleAudition}
            qrModalOpen={presetsQrOpen}
            importDialogOpen={presetsImportOpen}
            onSetQrModalOpen={setPresetsQrOpen}
            onSetImportDialogOpen={setPresetsImportOpen}
            currentBandsL={bandsL}
            currentBandsR={bandsR}
            currentLinkLR={linkLR}
            currentLVol={lVol}
            currentRVol={rVol}
            currentCrossoverFreq={crossoverFreq}
            currentParamPoints={paramPoints}
            fftData={fftData}
            currentMixer={currentMixer}
            currentDynamics={currentDynamics}
            currentSpatial={currentSpatial}
            currentFx={currentFx}
            onApplyPreset={handleApplyPreset}
            onApplyDecodedConfig={handleApplyDecodedConfig}
            onSavePreset={handleSavePreset}
            onDeletePreset={handleDeletePreset}
            onResetBands={handleResetBands}
          />
        )}

        {activeTab === 'VU / SIGNAL' && (
          <SignalVuView
            t={t}
            levels={levels}
            rtaFftData={rtaFftData}
            sampleRate={engine.getSampleRate()}
            masterDspOn={masterDspOn && abCompareMode === 'A'}
            idlePhase={idlePhase}
            nowPlaying={nowPlaying}
            isMicActive={isMicActive}
            diagnostics={diagnostics}
            onToggleMic={handleToggleMic}
            onChangeRtaSpeed={handleChangeRtaSpeed}
            onRequestNotificationListener={handleRequestNotificationListener}
            onRunHealthCheck={handleRunHealthCheck}
          />
        )}

        {activeTab === 'XOVER' && (
          <CrossoverView
            crossoverFreq={crossoverFreq}
            subsonicFreq={subsonicFreq}
            crossoverActive={crossoverActive}
            onToggleCrossover={handleToggleCrossover}
            onUpdateCrossover={handleUpdateCrossover}
            onUpdateSubsonic={handleUpdateSubsonic}
          />
        )}

        {activeTab === 'SUB LAB' && (
          <SubLabView
            t={t}
            crossoverFreq={crossoverFreq}
            crossoverActive={crossoverActive}
            subsonicFreq={subsonicFreq}
            bassBoostEnabled={bassBoostEnabled}
            bassBoostGain={bassBoostGain}
            bassBoostFreq={bassBoostFreq}
            limiterEnabled={limiterEnabled}
            onToggleBassBoost={handleToggleBassBoost}
            onUpdateBassBoost={handleUpdateBassBoost}
            onUpdateSubsonic={handleUpdateSubsonic}
          />
        )}

        {activeTab === 'ROUTING' && (
          <RoutingView
            language={language}
            diagnostics={diagnostics}
            masterDspOn={masterDspOn}
            abCompareMode={abCompareMode}
            isLineInActive={isLineInActive}
            sourceApp={nowPlaying.sourceApp}
            engine={engine}
            isAudioPlaying={isAudioPlaying}
            onTogglePlayDemo={handleTogglePlayDemo}
            onUploadAudioFile={handleUploadAudioFile}
            onShowToast={showAppToast}
          />
        )}
        <SystemAudioDiagnosticsPanel engine={engine} />
      </main>

      {/* Quick Shareable QR Code Modal accessible from Header */}
      <PresetQrModal
        isOpen={headerQrOpen}
        t={t}
        defaultName={t.presets.qrDefaultName}
        defaultCategory="General"
        snapshot={{
          linkLR,
          bandsL,
          bandsR,
          paramPoints,
          mixer: currentMixer,
          dynamics: currentDynamics,
          spatial: currentSpatial,
          crossoverFreq,
          lVol,
          rVol
        }}
        onClose={() => setHeaderQrOpen(false)}
        onNotify={showAppToast}
      />

      {/* Safety Feature 3: Quick Lock Touch Overlay with 1.4s Hold-to-Unlock */}
      <TouchLockOverlay
        isLocked={isTouchLocked}
        t={t}
        onUnlock={() => setIsTouchLocked(false)}
      />
    </div>
  );
}
