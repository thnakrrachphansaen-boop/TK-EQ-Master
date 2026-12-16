import React, { useState } from 'react';
import { RotaryKnob } from '../common/RotaryKnob';

interface CrossoverViewProps {
  crossoverFreq: number;
  subsonicFreq: number;
  crossoverActive: boolean;
  onToggleCrossover: () => void;
  onUpdateCrossover: (freq: number) => void;
  onUpdateSubsonic: (freq: number) => void;
}

export const CrossoverView: React.FC<CrossoverViewProps> = ({
  crossoverFreq,
  subsonicFreq,
  crossoverActive,
  onToggleCrossover,
  onUpdateCrossover,
  onUpdateSubsonic
}) => {
  const [slope, setSlope] = useState<'12dB' | '24dB'>('24dB');
  const [phaseInvert, setPhaseInvert] = useState<boolean>(false);
  const [subGain, setSubGain] = useState<number>(3.5);

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0D0F14] p-2 gap-1.5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1.5 bg-[#141720] border border-[#232938] rounded-md gap-1.5 shrink-0">
        <span className="text-[11px] font-mono-console font-bold text-slate-200">
          ACTIVE DIGITAL CROSSOVER & SUBSONIC FILTER
        </span>
        <button
          type="button"
          onClick={onToggleCrossover}
          className={`px-3 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all shrink-0 ${
            crossoverActive
              ? 'bg-[#15231D] text-emerald-400 border-emerald-700 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
              : 'bg-[#181C26] text-slate-400 border-[#283142]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              crossoverActive ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
            }`}
          />
          XOVER {crossoverActive ? 'ACTIVE' : 'BYPASS'}
        </button>
      </div>

      {/* Main Rack: Controls & Response Curve Diagram */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
        {/* Panel 1: Subsonic Filter */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-cyan-400 mb-1.5 shadow-inner">
              SUBSONIC HIGH-PASS
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-2">
              Cuts inaudible ultra-low frequencies (15-50 Hz) to eliminate cone over-excursion and amplifier thermal stress.
            </p>
          </div>

          <div className="flex flex-col items-center my-auto">
            <RotaryKnob
              label="SUBSONIC CUTOFF"
              value={subsonicFreq}
              min={0}
              max={50}
              step={1}
              unit="Hz"
              size="md"
              showSteppers={true}
              accentColor="#06B6D4"
              onChange={onUpdateSubsonic}
            />
          </div>

          <div className="flex justify-between text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E]">
            <span>PORTED ENCLOSURE SAFETY</span>
            <span className="text-cyan-400 font-bold">24 dB/OCT BUTTERWORTH</span>
          </div>
        </div>

        {/* Panel 2: Low-Pass Subwoofer Crossover */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-amber-400 mb-1.5 shadow-inner">
              LOW-PASS CROSSOVER
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-2">
              Precision frequency crossover dividing sub-bass from mid-high speakers (40-250 Hz).
            </p>
          </div>

          <div className="flex flex-col items-center my-auto">
            <RotaryKnob
              label="CROSSOVER FREQUENCY"
              value={crossoverFreq}
              min={40}
              max={250}
              step={5}
              unit="Hz"
              size="md"
              showSteppers={true}
              accentColor="#FF9800"
              onChange={onUpdateCrossover}
            />
          </div>

          {/* Slope & Phase Switches */}
          <div className="flex items-center gap-2 pt-2 border-t border-[#1C222E]">
            <div className="flex items-center gap-1 bg-[#0A0C0F] p-0.5 rounded border border-[#1E2432]">
              <button
                type="button"
                onClick={() => setSlope('12dB')}
                className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded ${
                  slope === '12dB' ? 'bg-amber-500 text-black' : 'text-slate-400'
                }`}
              >
                12 dB/oct
              </button>
              <button
                type="button"
                onClick={() => setSlope('24dB')}
                className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded ${
                  slope === '24dB' ? 'bg-amber-500 text-black' : 'text-slate-400'
                }`}
              >
                24 dB/oct
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPhaseInvert(!phaseInvert)}
              className={`flex-1 py-1 text-[9px] font-mono-console font-bold rounded border ${
                phaseInvert
                  ? 'bg-[#291818] text-red-300 border-red-700'
                  : 'bg-[#181C26] text-slate-400 border-[#283142]'
              }`}
            >
              PHASE: {phaseInvert ? '180° INVERT' : '0° NORMAL'}
            </button>
          </div>
        </div>

        {/* Panel 3: Sub Channel Output Trim & Alignment */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-emerald-400 mb-1.5 shadow-inner">
              SUBWOOFER GAIN TRIM
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-2">
              Dedicated volume gain for subwoofer channel level matching with cabin / room acoustic curve.
            </p>
          </div>

          <div className="flex flex-col items-center my-auto">
            <RotaryKnob
              label="SUB GAIN TRIM"
              value={subGain}
              min={-12}
              max={12}
              step={0.5}
              unit="dB"
              size="md"
              showSteppers={true}
              accentColor="#10B981"
              onChange={setSubGain}
            />
          </div>

          <div className="text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E] flex justify-between">
            <span>ALIGNMENT DELAY</span>
            <span className="text-emerald-400 font-bold">0.0 ms (ALIGNED)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
