import React, { useState, useEffect, useCallback } from 'react';
import { TranslationDictionary } from '../../i18n/translations';
import {
  Mic,
  AlertTriangle,
  Disc3,
  Radio,
  ShieldAlert,
  RefreshCw,
  Square,
  Speaker
} from 'lucide-react';
import { AudioDspEngine } from '../../services/audioDspEngine';
import {
  AudioSourceKind,
  InputMeterLevels,
  SystemCaptureStatus
} from '../../types/dsp';

interface LineInPanelProps {
  t: TranslationDictionary;
  engine: AudioDspEngine;
  isLineInActive: boolean;
  systemCaptureStatus?: SystemCaptureStatus;
  activeSource?: AudioSourceKind;
  inputLevels?: InputMeterLevels;
  isAudioPlaying: boolean;
  onTogglePlayDemo?: () => void;
  onUploadAudioFile?: (file: File) => void;
  onOutputDeviceChanged?: (label: string) => void;
  onStopSystemAudio?: () => Promise<void>;
  hideSystemBanner?: boolean;
  onShowToast: (msg: string) => void;
}

type SourceModeTab = 'internal' | 'line_in' | 'system_capture';

function dbToMeterPct(db: number): number {
  if (db <= -58) return 0;
  return Math.max(0, Math.min(100, ((db + 54) / 57) * 100));
}

