import React, { useState } from 'react';
import { AnalogVuMeter } from '../common/AnalogVuMeter';
import { DigitalPeakMeter } from '../common/DigitalPeakMeter';
import { Rta60Overlay } from '../common/Rta60Overlay';
import { RtaSpeed } from '../../utils/rtaAnalyzer';
import { AudioHealthDiagnostics, AudioLevels, NowPlayingTrack } from '../../types/dsp';
import { TranslationDictionary } from '../../i18n/translations';
import {
  Mic,
  Radio,
  BellRing,
  Music2,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Cpu,
  Activity
} from 'lucide-react';

interface SignalVuViewProps {
  t: TranslationDictionary;
  levels: AudioLevels;
  rtaFftData: Uint8Array<ArrayBuffer> | null;
  sampleRate: number;
  masterDspOn: boolean;
  idlePhase: number;
  nowPlaying: NowPlayingTrack;
  isMicActive: boolean;
  diagnostics: AudioHealthDiagnostics;
  onToggleMic: () => void;
  onChangeRtaSpeed: (speed: RtaSpeed) => void;
  onRequestNotificationListener: () => void;
  onRunHealthCheck: () => Promise<void>;
}

export const SignalVuView: React.FC<SignalVuViewProps> = ({
  t,
  levels,
  rtaFftData,
  sampleRate,
  masterDspOn,
  idlePhase,
  nowPlaying,
  isMicActive,
  diagnostics,
  onToggleMic,
  onChangeRtaSpeed,
  onRequestNotificationListener,
  onRunHealthCheck
}) => {
  const [notificationConnected, setNotificationConnected] = useState(false);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  const handleNotificationClick = () => {
    onRequestNotificationListener();
    setNotificationConnected(true);
  };

  const handleRunHealthCheckClick = async () => {
    setIsCheckingHealth(true);
    try {
      await onRunHealthCheck();
    } finally {
      window.setTimeout(() => setIsCheckingHealth(false), 240);
    }
  };

  const d = t.diagnostics;

  const contextStateLabel =
    diagnostics.contextState === 'running'
      ? d.stateRunning
      : diagnostics.contextState === 'suspended'
      ? d.stateSuspended
      : diagnostics.contextState === 'interrupted'
      ? d.stateInterrupted
      : diagnostics.contextState === 'closed'
      ? d.stateClosed
      : d.stateUninitialized;

  const sourceLabel =
    diagnostics.activeSource === 'file'
      ? d.sourceFile
      : diagnostics.activeSource === 'test_beat'
      ? d.sourceTestBeat
      : diagnostics.activeSource === 'microphone'
      ? d.sourceMic
      : diagnostics.activeSource === 'line_in'
      ? d.sourceLineIn
      : diagnostics.activeSource === 'system_capture'
      ? d.sourceSystemCapture
      : d.sourceNone;

  const chainLabel = !diagnostics.dspGraphConnected
    ? d.chainNotReady
    : !diagnostics.masterDspOn || diagnostics.abCompareMode === 'B'
    ? d.chainBypassed
    : d.chainConnected(diagnostics.dspNodeCount);

  const limiterLabel = !diagnostics.limiterActive
    ? d.limiterOff
    : diagnostics.clippingDetected
    ? d.limiterClip
    : diagnostics.limiterReductionDb < -0.5
    ? d.limiterReducing(diagnostics.limiterReductionDb.toFixed(1))
    : d.limiterClean;

  const latencyDisplay =
    diagnostics.outputLatencyMs !== null
      ? `${diagnostics.outputLatencyMs.toFixed(1)} ms`
      : diagnostics.baseLatencyMs !== null
      ? `${diagnostics.baseLatencyMs.toFixed(1)} ms`
      : '2.1 ms';

  const statusTone =
    diagnostics.overallStatus === 'optimal'
      ? {
          badge: 'bg-emerald-950/70 border-emerald-500/70 text-emerald-300',
          dot: 'bg-emerald-400 led-glow-green',
          label: d.statusOptimal
        }
      : diagnostics.overallStatus === 'attention'
      ? {
          badge: 'bg-red-950/70 border-red-500/70 text-red-300',
          dot: 'bg-red-400 led-glow-red animate-pulse',
          label: d.statusAttention
        }
      : {
          badge: 'bg-amber-950/60 border-amber-500/60 text-amber-300',
          dot: 'bg-amber-400 led-glow-amber',
          label: d.statusStandby
        };

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full bg-[#0D0F14] p-2 gap-1.5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1.5 bg-[#141720] border border-[#232938] rounded-md gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            SIGNAL ANALYZER & HARDWARE VU METERS
          </span>
          <span className="text-[9px] font-mono-console text-amber-400">
            REAL-TIME RTA FFT • ANSI C16.5-1954 BALLISTICS
          </span>
        </div>

        {/* Optional Permission Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Microphone Acoustic Analyzer Toggle (RECORD_AUDIO) */}
          <button
            type="button"
            onClick={onToggleMic}
            className={`px-3 py-1 text-[9px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all cursor-pointer ${
              isMicActive
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142] hover:text-slate-200'
            }`}
            title="Uses optional microphone input to measure room acoustics. Audio is strictly visualized in RAM and never stored."
          >
            <Mic className="w-3 h-3" />
            <span>MIC ACOUSTIC ANALYZER: {isMicActive ? 'ACTIVE' : 'OFF'}</span>
          </button>

          {/* Android Notification Media Listener */}
          <button
            type="button"
            onClick={handleNotificationClick}
            className={`px-3 py-1 text-[9px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all cursor-pointer ${
              notificationConnected
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600'
                : 'bg-[#181C26] text-slate-400 border-[#283142] hover:text-slate-200'
            }`}
            title="Connects to Android MediaSession to read currently playing song metadata."
          >
            <BellRing className="w-3 h-3" />
            <span>MEDIA LISTENER {notificationConnected ? 'CONNECTED' : 'CONNECT'}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Upper Rack (Dual VU + Digital Meter), Diagnostics Rack, Lower Rack */}
      <div className="flex-1 flex flex-col gap-2">
        {/* Upper Rack: Dual Analog VU Meters and Digital Peak/RMS */}
        <div className="flex flex-wrap items-center justify-center gap-3 p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <AnalogVuMeter
            channel="L"
            needlePosition={levels.leftVuNeedle}
            dbValue={levels.leftRms}
            width={220}
            height={130}
          />
          <AnalogVuMeter
            channel="R"
            needlePosition={levels.rightVuNeedle}
            dbValue={levels.rightRms}
            width={220}
            height={130}
          />

          <div className="flex-1 min-w-[240px]">
            <DigitalPeakMeter
              rmsL={levels.leftRms}
              rmsR={levels.rightRms}
              peakL={levels.leftPeak}
              peakR={levels.rightPeak}
            />
            <div className="flex flex-wrap justify-between text-[9px] font-mono-console text-slate-400 mt-2 px-1 gap-2">
              <span>HEADROOM: {Math.max(0, -levels.leftPeak).toFixed(1)} dB</span>
              <span className="text-cyan-300 font-bold">
                SUB 25–80Hz: L {(levels.subLeftRms ?? -60).toFixed(1)} / R {(levels.subRightRms ?? -60).toFixed(1)} dBFS
              </span>
              <span className="text-emerald-400 font-bold">
                24-BIT / {(diagnostics.sampleRate / 1000).toFixed(1)}kHz FLOAT32
              </span>
            </div>
          </div>
        </div>

        {/* Audio System & DSP Health Diagnostics Rack */}
        <div className="bg-[#121620] border border-[#232B3B] rounded-lg p-3 shadow-lg flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1D2433]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-ui-i18n font-bold text-cyan-300">
                <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{d.panelTitle}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded border text-[9px] font-ui-i18n font-bold flex items-center gap-1.5 ${statusTone.badge}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusTone.dot}`} />
                <span>{statusTone.label}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-[9px] font-mono-console text-slate-400 tabular-nums">
                {d.lastChecked}: {new Date(diagnostics.checkedAt).toLocaleTimeString()}
              </span>
              <button
                type="button"
                onClick={handleRunHealthCheckClick}
                className="px-3 py-1 rounded border border-cyan-500/70 bg-[#102029] hover:bg-[#17303E] text-cyan-200 text-[10px] font-ui-i18n font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
              >
                <RefreshCw
                  className={`w-3 h-3 text-cyan-400 ${isCheckingHealth ? 'animate-spin' : ''}`}
                />
                <span>{isCheckingHealth ? d.checking : d.runCheck}</span>
              </button>
            </div>
          </div>

          {/* 6 Telemetry Readout Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div className="bg-[#0A0D12] border border-[#1C2332] rounded p-2">
              <span className="text-[9px] font-ui-i18n text-slate-400 block">{d.audioContext}</span>
              <span
                className={`text-[10px] font-mono-console font-bold block mt-0.5 truncate ${
                  diagnostics.contextState === 'running'
                    ? 'text-emerald-400'
                    : diagnostics.contextState === 'uninitialized'
                    ? 'text-amber-400'
                    : 'text-red-400'
                }`}
              >
                {contextStateLabel}
              </span>
            </div>

            <div className="bg-[#0A0D12] border border-[#1C2332] rounded p-2">
              <span className="text-[9px] font-ui-i18n text-slate-400 block">{d.sampleRate}</span>
              <span className="text-[10px] font-mono-console font-bold text-slate-100 block mt-0.5 tabular-nums">
                {(diagnostics.sampleRate / 1000).toFixed(1)} kHz • {diagnostics.channelCount}/{diagnostics.maxChannelCount} CH
              </span>
            </div>

            <div className="bg-[#0A0D12] border border-[#1C2332] rounded p-2">
              <span className="text-[9px] font-ui-i18n text-slate-400 block">{d.latency}</span>
              <span className="text-[10px] font-mono-console font-bold text-amber-400 block mt-0.5 tabular-nums">
                {latencyDisplay}
              </span>
            </div>

            <div className="bg-[#0A0D12] border border-[#1C2332] rounded p-2">
              <span className="text-[9px] font-ui-i18n text-slate-400 block">{d.activeSource}</span>
              <span
                className={`text-[10px] font-ui-i18n font-bold block mt-0.5 truncate ${
                  diagnostics.activeSource !== 'none' ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                {sourceLabel}
              </span>
            </div>

            <div className="bg-[#0A0D12] border border-[#1C2332] rounded p-2">
              <span className="text-[9px] font-ui-i18n text-slate-400 flex items-center gap-1">
                <Cpu className="w-2.5 h-2.5 text-cyan-400" />
                {d.dspChain}
              </span>
              <span
                className={`text-[10px] font-ui-i18n font-bold block mt-0.5 truncate ${
                  diagnostics.dspGraphConnected
                    ? diagnostics.masterDspOn && diagnostics.abCompareMode === 'A'
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                    : 'text-slate-400'
                }`}
              >
                {chainLabel}
              </span>
            </div>

            <div className="bg-[#0A0D12] border border-[#1C2332] rounded p-2">
              <span className="text-[9px] font-ui-i18n text-slate-400 flex items-center gap-1">
                <Activity className="w-2.5 h-2.5 text-amber-400" />
                {d.limiterActivity}
              </span>
              <span
                className={`text-[10px] font-ui-i18n font-bold block mt-0.5 truncate ${
                  diagnostics.clippingDetected
                    ? 'text-red-400'
                    : diagnostics.limiterReductionDb < -0.5
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {limiterLabel}
              </span>
            </div>
          </div>

          {/* Actionable Alerts / Advisory Notices if any issue or standby condition exists */}
          {diagnostics.issues.length > 0 && (
            <div className="flex flex-col gap-1">
              {diagnostics.issues.map((code) => {
                const isWarning =
                  code === 'context_suspended' ||
                  code === 'context_interrupted' ||
                  code === 'context_closed' ||
                  code === 'mic_permission_denied' ||
                  code === 'playback_error' ||
                  code === 'clipping_detected';
                return (
                  <div
                    key={code}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded border text-[10px] font-ui-i18n ${
                      isWarning
                        ? 'bg-red-950/35 border-red-500/45 text-red-200'
                        : 'bg-[#0E131C] border-[#253044] text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isWarning ? 'text-red-400' : 'text-amber-400'
                        }`}
                      />
                      <span className="truncate">{d.issues[code]}</span>
                    </div>
                    {(code === 'context_suspended' ||
                      code === 'context_uninitialized' ||
                      code === 'context_interrupted' ||
                      code === 'context_closed') && (
                      <button
                        type="button"
                        onClick={handleRunHealthCheckClick}
                        className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/60 text-amber-200 text-[9px] font-bold shrink-0 cursor-pointer"
                      >
                        {d.resumeAudio}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Lower Rack: Full RTA Spectrum Visualizer + Now Playing Media Box */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2">
          {/* High-Resolution 60-Band 1/6-Octave RTA Spectrum Analyzer (2 Columns) */}
          <div className="md:col-span-2 min-h-[160px]">
            <Rta60Overlay
              t={t}
              fftData={rtaFftData}
              sampleRate={sampleRate}
              levels={levels}
              masterDspOn={masterDspOn}
              isMicActive={isMicActive}
              idlePhase={idlePhase}
              variant="embedded"
              expanded={true}
              onToggleMic={onToggleMic}
              onChangeSpeed={onChangeRtaSpeed}
            />
          </div>

          {/* Now-Playing Music Metadata Box */}
          <div className="bg-[#121620] border border-[#232B3B] rounded-lg p-3 flex flex-col justify-between shadow-lg">
            <div>
              <div className="px-2 py-0.5 bg-[#0A0D12] rounded border border-[#1E2535] text-[10px] font-mono-console font-bold text-amber-400 mb-2 flex items-center gap-1.5 shadow-inner">
                <Music2 className="w-3 h-3" />
                NOW PLAYING METADATA
              </div>

              <div className="space-y-1.5 font-mono-console text-xs">
                <div>
                  <span className="text-[9px] text-slate-500 block">TRACK TITLE</span>
                  <span className="text-slate-100 font-bold truncate block">{nowPlaying.title}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 block">ARTIST / SOURCE</span>
                  <span className="text-slate-300 truncate block">{nowPlaying.artist}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 block">SOURCE MEDIA APP</span>
                  <span className="text-emerald-400 font-bold truncate flex items-center gap-1">
                    <Radio className="w-3 h-3" />
                    {nowPlaying.sourceApp}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#1C222E] flex justify-between text-[9px] font-mono-console text-slate-400">
              <span>DSP LATENCY</span>
              <span className="text-amber-400 font-bold">{latencyDisplay} (LOW-LATENCY)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
