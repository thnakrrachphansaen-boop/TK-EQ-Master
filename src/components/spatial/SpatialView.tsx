import React, { useRef } from 'react';
import { RotaryKnob } from '../common/RotaryKnob';
import { Layers, Sparkles, Sliders, Play, Pause, Upload, Power } from 'lucide-react';
import { TranslationDictionary } from '../../i18n/translations';

export type FxPresetId = 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR' | 'CUSTOM';

interface SpatialViewProps {
  t: TranslationDictionary;
  fxEnabled: boolean;
  virtualizerEnabled: boolean;
  fxPreset: FxPresetId;
  reverbTime: number;
  echoDelay: number;
  echoFeedback: number;
  fxMix: number;
  stereoWidth: number;
  bassBoostEnabled: boolean;
  bassBoostGain: number;
  bassBoostFreq: number;
  isAudioPlaying: boolean;
  onToggleFx: () => void;
  onToggleVirtualizer: () => void;
  onToggleBassBoost: () => void;
  onSelectFxPreset: (preset: 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR') => void;
  onUpdateFxParams: (patch: {
    reverbTime?: number;
    echoDelay?: number;
    echoFeedback?: number;
    fxMix?: number;
  }) => void;
  onUpdateWidth: (width: number) => void;
  onUpdateBassBoost: (freq: number, gain: number, enabled?: boolean) => void;
  onTogglePlayDemo: () => void;
  onUploadAudioFile: (file: File) => void;
}

export const SpatialView: React.FC<SpatialViewProps> = ({
  t,
  fxEnabled,
  virtualizerEnabled,
  fxPreset,
  reverbTime,
  echoDelay,
  echoFeedback,
  fxMix,
  stereoWidth,
  bassBoostEnabled,
  bassBoostGain,
  bassBoostFreq,
  isAudioPlaying,
  onToggleFx,
  onToggleVirtualizer,
  onToggleBassBoost,
  onSelectFxPreset,
  onUpdateFxParams,
  onUpdateWidth,
  onUpdateBassBoost,
  onTogglePlayDemo,
  onUploadAudioFile
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#090b0f] p-2 gap-1.5">
      {/* Top Header with Live Playback Transport, FX Bypass & 3D Virtualizer */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[#141720] border border-[#232938] rounded-md shrink-0 w-full">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-orange-400 shrink-0" />
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            STUDIO FX PROCESSOR (REVERB, ECHO & SPATIAL)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Quick Play Demo / Load Audio File for Instant FX Auditioning */}
          <button
            type="button"
            onClick={onTogglePlayDemo}
            className={`px-2 py-0.5 text-[9px] font-ui-i18n font-bold rounded flex items-center gap-1 border transition-all cursor-pointer ${
              isAudioPlaying
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-600/80 shadow-[0_0_8px_rgba(16,185,129,0.25)]'
                : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
            }`}
          >
            {isAudioPlaying ? (
              <Pause className="w-3 h-3 text-emerald-400" />
            ) : (
              <Play className="w-3 h-3 text-amber-400" />
            )}
            <span>{isAudioPlaying ? t.audioQuick.pauseAudio : t.audioQuick.playDemo}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-0.5 text-[9px] font-ui-i18n font-bold rounded flex items-center gap-1 border bg-[#181C26] text-cyan-300 border-[#283142] hover:bg-[#202736] transition-all cursor-pointer"
          >
            <Upload className="w-3 h-3 text-cyan-400" />
            <span>{t.audioQuick.loadMp3}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onUploadAudioFile(file);
                e.target.value = '';
              }
            }}
          />

          {/* Live FX Processor Enable / Bypass Toggle */}
          <button
            type="button"
            onClick={onToggleFx}
            className={`px-2.5 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all cursor-pointer ${
              fxEnabled
                ? 'bg-[#291711] text-amber-300 border-orange-500 shadow-[0_0_10px_rgba(255,107,0,0.4)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142] hover:bg-[#202736]'
            }`}
          >
            <Power className={`w-3 h-3 ${fxEnabled ? 'text-orange-400' : 'text-slate-500'}`} />
            <span>{fxEnabled ? 'FX ON' : 'FX BYPASS'}</span>
          </button>

          {/* 3D Virtualizer Toggle */}
          <button
            type="button"
            onClick={onToggleVirtualizer}
            className={`px-2.5 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-all cursor-pointer ${
              virtualizerEnabled
                ? 'bg-[#15231D] text-emerald-400 border-emerald-700 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                virtualizerEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            3D VIRTUALIZER
          </button>
        </div>
      </div>

      {/* Main Grid: FX & Spatial Controls */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
        {/* Panel 1: Master FX Presets (Live Hardware Style) */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-orange-400 mb-2 shadow-inner flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                <span>FX PRESET RACK</span>
              </div>
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded border ${
                  fxEnabled
                    ? 'bg-orange-950/60 text-amber-300 border-orange-500/60'
                    : 'bg-slate-900 text-slate-500 border-slate-700'
                }`}
              >
                {fxEnabled ? 'LIVE' : 'BYPASS'}
              </span>
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-3">
              Instant studio-grade acoustic presets for live vocals, instruments, and high-energy music tracks.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            <button
              type="button"
              onClick={() => onSelectFxPreset('STUDIO')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all cursor-pointer ${
                fxEnabled && fxPreset === 'STUDIO'
                  ? 'bg-[#291711] text-amber-300 border-orange-500 shadow-[0_0_8px_rgba(255,87,34,0.35)]'
                  : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
              }`}
            >
              STUDIO VOCAL
            </button>
            <button
              type="button"
              onClick={() => onSelectFxPreset('CLUB_DELAY')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all cursor-pointer ${
                fxEnabled && fxPreset === 'CLUB_DELAY'
                  ? 'bg-[#102029] text-cyan-300 border-cyan-500 shadow-[0_0_8px_rgba(56,189,248,0.35)]'
                  : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
              }`}
            >
              CLUB ECHO & SLAP
            </button>
            <button
              type="button"
              onClick={() => onSelectFxPreset('STADIUM_REVERB')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all cursor-pointer ${
                fxEnabled && fxPreset === 'STADIUM_REVERB'
                  ? 'bg-[#15231D] text-emerald-300 border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.35)]'
                  : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
              }`}
            >
              STADIUM HALL
            </button>
            <button
              type="button"
              onClick={() => onSelectFxPreset('VOCAL_AIR')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all cursor-pointer ${
                fxEnabled && fxPreset === 'VOCAL_AIR'
                  ? 'bg-[#21182B] text-purple-300 border-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.35)]'
                  : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
              }`}
            >
              ETHEREAL AIR
            </button>
          </div>

          <div className="flex flex-col gap-1 pt-2 border-t border-[#1C222E]">
            <div className="flex justify-between text-[9px] font-mono-console text-slate-400">
              <span>EFFECT MIX (WET/DRY)</span>
              <span className="text-amber-400 font-bold">{fxMix}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={fxMix}
              onChange={(e) => onUpdateFxParams({ fxMix: Number(e.target.value) })}
              className="w-full h-1.5 accent-amber-500 cursor-pointer touch-none"
            />
          </div>
        </div>

        {/* Panel 2: Reverb & Echo Controls */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-amber-400 mb-2 shadow-inner flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-amber-400" />
              <span>REVERB & ECHO PARAMS</span>
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-3">
              Fine-tune acoustic decay tail (Reverb) and rhythmic repetition delay (Echo).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="REVERB TAIL"
                value={reverbTime}
                min={0.2}
                max={8.0}
                step={0.1}
                unit="s"
                size="md"
                accentColor="#FF9800"
                onChange={(v) => onUpdateFxParams({ reverbTime: v })}
              />
            </div>
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="ECHO DELAY"
                value={echoDelay}
                min={50}
                max={800}
                step={10}
                unit="ms"
                size="md"
                accentColor="#EAB308"
                onChange={(v) => onUpdateFxParams({ echoDelay: v })}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#1C222E] flex items-center justify-between">
            <span className="text-[9px] font-mono-console text-slate-400">ECHO FEEDBACK</span>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={80}
                step={1}
                value={echoFeedback}
                onChange={(e) => onUpdateFxParams({ echoFeedback: Number(e.target.value) })}
                className="w-24 h-1.5 accent-amber-400 cursor-pointer touch-none"
              />
              <span className="text-[9px] font-mono-console text-amber-400 font-bold w-7 text-right">{echoFeedback}%</span>
            </div>
          </div>
        </div>

        {/* Panel 3: Stereo Width & Sub Harmonic Exciter */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-cyan-400 mb-2 shadow-inner flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>SPATIAL & SUB-BASS</span>
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-3">
              Expand soundstage width and punch up low-end warmth.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="WIDTH"
                value={stereoWidth}
                min={0}
                max={200}
                step={5}
                unit="%"
                size="md"
                accentColor="#06B6D4"
                onChange={onUpdateWidth}
              />
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <RotaryKnob
                label="BASS GAIN"
                value={bassBoostGain}
                min={0}
                max={12}
                step={0.5}
                unit="dB"
                size="md"
                accentColor="#10B981"
                onChange={(g) => onUpdateBassBoost(bassBoostFreq, g, g > 0 ? true : bassBoostEnabled)}
              />
              <button
                type="button"
                onClick={onToggleBassBoost}
                className={`px-2 py-0.5 text-[8.5px] font-ui-i18n font-bold rounded border transition-colors cursor-pointer ${
                  bassBoostEnabled
                    ? 'bg-[#291711] border-[#FF5722] text-amber-300'
                    : 'bg-[#181C26] border-[#283142] text-slate-400'
                }`}
              >
                {t.bassBoost.title}: {bassBoostEnabled ? t.bassBoost.on : t.bassBoost.off}
              </button>
            </div>
          </div>

          <div className="text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E] flex justify-between">
            <span>DSP FX BUS</span>
            <span className={`font-bold ${fxEnabled ? 'text-emerald-400' : 'text-slate-400'}`}>
              {fxEnabled ? `ACTIVE (${fxPreset}) • 48 KHZ` : 'BYPASSED • 48 KHZ'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
