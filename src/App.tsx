import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ConsoleTab,
  ParametricPoint,
  AudioPreset,
  BUILTIN_PRESETS,
  DEFAULT_PARAM_POINTS,
  AudioLevels,
  NowPlayingTrack,
  AbCompareMode,
  ConsoleTuningState
} from './types/dsp';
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
import { SpatialView } from './components/spatial/SpatialView';
import { PresetsView } from './components/presets/PresetsView';
import { PresetQrModal } from './components/presets/PresetQrModal';
import { SignalVuView } from './components/signal/SignalVuView';
import { CrossoverView } from './components/xover/CrossoverView';
import { SubLabView } from './components/sublab/SubLabView';
import { ExtIoView } from './components/extio/ExtIoView';
import { RtaSpeed } from './utils/rtaAnalyzer';
import { getTranslation, LanguageCode } from './i18n/translations';
import { DecodedDspConfig, decodeSharedDspInput } from './utils/presetShareCodec';
import { StudioSplashIntro } from './components/common/StudioSplashIntro';
import { Smartphone } from 'lucide-react';

export default function App() {
  const engine = AudioDspEngine.getInstance();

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

  // Navigation State
  const [activeTab, setActiveTab] = useState<ConsoleTab>('MIXER');
  const [masterDspOn, setMasterDspOn] = useState<boolean>(true);
  const [linkLR, setLinkLR] = useState<boolean>(true);

  // Professional startup intro; stable callback prevents the meter loop from restarting its timer.
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  // Workflow & Safety Feature 1: A/B Bypass Compare
  const [abCompareMode, setAbCompareMode] = useState<AbCompareMode>('A');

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
        setActiveTab('MIXER');
      }
      return next;
    });
  };

  const handleChangeRtaSpeed = (speed: RtaSpeed) => {
    const smoothing = speed === 'FAST' ? 0.55 : speed === 'MED' ? 0.72 : 0.86;
    engine.setRtaSmoothing(smoothing);
  };

  // Audio Volumes & Gains
  const [lVol, setLVol] = useState<number>(0);
  const [rVol, setRVol] = useState<number>(0);
  const [bandsL, setBandsL] = useState<number[]>(() => new Array(30).fill(0));
  const [bandsR, setBandsR] = useState<number[]>(() => new Array(30).fill(0));

  // Parametric Points
  const [paramPoints, setParamPoints] = useState<ParametricPoint[]>(() =>
    JSON.parse(JSON.stringify(DEFAULT_PARAM_POINTS))
  );

  // Dynamics, Filter & Mixer Level settings
  const [mbcEnabled, setMbcEnabled] = useState<boolean>(false);
  const [limiterEnabled, setLimiterEnabled] = useState<boolean>(true);
  const [crossoverFreq, setCrossoverFreq] = useState<number>(120);
  const [subsonicFreq, setSubsonicFreq] = useState<number>(20);
  const [bassBoostGain, setBassBoostGain] = useState<number>(0);
  const [bassBoostFreq, setBassBoostFreq] = useState<number>(60);
  const [subBassDb, setSubBassDb] = useState<number>(0);
  const [lowTrimDb, setLowTrimDb] = useState<number>(0);
  const [midTrimDb, setMidTrimDb] = useState<number>(0);
  const [highTrimDb, setHighTrimDb] = useState<number>(0);
  const [stereoWidth, setStereoWidth] = useState<number>(100);

  // Presets Bank initialized with 10 Thai BUILTIN_PRESETS + persisted user custom presets below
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
    bandsL: new Array(30).fill(0),
    bandsR: new Array(30).fill(0),
    lVol: 0,
    rVol: 0,
    linkLR: true,
    paramPoints,
    mbcEnabled: false,
    limiterEnabled: true,
    crossoverFreq: 120,
    subsonicFreq: 20,
    bassBoostGain: 0,
    bassBoostFreq: 60,
    subBassDb: 0,
    lowTrimDb: 0,
    midTrimDb: 0,
    highTrimDb: 0,
    stereoWidth: 100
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
      limiterEnabled,
      crossoverFreq,
      subsonicFreq,
      bassBoostGain,
      bassBoostFreq,
      subBassDb,
      lowTrimDb,
      midTrimDb,
      highTrimDb,
      stereoWidth
    };
  }, [
    bandsL,
    bandsR,
    lVol,
    rVol,
    linkLR,
    paramPoints,
    mbcEnabled,
    limiterEnabled,
    crossoverFreq,
    subsonicFreq,
    bassBoostGain,
    bassBoostFreq,
    subBassDb,
    lowTrimDb,
    midTrimDb,
    highTrimDb,
    stereoWidth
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
      setMbcEnabled(st.mbcEnabled);
      setLimiterEnabled(st.limiterEnabled);
      setCrossoverFreq(st.crossoverFreq);
      setSubsonicFreq(st.subsonicFreq);
      setBassBoostGain(st.bassBoostGain);
      setBassBoostFreq(st.bassBoostFreq);
      setSubBassDb(st.subBassDb);
      setLowTrimDb(st.lowTrimDb);
      setMidTrimDb(st.midTrimDb);
      setHighTrimDb(st.highTrimDb);
      setStereoWidth(st.stereoWidth);

      // Push restored values to AudioDsp engine immediately
      st.bandsL.forEach((g, idx) => engine.setBandGain('L', idx, g));
      st.bandsR.forEach((g, idx) => engine.setBandGain('R', idx, g));
      engine.syncStoredTuning(st.bandsL, st.bandsR, st.bassBoostGain);
      engine.setChannelVolume('L', st.lVol);
      engine.setChannelVolume('R', st.rVol);
      st.paramPoints.forEach((p, idx) => engine.updateParamPoint(idx, p));
      engine.setMbcEnabled(st.mbcEnabled);
      engine.setLimiterEnabled(st.limiterEnabled);
      engine.setCrossover(st.crossoverFreq, 'LOWPASS');
      engine.setSubsonic(st.subsonicFreq);
      engine.setBassBoost(st.bassBoostFreq, st.bassBoostGain);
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
    },
    [engine]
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
    engine.syncStoredTuning(bandsL, bandsR, bassBoostGain);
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
    rightVuNeedle: 0
  });
  const [fftData, setFftData] = useState<Uint8Array<ArrayBuffer> | null>(null);
  const [rtaFftData, setRtaFftData] = useState<Uint8Array<ArrayBuffer> | null>(null);
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);

  // Now Playing metadata
  const [nowPlaying, setNowPlaying] = useState<NowPlayingTrack>({
    title: 'Studio Sub-Bass Master Track',
    artist: 'TK EQ Master Audio Engine',
    album: 'Reference Console Vol. 1',
    sourceApp: 'TK EQ Master Native DSP',
    duration: 180,
    currentTime: 45,
    isPlaying: true,
    sampleRate: 48000,
    bitDepth: 24,
    channels: 2
  });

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

  // Throttled RAF loop (~22fps / 45ms) for live level meters, FFT curve, and LED strip animation
  const animationFrameRef = useRef<number | null>(null);
  const lastMeterUpdateRef = useRef<number>(0);
  const [idlePhase, setIdlePhase] = useState<number>(0);

  useEffect(() => {
    let isRunning = true;
    const needsRta =
      ((activeTab === 'MIXER' || activeTab === 'CONSOLE') && rtaOverlayEnabled) ||
      activeTab === 'VU / SIGNAL';

    const updateMeters = (timestamp: number) => {
      if (!isRunning) return;

      if (timestamp - lastMeterUpdateRef.current >= 45) {
        lastMeterUpdateRef.current = timestamp;
        const currentLevels = engine.getAudioLevels();
        const currentFft = engine.getFftData();
        setLevels(currentLevels);
        setIsAudioPlaying(engine.isAudioPlaying());
        if (currentFft) {
          setFftData(new Uint8Array(currentFft));
        }
        if (needsRta) {
          const currentRtaFft = engine.getRtaFftData();
          if (currentRtaFft) {
            setRtaFftData(new Uint8Array(currentRtaFft));
          }
        }
        if (ledBarEnabled || needsRta) {
          setIdlePhase((p) => (p + 1) % 3600);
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
  }, [engine, ledBarEnabled, rtaOverlayEnabled, activeTab]);

  // Master DSP Toggle
  const handleToggleMasterDsp = () => {
    const nextVal = !masterDspOn;
    setMasterDspOn(nextVal);
    engine.setMasterDsp(nextVal);
    AudioDspPlugin.setMasterDsp({ enabled: nextVal });
    recordSnapshot(getCurrentStateSnapshot(), true);
  };

  // Band Gain Change
  const handleBandGainChange = (channel: 'L' | 'R' | 'BOTH', index: number, value: number) => {
    if (channel === 'L' || channel === 'BOTH') {
      setBandsL((prev) => {
        const next = [...prev];
        next[index] = value;
        return next;
      });
      engine.setBandGain('L', index, value);
      AudioDspPlugin.setBandGain({ channel: 'L', bandIndex: index, gainDb: value });
    }

    if (channel === 'R' || channel === 'BOTH') {
      setBandsR((prev) => {
        const next = [...prev];
        next[index] = value;
        return next;
      });
      engine.setBandGain('R', index, value);
      AudioDspPlugin.setBandGain({ channel: 'R', bandIndex: index, gainDb: value });
    }

    engine.syncStoredTuning(
      channel === 'L' || channel === 'BOTH' ? Object.assign([...bandsL], { [index]: value }) : bandsL,
      channel === 'R' || channel === 'BOTH' ? Object.assign([...bandsR], { [index]: value }) : bandsR,
      bassBoostGain
    );

    // Debounced history record
    recordSnapshot(
      {
        ...getCurrentStateSnapshot(),
        bandsL: channel === 'L' || channel === 'BOTH' ? Object.assign([...bandsL], { [index]: value }) : bandsL,
        bandsR: channel === 'R' || channel === 'BOTH' ? Object.assign([...bandsR], { [index]: value }) : bandsR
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
    setMbcEnabled(nextVal);
    engine.setMbcEnabled(nextVal);
    recordSnapshot({ ...getCurrentStateSnapshot(), mbcEnabled: nextVal }, true);
  };

  const handleToggleLimiter = () => {
    const nextVal = !limiterEnabled;
    setLimiterEnabled(nextVal);
    engine.setLimiterEnabled(nextVal);
    AudioDspPlugin.setLimiter({ enabled: nextVal });
    recordSnapshot({ ...getCurrentStateSnapshot(), limiterEnabled: nextVal }, true);
  };

  const handleUpdateCompressor = (threshold: number, ratio: number, knee: number, attack: number) => {
    engine.updateDynamics(threshold, ratio, knee, attack);
    AudioDspPlugin.setCompressor({
      enabled: mbcEnabled,
      threshold,
      ratio,
      knee,
      attack,
      release: 250
    });
    recordSnapshot(getCurrentStateSnapshot(), false);
  };

  // Crossover & Subsonic
  const handleUpdateCrossover = (freq: number) => {
    setCrossoverFreq(freq);
    engine.setCrossover(freq, 'LOWPASS');
    recordSnapshot({ ...getCurrentStateSnapshot(), crossoverFreq: freq }, false);
  };

  const handleUpdateSubsonic = (freq: number) => {
    setSubsonicFreq(freq);
    engine.setSubsonic(freq);
    recordSnapshot({ ...getCurrentStateSnapshot(), subsonicFreq: freq }, false);
  };

  // Bass Boost
  const handleUpdateBassBoost = (freq: number, gain: number) => {
    setBassBoostFreq(freq);
    setBassBoostGain(gain);
    engine.setBassBoost(freq, gain);
    engine.syncStoredTuning(bandsL, bandsR, gain);
    AudioDspPlugin.setBassBoost({ enabled: gain > 0, strength: (gain / 12) * 1000 });
    recordSnapshot({ ...getCurrentStateSnapshot(), bassBoostGain: gain, bassBoostFreq: freq }, false);
  };

  // Spatial Stereo Width
  const handleUpdateStereoWidth = (width: number) => {
    setStereoWidth(width);
    engine.setStereoWidth(width);
    AudioDspPlugin.setVirtualizer({ enabled: width !== 100, strength: (width / 200) * 1000 });
    recordSnapshot({ ...getCurrentStateSnapshot(), stereoWidth: width }, false);
  };

  // Presets Application with full AudioPreset schema (30-band L/R + Parametric + Mixer + Dynamics + Spatial)
  const handleApplyPreset = (preset: AudioPreset) => {
    const nextBands = [...preset.eq30Bands];
    setBandsL(nextBands);
    setBandsR([...nextBands]);
    setLinkLR(preset.linkLR);

    // Apply all 30 EQ bands (L & R) to Web Audio DSP and Native Android Capacitor plugin
    nextBands.forEach((g, idx) => {
      engine.setBandGain('BOTH', idx, g);
    });
    AudioDspPlugin.setAllBands({ channel: 'L', gains: nextBands });
    AudioDspPlugin.setAllBands({ channel: 'R', gains: nextBands });

    // Update Parametric EQ points & curves in real time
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

    // Update Mixer levels in real time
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

    const boostGain = (preset.mixer.bassBoostPct / 100) * 12;
    setBassBoostGain(boostGain);
    engine.setBassBoost(60, boostGain);
    engine.syncStoredTuning(nextBands, nextBands, boostGain);
    AudioDspPlugin.setBassBoost({
      enabled: boostGain > 0,
      strength: (boostGain / 12) * 1000
    });

    setLimiterEnabled(preset.mixer.limiterEnabled);
    engine.setLimiterEnabled(preset.mixer.limiterEnabled);
    AudioDspPlugin.setLimiter({ enabled: preset.mixer.limiterEnabled });

    // Dynamics parameters
    setMbcEnabled(preset.dynamics.mbcEnabled);
    engine.setMbcEnabled(preset.dynamics.mbcEnabled);
    engine.updateDynamics(
      preset.dynamics.thresholdDb,
      preset.dynamics.ratio,
      preset.dynamics.kneeDb,
      preset.dynamics.attackMs
    );
    AudioDspPlugin.setCompressor({
      enabled: preset.dynamics.mbcEnabled,
      threshold: preset.dynamics.thresholdDb,
      ratio: preset.dynamics.ratio,
      knee: preset.dynamics.kneeDb,
      attack: preset.dynamics.attackMs,
      release: 250
    });

    // Spatial parameters
    const width = preset.spatial.enabled ? 100 + preset.spatial.widthPct : 100;
    setStereoWidth(width);
    engine.setStereoWidth(width);
    AudioDspPlugin.setVirtualizer({
      enabled: width !== 100,
      strength: (width / 200) * 1000
    });

    // Record immediate snapshot in undo history
    recordSnapshot(
      {
        bandsL: nextBands,
        bandsR: [...nextBands],
        lVol,
        rVol,
        linkLR: preset.linkLR,
        paramPoints: nextParamPoints,
        mbcEnabled: preset.dynamics.mbcEnabled,
        limiterEnabled: preset.mixer.limiterEnabled,
        crossoverFreq,
        subsonicFreq: preset.mixer.subsonicHz,
        bassBoostGain: boostGain,
        bassBoostFreq: 60,
        subBassDb: preset.mixer.subBassDb,
        lowTrimDb: preset.mixer.lowDb,
        midTrimDb: preset.mixer.midDb,
        highTrimDb: preset.mixer.highDb,
        stereoWidth: width
      },
      true
    );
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
    engine.syncStoredTuning(zeroBands, zeroBands, bassBoostGain);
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
  const hashImportHandledRef = useRef<boolean>(false);

  const showAppToast = (msg: string) => {
    setSharedLoadToast(msg);
    window.setTimeout(() => {
      setSharedLoadToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleApplyDecodedConfig = (decoded: DecodedDspConfig) => {
    handleApplyPreset(decoded.preset);

    const nextBandsL = [...decoded.preset.eq30Bands];
    const nextBandsR =
      decoded.bandsR && !decoded.preset.linkLR ? [...decoded.bandsR] : [...nextBandsL];

    if (decoded.bandsR && !decoded.preset.linkLR) {
      setBandsR(nextBandsR);
      nextBandsR.forEach((g, idx) => engine.setBandGain('R', idx, g));
      AudioDspPlugin.setAllBands({ channel: 'R', gains: nextBandsR });
      const boostGain = (decoded.preset.mixer.bassBoostPct / 100) * 12;
      engine.syncStoredTuning(nextBandsL, nextBandsR, boostGain);
    }

    if (typeof decoded.crossoverFreq === 'number') {
      setCrossoverFreq(decoded.crossoverFreq);
      engine.setCrossover(decoded.crossoverFreq, 'LOWPASS');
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
  };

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
    setActiveTab('PRESETS');
    setSharedLoadToast(t.presets.qrToastAutoLoaded(decoded.preset.name));

    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // Ignore history restriction in sandboxed frames
    }

    const timer = window.setTimeout(() => setSharedLoadToast(null), 4500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    if (channelId === 'low') {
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
      handleUpdateBassBoost(bassBoostFreq, val);
    } else if (channelId === 'subsonic') {
      handleUpdateSubsonic(val);
    } else if (channelId === 'subbass') {
      setSubBassDb(val);
      engine.setMixerTone('subbass', val);
      recordSnapshot({ ...getCurrentStateSnapshot(), subBassDb: val }, false);
    }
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
    bassBoostPct: Math.round((bassBoostGain / 12) * 100),
    subsonicHz: subsonicFreq,
    subBassDb: subBassDb,
    limiterEnabled: limiterEnabled
  };

  const currentDynamics = {
    mbcEnabled: mbcEnabled,
    thresholdDb: -18,
    ratio: 3.0,
    kneeDb: 6.0,
    attackMs: 25
  };

  const currentSpatial = {
    enabled: stereoWidth !== 100,
    widthPct: Math.max(0, stereoWidth - 100)
  };

  return (
    <div
      onClick={() => engine.initContext()}
      className="flex flex-col h-[100dvh] min-h-[100dvh] w-[100vw] max-w-[100vw] m-0 p-0 bg-[#090b0f] text-slate-100 overflow-hidden font-mono-console select-none relative pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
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

      {/* Persistent Studio Console Header with Language Switcher, A/B, Undo/Redo, RTA 60, LED BAR, Touch Lock */}
      <ConsoleHeader
        activeTab={activeTab}
        language={language}
        t={t}
        masterDspOn={masterDspOn}
        mbcActive={mbcEnabled}
        fftData={fftData}
        abCompareMode={abCompareMode}
        canUndo={canUndo}
        canRedo={canRedo}
        isTouchLocked={isTouchLocked}
        ledBarEnabled={ledBarEnabled}
        rtaOverlayEnabled={rtaOverlayEnabled}
        onSelectTab={setActiveTab}
        onChangeLanguage={handleChangeLanguage}
        onToggleMasterDsp={handleToggleMasterDsp}
        onToggleAbCompare={handleToggleAbCompare}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleTouchLock={handleToggleTouchLock}
        onToggleLedBar={handleToggleLedBar}
        onToggleRtaOverlay={handleToggleRtaOverlay}
        onOpenQrShare={() => setHeaderQrOpen(true)}
      />

      {/* Main Tab View Canvas */}
      <main className="flex-1 min-h-0 w-full overflow-hidden flex flex-col relative">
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
              bassBoostGain,
              subsonicFreq,
              subBassDb
            }}
            limiterActive={limiterEnabled}
            masterDspOn={masterDspOn && abCompareMode === 'A'}
            ledBarEnabled={ledBarEnabled}
            rtaOverlayEnabled={rtaOverlayEnabled}
            rtaExpanded={rtaExpanded}
            isMicActive={isMicActive}
            isAudioPlaying={isAudioPlaying}
            idlePhase={idlePhase}
            onToggleLimiter={handleToggleLimiter}
            onToggleLedBar={handleToggleLedBar}
            onToggleRtaOverlay={handleToggleRtaOverlay}
            onToggleRtaExpand={() => setRtaExpanded((prev) => !prev)}
            onToggleMic={handleToggleMic}
            onTogglePlayDemo={handleTogglePlayDemo}
            onUploadAudioFile={handleUploadAudioFile}
            onChangeRtaSpeed={handleChangeRtaSpeed}
            onFaderChange={handleFaderChange}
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
            onBandChange={handleBandGainChange}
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
              bassBoostGain,
              subsonicFreq,
              subBassDb
            }}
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
          />
        )}

        {(activeTab === 'DYNAMICS') && (
          <DynamicsView
            mbcEnabled={mbcEnabled}
            limiterEnabled={limiterEnabled}
            onToggleMbc={handleToggleMbc}
            onToggleLimiter={handleToggleLimiter}
            onUpdateCompressor={handleUpdateCompressor}
          />
        )}

        {(activeTab === 'SPATIAL' || activeTab === 'FX / DSP') && (
          <SpatialView
            stereoWidth={stereoWidth}
            bassBoostGain={bassBoostGain}
            bassBoostFreq={bassBoostFreq}
            onUpdateWidth={handleUpdateStereoWidth}
            onUpdateBassBoost={handleUpdateBassBoost}
          />
        )}

        {activeTab === 'PRESETS' && (
          <PresetsView
            t={t}
            presets={presets}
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
            onApplyPreset={handleApplyPreset}
            onApplyDecodedConfig={handleApplyDecodedConfig}
            onSavePreset={handleSavePreset}
            onDeletePreset={handleDeletePreset}
            onResetBands={handleResetBands}
          />
        )}

        {activeTab === 'VU / SIGNAL' && (
          <SignalVuView
            levels={levels}
            rtaFftData={rtaFftData}
            sampleRate={engine.getSampleRate()}
            masterDspOn={masterDspOn && abCompareMode === 'A'}
            idlePhase={idlePhase}
            nowPlaying={nowPlaying}
            isMicActive={isMicActive}
            onToggleMic={handleToggleMic}
            onChangeRtaSpeed={handleChangeRtaSpeed}
            onRequestNotificationListener={handleRequestNotificationListener}
          />
        )}

        {activeTab === 'XOVER' && (
          <CrossoverView
            crossoverFreq={crossoverFreq}
            subsonicFreq={subsonicFreq}
            onUpdateCrossover={handleUpdateCrossover}
            onUpdateSubsonic={handleUpdateSubsonic}
          />
        )}

        {activeTab === 'SUB LAB' && (
          <SubLabView
            crossoverFreq={crossoverFreq}
            subsonicFreq={subsonicFreq}
            bassBoostGain={bassBoostGain}
          />
        )}

        {activeTab === 'EXT / IO' && (
          <ExtIoView
            sampleRate={nowPlaying.sampleRate}
            bitDepth={nowPlaying.bitDepth}
            channels={nowPlaying.channels}
          />
        )}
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
