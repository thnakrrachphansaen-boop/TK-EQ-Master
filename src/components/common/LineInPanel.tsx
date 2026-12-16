import React, { useState, useEffect } from 'react';
import { TranslationDictionary } from '../../i18n/translations';
import { Radio, Mic, Volume2, ShieldAlert, AlertTriangle, Check, Sliders, Disc3 } from 'lucide-react';
import { AudioDspEngine } from '../../services/audioDspEngine';

interface LineInPanelProps {
  t: TranslationDictionary;
  engine: AudioDspEngine;
  isLineInActive: boolean;
  isAudioPlaying: boolean;
  onTogglePlayDemo: () => void;
  onUploadAudioFile: (file: File) => void;
  onShowToast: (msg: string) => void;
  onStopSystemAudio?: () => Promise<void> | void;
}

export const LineInPanel: React.FC<LineInPanelProps> = ({
  t,
  engine,
  isLineInActive,
  isAudioPlaying,
  onTogglePlayDemo,
  onUploadAudioFile,
  onShowToast,
  onStopSystemAudio
}) => {
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('default');
  const [trimDb, setTrimDb] = useState<number>(0);
  const [monoSum, setMonoSum] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  useEffect(() => {
    void engine.getAudioInputDevices().then((devices) => {
      setInputDevices(devices);
    });
  }, [engine]);

  const handleStartLineIn = async (deviceId: string) => {
    await onStopSystemAudio?.();
    setSelectedDeviceId(deviceId);
    const success = await engine.startLineIn(deviceId === 'default' ? undefined : deviceId, monoSum, trimDb);
    if (success) {
      onShowToast(t.lineIn.liveBadge);
    } else {
      onShowToast('Microphone / Line-In permission denied or device busy');
    }
  };

  const handleStopLineIn = () => {
    void onStopSystemAudio?.();
    engine.stopLineIn();
    onShowToast('Live Line-In stopped');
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

  return (
    <div className="bg-[#12151C] border border-[#2A303E] rounded-md p-2.5 sm:p-3 flex flex-col gap-2.5 shadow-lg">
      {/* Header & Source Mode Switcher (1-Tap Workflow) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#202532]">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${isLineInActive && !isMuted ? 'bg-emerald-400 led-glow-green animate-pulse' : 'bg-slate-600'}`} />
          <span className="text-[11px] sm:text-[12px] font-display-console font-bold text-slate-100 tracking-wider">
            {t.lineIn.title}
          </span>
          {isLineInActive && (
            <span className="px-2 py-0.5 text-[9px] font-mono-console font-bold bg-[#15231D] text-emerald-400 border border-emerald-800 rounded led-glow-green">
              {t.lineIn.liveBadge}
            </span>
          )}
        </div>

        {/* 2-Mode Source Switcher Pills */}
        <div className="flex items-center gap-1 bg-[#090C10] p-0.5 rounded border border-[#1E232E]">
          <button
            type="button"
            onClick={handleStopLineIn}
            className={`px-3 py-1 text-[10px] font-ui-i18n font-bold rounded flex items-center gap-1.5 transition-all ${
              !isLineInActive
                ? 'bg-[#FF5722] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A1F2B]'
            }`}
          >
            <Disc3 className="w-3 h-3" />
            <span>{t.lineIn.internalMode}</span>
          </button>

          <button
            type="button"
            onClick={() => handleStartLineIn(selectedDeviceId)}
            className={`px-3 py-1 text-[10px] font-ui-i18n font-bold rounded flex items-center gap-1.5 transition-all ${
              isLineInActive
                ? 'bg-[#00E676] text-black shadow-[0_0_10px_rgba(0,230,118,0.4)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A1F2B]'
            }`}
          >
            <Mic className="w-3 h-3" />
            <span>{t.lineIn.lineInMode}</span>
          </button>
        </div>
      </div>

      {/* Feedback Safety Guard Warning Banner (When Line-In is Active) */}
      {isLineInActive && (
        <div className="bg-amber-950/80 border border-amber-500/70 text-amber-200 text-[10px] sm:text-[10.5px] font-ui-i18n px-3 py-2 rounded flex items-center justify-between gap-2 shadow">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{t.lineIn.warningBanner}</span>
          </div>
          <button
            type="button"
            onClick={handleToggleMute}
            className={`px-2.5 py-1 text-[9.5px] font-mono-console font-bold rounded border whitespace-nowrap shrink-0 transition-all ${
              isMuted
                ? 'bg-red-600 text-white border-red-400 animate-pulse'
                : 'bg-[#291711] text-amber-300 border-amber-600 hover:bg-[#3D2216]'
            }`}
          >
            {isMuted ? 'UNMUTE INPUT' : t.lineIn.muteInput}
          </button>
        </div>
      )}

      {/* External Input Controls & Device Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {/* 1. Input Device Selector */}
        <div className="flex flex-col bg-[#0A0D12] border border-[#1E2533] p-2 rounded">
          <label className="text-[9.5px] font-mono-console font-bold text-slate-300 mb-1">
            {t.lineIn.deviceSelect}
          </label>
          <select
            aria-label={t.lineIn.deviceSelect}
            value={selectedDeviceId}
            onChange={(e) => handleStartLineIn(e.target.value)}
            className="bg-[#141822] text-slate-100 text-[10.5px] font-ui-i18n rounded px-2 py-1 border border-[#2A3447] focus:outline-none cursor-pointer"
          >
            <option value="default">{t.lineIn.defaultDevice}</option>
            {inputDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `USB / Line-In Device (${d.deviceId.slice(0, 6)}...)`}
              </option>
            ))}
          </select>
          <span className="text-[8.5px] text-slate-500 mt-1">
            Supports USB Audio Interfaces, OTG sound cards, & analog line-in cables.
          </span>
        </div>

        {/* 2. Input Trim / Gain Slider (-12dB to +12dB) */}
        <div className="flex flex-col bg-[#0A0D12] border border-[#1E2533] p-2 rounded">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9.5px] font-mono-console font-bold text-slate-300">
              {t.lineIn.trimGain}
            </span>
            <span className="text-[10px] font-mono-console font-bold text-amber-400">
              {trimDb > 0 ? `+${trimDb.toFixed(1)} dB` : `${trimDb.toFixed(1)} dB`}
            </span>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={trimDb}
            onChange={(e) => handleTrimChange(parseFloat(e.target.value))}
            className="w-full accent-[#FF5722] cursor-pointer mt-1"
          />
          <div className="flex justify-between text-[8px] font-mono-console text-slate-500 mt-1">
            <span>-12 dB</span>
            <span>0 dB</span>
            <span>+12 dB</span>
          </div>
        </div>

        {/* 3. Mono / Stereo Sum Toggle */}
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
              className={`py-1 text-[10px] font-mono-console font-bold rounded border transition-all ${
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
              className={`py-1 text-[10px] font-mono-console font-bold rounded border transition-all ${
                monoSum
                  ? 'bg-[#102029] text-cyan-300 border-cyan-500 shadow-sm'
                  : 'bg-[#181C26] text-slate-400 hover:text-slate-200 border-[#283142]'
              }`}
            >
              MONO SUM
            </button>
          </div>
          <span className="text-[8.5px] text-slate-500 mt-1">
            {monoSum ? 'Summing dual/mono input to both L & R DSP.' : 'Processing discrete stereo L/R channels.'}
          </span>
        </div>
      </div>
    </div>
  );
};