export const LineInPanel: React.FC<LineInPanelProps> = ({
  t,
  engine,
  isLineInActive,
  systemCaptureStatus: propSystemCaptureStatus,
  activeSource: propActiveSource,
  inputLevels: propInputLevels,
  onOutputDeviceChanged,
  onStopSystemAudio,
  hideSystemBanner = false,
  onShowToast
}) => {
  const systemCaptureStatus = propSystemCaptureStatus ?? engine.getSystemCaptureStatus();
  const activeSource = propActiveSource ?? engine.getActiveSourceKind();
  const inputLevels = propInputLevels ?? engine.getInputMeterLevels();
  const savedPrefs = engine.getSavedIoPrefs();
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputSupported, setOutputSupported] = useState<boolean>(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(savedPrefs.inputDeviceId);
  const [selectedOutputId, setSelectedOutputId] = useState<string>(savedPrefs.outputDeviceId);
  const [trimDb, setTrimDb] = useState<number>(savedPrefs.trimDb);
  const [monoSum, setMonoSum] = useState<boolean>(savedPrefs.monoSum);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [systemCaptureMode, setSystemCaptureMode] = useState<'analysis' | 'monitor'>(() => engine.getSystemCaptureMode());
  const [selectedModeIntent, setSelectedModeIntent] = useState<SourceModeTab>(() =>
    isLineInActive
      ? 'line_in'
      : systemCaptureStatus === 'active'
      ? 'system_capture'
      : 'internal'
  );

  const refreshDevices = useCallback(async () => {
    const [inputs, outputs] = await Promise.all([
      engine.getAudioInputDevices(),
      engine.getAudioOutputDevices()
    ]);
    setInputDevices(inputs);
    setOutputDevices(outputs);
    setOutputSupported(engine.isOutputSelectionSupported());
  }, [engine]);

  useEffect(() => {
    void refreshDevices();
  }, [refreshDevices]);

  // Keep selected mode tab aligned with live active source
  useEffect(() => {
    if (isLineInActive) {
      setSelectedModeIntent('line_in');
    } else if (systemCaptureStatus === 'active' || systemCaptureStatus === 'starting') {
      setSelectedModeIntent('system_capture');
    }
  }, [isLineInActive, systemCaptureStatus]);

  const effectiveMode: SourceModeTab = isLineInActive
    ? 'line_in'
    : systemCaptureStatus === 'active' || systemCaptureStatus === 'starting'
    ? 'system_capture'
    : activeSource === 'file' || activeSource === 'test_beat'
    ? 'internal'
    : selectedModeIntent;

  const handleSelectInternal = async () => {
    setSelectedModeIntent('internal');
    setIsMuted(false);
    engine.stopLineIn();
    await engine.stopSystemCapture();
    if (onStopSystemAudio) {
      await onStopSystemAudio();
    }
  };

  const handleStartLineIn = async (deviceId: string = selectedDeviceId) => {
    setSelectedModeIntent('line_in');
    setSelectedDeviceId(deviceId);
    setIsMuted(false);
    const success = await engine.startLineIn(
      deviceId === 'default' ? undefined : deviceId,
      monoSum,
      trimDb
    );
    if (success) {
      void refreshDevices();
      onShowToast(t.lineIn.liveBadge);
    } else {
      onShowToast(t.diagnostics.issues.mic_permission_denied);
    }
  };

  const handleStartSystemCapture = async () => {
    setSelectedModeIntent('system_capture');
    setIsMuted(false);
    engine.setSystemCaptureMode(systemCaptureMode);
    const ok = await engine.startSystemCapture(trimDb, monoSum, false);
    if (ok) {
      onShowToast(t.lineIn.systemBadge);
    } else {
      setSelectedModeIntent('internal');
      const notice = engine.getLastSystemCaptureNotice();
      if (notice === 'restricted_browser') {
        onShowToast(t.lineIn.statusBrowserRestricted);
      } else if (notice === 'permission_denied') {
        onShowToast(t.lineIn.statusPermissionDenied);
      } else if (notice === 'blocked_by_app') {
        onShowToast(t.lineIn.statusBlockedByApp);
      }
    }
  };

  const handleStopSystemCapture = async () => {
    await engine.stopSystemCapture();
    if (onStopSystemAudio) {
      await onStopSystemAudio();
    }
    setSelectedModeIntent('internal');
  };

  const handleSystemCaptureModeChange = (mode: 'analysis' | 'monitor') => {
    setSystemCaptureMode(mode);
    engine.setSystemCaptureMode(mode);
  };

  const handleOutputDeviceChange = async (deviceId: string) => {
    setSelectedOutputId(deviceId);
    const dev = outputDevices.find((d) => d.deviceId === deviceId);
    const label =
      deviceId === 'default'
        ? t.lineIn.outputDefault
        : dev?.label || `Output (${deviceId.slice(0, 6)})`;
    onOutputDeviceChanged?.(label);
    const res = await engine.setOutputDevice(deviceId);
    if (!res.supported) {
      onShowToast(t.lineIn.outputUnsupported);
    }
  };

  const handleTrimChange = (val: number) => {
    setTrimDb(val);
    const effectiveTrim = isMuted ? -60 : val;
    engine.setLineInTrim(effectiveTrim);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    engine.setLineInTrim(nextMuted ? -60 : trimDb);
  };

  const handleMonoToggle = () => {
    const nextMono = !monoSum;
    setMonoSum(nextMono);
    engine.setLineInMono(nextMono);
  };

  const showSystemBanner =
    !hideSystemBanner && systemCaptureStatus === 'active';

  const systemStatusMessage =
    systemCaptureStatus === 'starting'
      ? t.lineIn.statusStarting
      : systemCaptureStatus === 'active'
      ? t.lineIn.statusCaptureActive
      : systemCaptureStatus === 'restricted_browser'
      ? t.lineIn.statusBrowserRestricted
      : systemCaptureStatus === 'blocked_by_app'
      ? t.lineIn.statusBlockedByApp
      : systemCaptureStatus === 'permission_denied'
      ? t.lineIn.statusPermissionDenied
      : systemCaptureStatus === 'error'
      ? t.lineIn.statusError
      : t.lineIn.statusIdle;

  const isSystemBlocked =
    systemCaptureStatus === 'restricted_browser' ||
    systemCaptureStatus === 'blocked_by_app' ||
    systemCaptureStatus === 'permission_denied' ||
    systemCaptureStatus === 'error';

  const inputPctL = dbToMeterPct(inputLevels.leftPeakDb);
  const inputPctR = dbToMeterPct(inputLevels.rightPeakDb);

  return (
    <div className="bg-[#12151C] border border-[#2A303E] rounded-md p-2.5 sm:p-3 flex flex-col gap-2.5 shadow-lg shrink-0">
      {/* Header & 3-Mode Source Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#202532]">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              (isLineInActive || systemCaptureStatus === 'active') && !isMuted
                ? 'bg-emerald-400 led-glow-green animate-pulse'
                : isSystemBlocked
                ? 'bg-red-500 led-glow-red'
                : 'bg-slate-600'
            }`}
          />
          <span className="text-[11px] sm:text-[12px] font-display-console font-bold text-slate-100 tracking-wider">
            {t.lineIn.title}
          </span>
          {isLineInActive && (
            <span className="px-2 py-0.5 text-[9px] font-mono-console font-bold bg-[#15231D] text-emerald-400 border border-emerald-800 rounded led-glow-green">
              {t.lineIn.liveBadge}
            </span>
          )}
          {systemCaptureStatus === 'active' && (
            <span className="px-2 py-0.5 text-[9px] font-mono-console font-bold bg-[#102029] text-cyan-300 border border-cyan-600/80 rounded shadow-[0_0_8px_rgba(56,189,248,0.3)]">
              {t.lineIn.systemBadge}
            </span>
          )}
        </div>

        {/* 3-Mode Source Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1 bg-[#090C10] p-0.5 rounded border border-[#1E232E]">
          <button
            type="button"
            onClick={() => void handleSelectInternal()}
            className={`px-2.5 py-1 text-[10px] font-ui-i18n font-bold rounded flex items-center gap-1.5 transition-all cursor-pointer ${
              effectiveMode === 'internal'
                ? 'bg-[#FF5722] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A1F2B]'
            }`}
          >
            <Disc3 className="w-3 h-3 shrink-0" />
            <span>{t.lineIn.internalMode}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleStartLineIn(selectedDeviceId)}
            className={`px-2.5 py-1 text-[10px] font-ui-i18n font-bold rounded flex items-center gap-1.5 transition-all cursor-pointer ${
              effectiveMode === 'line_in'
                ? 'bg-[#00E676] text-black shadow-[0_0_10px_rgba(0,230,118,0.4)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A1F2B]'
            }`}
          >
            <Mic className="w-3 h-3 shrink-0" />
            <span>{t.lineIn.lineInMode}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleStartSystemCapture()}
            className={`px-2.5 py-1 text-[10px] font-ui-i18n font-bold rounded flex items-center gap-1.5 transition-all cursor-pointer ${
              effectiveMode === 'system_capture'
                ? 'bg-cyan-400 text-black shadow-[0_0_10px_rgba(56,189,248,0.45)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A1F2B]'
            }`}
          >
            <Radio className="w-3 h-3 shrink-0" />
            <span>{t.lineIn.systemCaptureMode}</span>
          </button>
        </div>
      </div>

      {/* System / Other-App Capture Status & Clear Fallback Banner */}
      {showSystemBanner && (
        <div
          className={`px-3 py-2 rounded border text-[10px] sm:text-[10.5px] font-ui-i18n flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow ${
            systemCaptureStatus === 'active'
              ? 'bg-cyan-950/60 border-cyan-500/70 text-cyan-100'
              : isSystemBlocked
              ? 'bg-red-950/70 border-red-500/70 text-red-100'
              : 'bg-[#101622] border-cyan-700/50 text-slate-200'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            {isSystemBlocked ? (
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5 sm:mt-0" />
            ) : (
              <Radio className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 sm:mt-0" />
            )}
            <span>{systemStatusMessage}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {systemCaptureStatus === 'active' ? (
              <button
                type="button"
                onClick={() => void handleStopSystemCapture()}
                className="px-2.5 py-1 text-[9.5px] font-mono-console font-bold rounded border bg-red-950/80 border-red-500/70 text-red-200 hover:bg-red-900 flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-2.5 h-2.5" />
                <span>{t.lineIn.stopCapture}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartSystemCapture()}
                className="px-2.5 py-1 text-[9.5px] font-mono-console font-bold rounded border bg-cyan-950/80 border-cyan-500/70 text-cyan-200 hover:bg-cyan-900 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                <span>{t.lineIn.retryCapture}</span>
              </button>
            )}

            {isSystemBlocked && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSelectInternal()}
                  className="px-2 py-1 text-[9.5px] font-ui-i18n font-bold rounded border bg-[#291711] border-[#FF5722]/70 text-amber-200 hover:bg-[#3A2017] cursor-pointer"
                >
                  {t.lineIn.internalMode}
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartLineIn(selectedDeviceId)}
                  className="px-2 py-1 text-[9.5px] font-ui-i18n font-bold rounded border bg-[#13241C] border-emerald-500/70 text-emerald-200 hover:bg-[#193327] cursor-pointer"
                >
                  {t.lineIn.lineInMode}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {effectiveMode === 'system_capture' && (
        <section className="rounded-lg border border-cyan-900/70 bg-[#0B1720] p-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[9px] font-mono-console font-bold tracking-wider text-cyan-300">EXTERNAL AUDIO PROCESSING MODE</span>
            <span className="text-[9px] text-slate-500">ONE CAPTURE → ONE DSP ENGINE</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={systemCaptureMode === 'analysis'}
              onClick={() => handleSystemCaptureModeChange('analysis')}
              className={`rounded border px-3 py-2 text-[10px] font-bold transition-colors ${systemCaptureMode === 'analysis' ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200' : 'bg-[#151B25] border-[#30394A] text-slate-400'}`}
            >
              ANALYSIS / วิเคราะห์
            </button>
            <button
              type="button"
              aria-pressed={systemCaptureMode === 'monitor'}
              onClick={() => handleSystemCaptureModeChange('monitor')}
              className={`rounded border px-3 py-2 text-[10px] font-bold transition-colors ${systemCaptureMode === 'monitor' ? 'bg-cyan-950/70 border-cyan-400 text-cyan-100' : 'bg-[#151B25] border-[#30394A] text-slate-400'}`}
            >
              PROCESSED MONITOR / ฟังผ่าน DSP
            </button>
          </div>
          <p className="text-[9px] leading-relaxed text-slate-400">
            {systemCaptureMode === 'analysis'
              ? 'Analysis: เสียงที่จับได้จะผ่าน DSP และมิเตอร์ แต่ปิดเสียงออกจาก TK EQ เพื่อไม่ให้เกิดเสียงซ้อน (เสียง YouTube ต้นฉบับยังเล่นตามปกติ)'
              : 'Monitor: เปิดเสียงที่ผ่าน DSP ออกลำโพงแล้ว โปรดลดหรือปิดเสียง YouTube ต้นฉบับด้วยตนเองเพื่อป้องกันเสียงซ้อน เพราะ Android ไม่อนุญาตให้ TK EQ ปิดเสียงแอปต้นทาง'}
          </p>
        </section>
      )}

      {/* Feedback Safety Guard Warning Banner (When Live Line-In is Active) */}
      {isLineInActive && (
        <div className="bg-amber-950/80 border border-amber-500/70 text-amber-200 text-[10px] sm:text-[10.5px] font-ui-i18n px-3 py-2 rounded flex items-center justify-between gap-2 shadow">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{t.lineIn.warningBanner}</span>
          </div>
          <button
            type="button"
            onClick={handleToggleMute}
            className={`px-2.5 py-1 text-[9.5px] font-mono-console font-bold rounded border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              isMuted
                ? 'bg-red-600 text-white border-red-400 animate-pulse'
                : 'bg-[#291711] text-amber-300 border-amber-600 hover:bg-[#3D2216]'
            }`}
          >
            {isMuted ? t.lineIn.unmuteInput : t.lineIn.muteInput}
          </button>
        </div>
      )}

      {/* External Input Controls, Trim, Input Clip Meter, Mono/Stereo & Output Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
        {/* 1. Input Device Selector */}
        <div className="flex flex-col bg-[#0A0D12] border border-[#1E2533] p-2 rounded">
          <label className="text-[9.5px] font-mono-console font-bold text-slate-300 mb-1">
            {t.lineIn.deviceSelect}
          </label>
          <select
            aria-label={t.lineIn.deviceSelect}
            value={selectedDeviceId}
            onChange={(e) => void handleStartLineIn(e.target.value)}
            className="bg-[#141822] text-slate-100 text-[10.5px] font-ui-i18n rounded px-2 py-1 border border-[#2A3447] focus:outline-none cursor-pointer"
          >
            <option value="default">{t.lineIn.defaultDevice}</option>
            {inputDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `USB / Line-In Device (${d.deviceId.slice(0, 6)}...)`}
              </option>
            ))}
          </select>
          <span className="text-[8.5px] text-slate-500 mt-1 truncate">
            {t.lineIn.deviceHint}
          </span>
        </div>

        {/* 2. Output Device Selector */}
        <div className="flex flex-col bg-[#0A0D12] border border-[#1E2533] p-2 rounded">
          <label className="text-[9.5px] font-mono-console font-bold text-slate-300 mb-1 flex items-center gap-1">
            <Speaker className="w-3 h-3 text-cyan-400" />
            <span>{t.lineIn.outputDeviceSelect}</span>
          </label>
          <select
            aria-label={t.lineIn.outputDeviceSelect}
            value={selectedOutputId}
            onChange={(e) => void handleOutputDeviceChange(e.target.value)}
            className="bg-[#141822] text-slate-100 text-[10.5px] font-ui-i18n rounded px-2 py-1 border border-[#2A3447] focus:outline-none cursor-pointer"
          >
            <option value="default">{t.lineIn.outputDefault}</option>
            {outputDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Audio Output (${d.deviceId.slice(0, 6)}...)`}
              </option>
            ))}
          </select>
          <span className="text-[8.5px] text-slate-500 mt-1 truncate">
            {outputSupported ? t.lineIn.outputDefault : t.lineIn.outputUnsupported}
          </span>
        </div>

        {/* 3. Input Trim / Gain + Pre-DSP Input Peak & Clip LED Meter */}
        <div className="flex flex-col bg-[#0A0D12] border border-[#1E2533] p-2 rounded">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9.5px] font-mono-console font-bold text-slate-300">
              {t.lineIn.trimGain}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`px-1.5 py-0.2 rounded text-[8px] font-mono-console font-bold border ${
                  inputLevels.clipping
                    ? 'bg-red-600 text-white border-red-400 led-glow-red animate-pulse'
                    : 'bg-[#151A24] text-slate-500 border-[#263042]'
                }`}
              >
                {t.lineIn.clipLed}
              </span>
              <span className="text-[10px] font-mono-console font-bold text-amber-400 tabular-nums">
                {trimDb > 0 ? `+${trimDb.toFixed(1)} dB` : `${trimDb.toFixed(1)} dB`}
              </span>
            </div>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={trimDb}
            onChange={(e) => handleTrimChange(parseFloat(e.target.value))}
            className="w-full accent-[#FF5722] cursor-pointer"
          />
          {/* Pre-DSP Stereo Input Peak Bars */}
          <div className="flex flex-col gap-0.5 mt-1.5">
            <div className="flex items-center gap-1">
              <span className="text-[7.5px] font-mono-console text-emerald-400 w-3">L</span>
              <div className="flex-1 h-1.5 bg-[#151A24] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${inputPctL}%`,
                    backgroundColor: inputPctL > 88 ? '#EF4444' : inputPctL > 68 ? '#FF9800' : '#00E676'
                  }}
                />
              </div>
              <span className="text-[7.5px] font-mono-console text-slate-400 tabular-nums w-8 text-right">
                {inputLevels.leftPeakDb <= -58 ? '-∞' : `${inputLevels.leftPeakDb.toFixed(0)}`}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[7.5px] font-mono-console text-amber-400 w-3">R</span>
              <div className="flex-1 h-1.5 bg-[#151A24] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${inputPctR}%`,
                    backgroundColor: inputPctR > 88 ? '#EF4444' : inputPctR > 68 ? '#FF9800' : '#00E676'
                  }}
                />
              </div>
              <span className="text-[7.5px] font-mono-console text-slate-400 tabular-nums w-8 text-right">
                {inputLevels.rightPeakDb <= -58 ? '-∞' : `${inputLevels.rightPeakDb.toFixed(0)}`}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Mono / Stereo Sum Toggle */}
        <div className="flex flex-col bg-[#0A0D12] border border-[#1E2533] p-2 rounded justify-between">
          <span className="text-[9.5px] font-mono-console font-bold text-slate-300 mb-1">
            {t.lineIn.monoStereo}
          </span>
          <div className="grid grid-cols-2 gap-1.5 mt-1">
            <button
              type="button"
              onClick={() => {
                if (monoSum) handleMonoToggle();
              }}
              className={`py-1 text-[10px] font-mono-console font-bold rounded border transition-all cursor-pointer ${
                !monoSum
                  ? 'bg-[#15231D] text-emerald-400 border-emerald-600 shadow-sm'
                  : 'bg-[#181C26] text-slate-400 hover:text-slate-200 border-[#283142]'
              }`}
            >
              STEREO (L/R)
            </button>
            <button
              type="button"
              onClick={() => {
                if (!monoSum) handleMonoToggle();
              }}
              className={`py-1 text-[10px] font-mono-console font-bold rounded border transition-all cursor-pointer ${
                monoSum
                  ? 'bg-[#102029] text-cyan-300 border-cyan-500 shadow-sm'
                  : 'bg-[#181C26] text-slate-400 hover:text-slate-200 border-[#283142]'
              }`}
            >
              MONO SUM
            </button>
          </div>
          <span className="text-[8.5px] text-slate-500 mt-1 truncate">
            {monoSum ? 'Mono summed to L & R DSP' : 'Discrete stereo L/R processing'}
          </span>
        </div>
      </div>
    </div>
  );
};
