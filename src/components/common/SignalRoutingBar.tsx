import React from 'react';
import { TranslationDictionary } from '../../i18n/translations';
import {
  AbCompareMode,
  AudioLevels,
  AudioSourceKind,
  SystemCaptureStatus
} from '../../types/dsp';
import {
  ArrowRight,
  Cpu,
  Disc3,
  Mic,
  MonitorSpeaker,
  Radio,
  ShieldAlert,
  Speaker
} from 'lucide-react';

interface SignalRoutingBarProps {
  t: TranslationDictionary;
  activeSource: AudioSourceKind;
  systemCaptureStatus: SystemCaptureStatus;
  masterDspOn: boolean;
  abCompareMode: AbCompareMode;
  dspGraphConnected: boolean;
  levels: AudioLevels;
  outputDeviceLabel?: string;
}

export const SignalRoutingBar: React.FC<SignalRoutingBarProps> = ({
  t,
  activeSource,
  systemCaptureStatus,
  masterDspOn,
  abCompareMode,
  dspGraphConnected,
  levels,
  outputDeviceLabel
}) => {
  const r = t.routing;
  const dspProcessingActive = masterDspOn && abCompareMode === 'A';
  const isBlocked =
    systemCaptureStatus === 'restricted_browser' ||
    systemCaptureStatus === 'blocked_by_app' ||
    systemCaptureStatus === 'permission_denied' ||
    systemCaptureStatus === 'error';

  const sourceText =
    activeSource === 'system_capture'
      ? r.sourceSystemActive
      : activeSource === 'line_in'
      ? r.sourceLineInActive
      : activeSource === 'microphone'
      ? r.sourceMicActive
      : activeSource === 'file' || activeSource === 'test_beat'
      ? r.sourceInternalPlaying
      : isBlocked
      ? r.sourceSystemBlocked
      : r.sourceInternalReady;

  const isSourceLive = activeSource !== 'none';

  const sourceBadgeClass = isSourceLive
    ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
    : isBlocked
    ? 'bg-red-950/60 border-red-500/60 text-red-300'
    : 'bg-[#10141D] border-[#263042] text-slate-300';

  const sourceIcon =
    activeSource === 'system_capture' ? (
      <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
    ) : activeSource === 'line_in' || activeSource === 'microphone' ? (
      <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
    ) : isBlocked ? (
      <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
    ) : (
      <Disc3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
    );

  const subNeedleL = Math.max(0, Math.min(100, levels.subLeftVuNeedle ?? 0));
  const subNeedleR = Math.max(0, Math.min(100, levels.subRightVuNeedle ?? 0));
  const subRmsL = levels.subLeftRms ?? -60;
  const subRmsR = levels.subRightRms ?? -60;

  return (
    <div className="bg-[#10131A] border border-[#242B3A] rounded-md px-2.5 py-2 flex flex-col gap-1.5 shadow-md shrink-0">
      {/* Top Status Strip: Routing Title + Live DSP Status Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-mono-console font-bold tracking-wider text-cyan-300 uppercase whitespace-nowrap">
            {r.title}
          </span>
          <span className="text-[9px] font-mono-console text-slate-500 hidden sm:inline">
            • {dspGraphConnected ? '64-BIT FLOAT GRAPH READY' : 'GRAPH STANDBY'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-mono-console font-bold text-slate-400">
            {r.dspStatusLabel}:
          </span>
          <span
            className={`px-2 py-0.5 rounded border text-[9px] font-mono-console font-bold flex items-center gap-1.5 ${
              dspProcessingActive
                ? 'bg-[#13241C] border-emerald-500/70 text-emerald-300 shadow-[0_0_8px_rgba(0,230,118,0.2)]'
                : masterDspOn
                ? 'bg-[#291F11] border-amber-500/70 text-amber-300'
                : 'bg-[#231416] border-red-700/70 text-red-300'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                dspProcessingActive
                  ? 'bg-emerald-400 led-glow-green'
                  : masterDspOn
                  ? 'bg-amber-400 led-glow-amber'
                  : 'bg-red-500'
              }`}
            />
            <span>
              {dspProcessingActive ? r.dspActive : masterDspOn ? r.dspBypass : r.dspOff}
            </span>
          </span>
        </div>
      </div>

      {/* 3-Stage Live Signal Path Diagram + Dual L/R 25-80Hz SUB VU */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-1.5 items-stretch">
        {/* Stage 1: Input Source */}
        <div
          className={`lg:col-span-4 rounded border px-2 py-1.5 flex items-center justify-between gap-2 min-w-0 ${sourceBadgeClass}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {sourceIcon}
            <div className="flex flex-col min-w-0">
              <span className="text-[8.5px] font-mono-console text-slate-400 uppercase leading-tight">
                {r.stageSource}
              </span>
              <span className="text-[10px] font-ui-i18n font-bold truncate leading-tight">
                {sourceText}
              </span>
            </div>
          </div>
          <span
            className={`px-1.5 py-0.5 rounded text-[8px] font-mono-console font-bold shrink-0 ${
              isSourceLive
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                : isBlocked
                ? 'bg-red-500/20 text-red-300 border border-red-500/50'
                : 'bg-slate-800/80 text-slate-400 border border-slate-700'
            }`}
          >
            {isSourceLive ? r.statusCaptureOn : isBlocked ? r.statusBlocked : r.statusReady}
          </span>
        </div>

        {/* Stage 2: Master DSP Chain */}
        <div className="lg:col-span-4 rounded border border-[#232D3F] bg-[#0B0E14] px-2 py-1.5 flex items-center gap-2 min-w-0">
          <ArrowRight
            className={`w-3.5 h-3.5 shrink-0 hidden lg:block ${
              isSourceLive ? 'text-emerald-400' : 'text-slate-600'
            }`}
          />
          <Cpu
            className={`w-3.5 h-3.5 shrink-0 ${
              dspProcessingActive ? 'text-amber-400' : 'text-slate-500'
            }`}
          />
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[8.5px] font-mono-console text-slate-400 uppercase leading-tight">
              {r.stageDsp}
            </span>
            <span
              className={`text-[9.5px] font-mono-console font-bold truncate leading-tight ${
                dspProcessingActive ? 'text-amber-200' : 'text-slate-500 line-through'
              }`}
            >
              {r.dspChainSummary}
            </span>
          </div>
        </div>

        {/* Stage 3: Output + Live Dual L/R 25-80Hz SUB VU Meter */}
        <div className="lg:col-span-4 rounded border border-[#232D3F] bg-[#0B0E14] px-2 py-1.5 flex items-center gap-2 min-w-0">
          <ArrowRight
            className={`w-3.5 h-3.5 shrink-0 hidden lg:block ${
              isSourceLive ? 'text-cyan-400' : 'text-slate-600'
            }`}
          />
          <Speaker className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <div className="flex flex-col flex-1 min-w-0 gap-0.5">
            <div className="flex items-center justify-between gap-1 text-[8.5px] font-mono-console">
              <span className="text-slate-400 uppercase truncate flex items-center gap-1">
                <MonitorSpeaker className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
                {outputDeviceLabel || r.stageOutput}
              </span>
              <span className="text-cyan-300 font-bold whitespace-nowrap">{r.subVuTitle}</span>
            </div>

            {/* Dual L/R 25Hz-80Hz SUB VU Bars */}
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[8px] font-mono-console font-bold text-emerald-400 w-3">L</span>
                <div className="flex-1 h-1.5 bg-[#151A24] rounded-full overflow-hidden border border-[#202838]">
                  <div
                    className="h-full transition-all duration-75 rounded-full"
                    style={{
                      width: `${subNeedleL}%`,
                      background:
                        subNeedleL > 82
                          ? 'linear-gradient(90deg, #00E676, #FF9800, #EF4444)'
                          : 'linear-gradient(90deg, #059669, #38BDF8)'
                    }}
                  />
                </div>
                <span className="text-[8px] font-mono-console text-slate-400 tabular-nums w-9 text-right">
                  {subRmsL <= -58 ? '-∞' : `${subRmsL.toFixed(0)}dB`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[8px] font-mono-console font-bold text-amber-400 w-3">R</span>
                <div className="flex-1 h-1.5 bg-[#151A24] rounded-full overflow-hidden border border-[#202838]">
                  <div
                    className="h-full transition-all duration-75 rounded-full"
                    style={{
                      width: `${subNeedleR}%`,
                      background:
                        subNeedleR > 82
                          ? 'linear-gradient(90deg, #00E676, #FF9800, #EF4444)'
                          : 'linear-gradient(90deg, #059669, #38BDF8)'
                    }}
                  />
                </div>
                <span className="text-[8px] font-mono-console text-slate-400 tabular-nums w-9 text-right">
                  {subRmsR <= -58 ? '-∞' : `${subRmsR.toFixed(0)}dB`}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
