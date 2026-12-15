import React, { useState } from 'react';
import { RotaryKnob } from '../common/RotaryKnob';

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
  const [roomSize, setRoomSize] = useState(65);
  const [stageDepth, setStageDepth] = useState(70);
  const [headphoneSurround, setHeadphoneSurround] = useState(true);

  return (
    <div className="flex flex-col h-full w-full bg-[#0D0F14] overflow-hidden p-2 gap-2">
      {/* Top Header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#141720] border border-[#232938] rounded-md shrink-0">
        <span className="text-[11px] font-mono-console font-bold text-slate-200">
          SPATIAL AUDIO & 3D ACOUSTIC EXPANDER
        </span>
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

      {/* Main Grid: Spatial Controls */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
        {/* Panel 1: Stereo Width Expander */}
        <div className="flex flex-col justify-between p-3.5 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-cyan-400 mb-3 shadow-inner">
              STEREO WIDTH EXPANDER
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-4">
              Expand soundstage from True Mono (0%) to Normal Stereo (100%) and Ultra-Wide Holographic (200%).
            </p>
          </div>

          <div className="flex flex-col items-center my-auto">
            <RotaryKnob
              label="STEREO WIDTH"
              value={stereoWidth}
              min={0}
              max={200}
              step={5}
              unit="%"
              size="lg"
              accentColor="#06B6D4"
              onChange={onUpdateWidth}
            />
          </div>

          <div className="flex justify-between text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E]">
            <span>0% MONO</span>
            <span>100% STEREO</span>
            <span>200% WIDE</span>
          </div>
        </div>

        {/* Panel 2: Acoustic Room & Stage */}
        <div className="flex flex-col justify-between p-3.5 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-amber-400 mb-3 shadow-inner">
              VIRTUAL CONCERT STAGE
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-4">
              Simulates concert hall acoustic reflections and depth immersion on Android speakers and headphones.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="ROOM SIZE"
                value={roomSize}
                min={0}
                max={100}
                step={1}
                unit="%"
                size="md"
                accentColor="#FF9800"
                onChange={setRoomSize}
              />
            </div>
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="STAGE DEPTH"
                value={stageDepth}
                min={0}
                max={100}
                step={1}
                unit="%"
                size="md"
                accentColor="#EAB308"
                onChange={setStageDepth}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#1C222E]">
            <button
              type="button"
              onClick={() => setHeadphoneSurround(!headphoneSurround)}
              className={`w-full py-1 text-[9px] font-mono-console font-bold rounded flex items-center justify-center gap-1 border ${
                headphoneSurround
                  ? 'bg-[#15231D] text-emerald-300 border-emerald-700'
                  : 'bg-[#181C26] text-slate-400 border-[#283142]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  headphoneSurround ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
                }`}
              />
              BINAURAL HEADPHONE ALGORITHM
            </button>
          </div>
        </div>

        {/* Panel 3: Low-End Harmonic Sub Exciter */}
        <div className="flex flex-col justify-between p-3.5 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-emerald-400 mb-3 shadow-inner">
              SUB HARMONIC EXCITER
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-4">
              Generates sub-bass punch and analog warmth without clipping output converters.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="BASS FREQ"
                value={bassBoostFreq}
                min={30}
                max={120}
                step={2}
                unit="Hz"
                size="md"
                accentColor="#10B981"
                onChange={(f) => onUpdateBassBoost(f, bassBoostGain)}
              />
            </div>
            <div className="flex flex-col items-center">
              <RotaryKnob
                label="BOOST GAIN"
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
            <span>ANALOG SATURATION</span>
            <span className="text-emerald-400 font-bold">OPTIMIZED</span>
          </div>
        </div>
      </div>
    </div>
  );
};
