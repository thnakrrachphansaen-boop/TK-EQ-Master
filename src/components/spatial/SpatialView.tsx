import React, { useState } from 'react';
import { RotaryKnob } from '../common/RotaryKnob';
import { Layers, Sparkles, Sliders } from 'lucide-react';

interface SpatialViewProps {
  stereoWidth: number;
  bassBoostGain: number;
  bassBoostFreq: number;
  onUpdateWidth: (width: number) => void;
  onUpdateBassBoost: (freq: number, gain: number) => void;
}

export const SpatialView: React.FC<SpatialViewProps> = ({
  stereoWidth,
  bassBoostGain,
  bassBoostFreq,
  onUpdateWidth,
  onUpdateBassBoost
}) => {
  const [virtualizerEnabled, setVirtualizerEnabled] = useState(true);
  const [presetFx, setPresetFx] = useState<'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR' | 'CUSTOM'>('STUDIO');
  const [reverbTime, setReverbTime] = useState<number>(2.4); // seconds
  const [echoDelay, setEchoDelay] = useState<number>(250); // ms
  const [echoFeedback, setEchoFeedback] = useState<number>(35); // %
  const [fxMix, setFxMix] = useState<number>(30); // % wet

  const handleApplyPresetFx = (type: 'STUDIO' | 'CLUB_DELAY' | 'STADIUM_REVERB' | 'VOCAL_AIR') => {
    setPresetFx(type);
    if (type === 'STUDIO') {
      setReverbTime(1.2);
      setEchoDelay(120);
      setEchoFeedback(20);
      setFxMix(20);
    } else if (type === 'CLUB_DELAY') {
      setReverbTime(2.0);
      setEchoDelay(320);
      setEchoFeedback(45);
      setFxMix(38);
    } else if (type === 'STADIUM_REVERB') {
      setReverbTime(4.5);
      setEchoDelay(450);
      setEchoFeedback(30);
      setFxMix(45);
    } else if (type === 'VOCAL_AIR') {
      setReverbTime(1.8);
      setEchoDelay(180);
      setEchoFeedback(15);
      setFxMix(25);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#090b0f] overflow-hidden p-1.5 sm:p-2 gap-1.5 sm:gap-2">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between px-3 py-1.5 bg-[#141720] border border-[#232938] rounded-md shrink-0 w-full">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-orange-400 shrink-0" />
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            STUDIO FX PROCESSOR (REVERB, ECHO & SPATIAL)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVirtualizerEnabled(!virtualizerEnabled)}
            className={`px-2.5 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-all ${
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
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch overflow-y-auto">
        {/* Panel 1: Master FX Presets (Live Hardware Style) */}
        <div className="flex flex-col justify-between p-3.5 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-orange-400 mb-2 shadow-inner flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span>FX PRESET RACK</span>
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-3">
              Instant studio-grade acoustic presets for live vocals, instruments, and high-energy music tracks.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            <button
              type="button"
              onClick={() => handleApplyPresetFx('STUDIO')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all ${
                presetFx === 'STUDIO'
                  ? 'bg-[#291711] text-amber-300 border-orange-500 shadow-[0_0_8px_rgba(255,87,34,0.35)]'
                  : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
              }`}
            >
              STUDIO VOCAL
            </button>
            <button
              type="button"
              onClick={() => handleApplyPresetFx('CLUB_DELAY')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all ${
                presetFx === 'CLUB_DELAY'
                  ? 'bg-[#102029] text-cyan-300 border-cyan-500 shadow-[0_0_8px_rgba(56,189,248,0.35)]'
                  : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
              }`}
            >
              CLUB ECHO & SLAP
            </button>
            <button
              type="button"
              onClick={() => handleApplyPresetFx('STADIUM_REVERB')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all ${
                presetFx === 'STADIUM_REVERB'
                  ? 'bg-[#15231D] text-emerald-300 border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.35)]'
                  : 'bg-[#181C26] text-slate-300 border-[#283142] hover:bg-[#202736]'
              }`}
            >
              STADIUM HALL
            </button>
            <button
              type="button"
              onClick={() => handleApplyPresetFx('VOCAL_AIR')}
              className={`py-2 px-3 rounded text-[10px] font-mono-console font-bold border transition-all ${
                presetFx === 'VOCAL_AIR'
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
              onChange={(e) => {
                setFxMix(Number(e.target.value));
                setPresetFx('CUSTOM');
              }}
              className="w-full h-1.5 accent-amber-500 cursor-pointer"
            />
          </div>
        </div>

        {/* Panel 2: Reverb & Echo Controls */}
        <div className="flex flex-col justify-between p-3.5 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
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
                onChange={(v) => {
                  setReverbTime(v);
                  setPresetFx('CUSTOM');
                }}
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
                onChange={(v) => {
                  setEchoDelay(v);
                  setPresetFx('CUSTOM');
                }}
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
                onChange={(e) => {
                  setEchoFeedback(Number(e.target.value));
                  setPresetFx('CUSTOM');
                }}
                className="w-24 h-1.5 accent-amber-400 cursor-pointer"
              />
              <span className="text-[9px] font-mono-console text-amber-400 font-bold w-7 text-right">{echoFeedback}%</span>
            </div>
          </div>
        </div>

        {/* Panel 3: Stereo Width & Sub Harmonic Exciter */}
        <div className="flex flex-col justify-between p-3.5 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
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
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="BASS GAIN"
                value={bassBoostGain}
                min={0}
                max={12}
                step={0.5}
                unit="dB"
                size="md"
                accentColor="#10B981"
                onChange={(g) => onUpdateBassBoost(bassBoostFreq, g)}
              />
            </div>
          </div>

          <div className="text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E] flex justify-between">
            <span>DSP ENGINE STATUS</span>
            <span className="text-emerald-400 font-bold">READY (48 KHZ)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
