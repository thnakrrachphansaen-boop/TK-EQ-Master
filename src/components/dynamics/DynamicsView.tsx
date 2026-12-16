import React, { useState } from 'react';
import { RotaryKnob } from '../common/RotaryKnob';
import { DynamicsBand } from '../../types/dsp';

interface DynamicsViewProps {
  mbcEnabled: boolean;
  limiterEnabled: boolean;
  autoMakeupEnabled: boolean;
  headroomMode: boolean;
  onToggleMbc: () => void;
  onToggleLimiter: () => void;
  onToggleAutoMakeup: () => void;
  onUpdateCompressor: (threshold: number, ratio: number, knee: number, attack: number) => void;
}

export const DynamicsView: React.FC<DynamicsViewProps> = ({
  mbcEnabled,
  limiterEnabled,
  autoMakeupEnabled,
  headroomMode,
  onToggleMbc,
  onToggleLimiter,
  onToggleAutoMakeup,
  onUpdateCompressor
}) => {
  // 10-band multi-band compressor bands
  const [bands, setBands] = useState<DynamicsBand[]>([
    { id: 'sub', name: 'SUB', freqRange: '10-50 Hz', threshold: -18, ratio: 3.0, knee: 6.0, attack: 30, release: 200, gain: 0, enabled: true },
    { id: 'bass', name: 'BASS', freqRange: '50-120 Hz', threshold: -16, ratio: 2.8, knee: 5.0, attack: 25, release: 180, gain: 0, enabled: true },
    { id: 'lob', name: 'LO B', freqRange: '120-250 Hz', threshold: -15, ratio: 2.5, knee: 4.0, attack: 20, release: 150, gain: 0, enabled: true },
    { id: 'lom', name: 'LO M', freqRange: '250-600 Hz', threshold: -14, ratio: 2.2, knee: 4.0, attack: 18, release: 140, gain: 0, enabled: true },
    { id: 'mid', name: 'MID', freqRange: '600-1.5k Hz', threshold: -14, ratio: 2.0, knee: 3.0, attack: 15, release: 120, gain: 0, enabled: true },
    { id: 'upm', name: 'UP M', freqRange: '1.5k-3k Hz', threshold: -15, ratio: 2.2, knee: 4.0, attack: 12, release: 100, gain: 0, enabled: true },
    { id: 'pres', name: 'PRES', freqRange: '3k-6k Hz', threshold: -16, ratio: 2.5, knee: 4.0, attack: 10, release: 90, gain: 0, enabled: true },
    { id: 'midh', name: 'MID H', freqRange: '6k-10k Hz', threshold: -18, ratio: 2.8, knee: 5.0, attack: 8, release: 80, gain: 0, enabled: true },
    { id: 'high', name: 'HIGH', freqRange: '10k-15k Hz', threshold: -20, ratio: 3.0, knee: 6.0, attack: 5, release: 70, gain: 0, enabled: true },
    { id: 'air', name: 'AIR', freqRange: '15k-20k Hz', threshold: -22, ratio: 3.2, knee: 6.0, attack: 4, release: 60, gain: 0, enabled: true }
  ]);

  const [selectedBandId, setSelectedBandId] = useState<string>('sub');
  const [bandMode, setBandMode] = useState<boolean>(true);
  const [trebleSoft, setTrebleSoft] = useState<boolean>(false);

  const selectedBand = bands.find((b) => b.id === selectedBandId) || bands[0];

  const handleUpdateCurrentBand = (field: keyof DynamicsBand, val: number) => {
    setBands((prev) =>
      prev.map((b) => {
        if (b.id === selectedBandId) {
          const updated = { ...b, [field]: val };
          // If updating active band, also update master compressor
          onUpdateCompressor(
            field === 'threshold' ? val : updated.threshold,
            field === 'ratio' ? val : updated.ratio,
            field === 'knee' ? val : updated.knee,
            field === 'attack' ? val : updated.attack
          );
          return updated;
        }
        return b;
      })
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0D0F14] p-2 gap-1.5">
      {/* Top Header Strip */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1 bg-[#141720] border border-[#232938] rounded-md gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            DYNAMICS / audio processing controls
          </span>
          <span className="text-[9px] font-mono-console text-slate-400">
            One 10-band compressor after EQ • Limiter has its own switch
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-2 py-0.5 bg-[#0A0C0F] rounded border border-[#202838] text-[9px] font-mono-console text-red-400 font-bold">
            P 1/2
          </div>
          <div className="px-2 py-0.5 bg-[#0A0C0F] rounded border border-[#202838] text-[9px] font-mono-console text-slate-400 font-bold">
            GAIN 2/2
          </div>
        </div>
      </div>

      {/* 10-Band MBC Selector Strip */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1.5 bg-[#10141C] border border-[#202737] rounded-md gap-1.5 shrink-0 shadow-sm">
        <div className="flex items-center gap-1.5 min-w-0 max-w-full">
          {/* MBC Master Button */}
          <button
            type="button"
            onClick={onToggleMbc}
            className={`px-2.5 py-1 text-[10px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all shrink-0 ${
              mbcEnabled
                ? 'bg-[#15231D] text-emerald-400 border-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                mbcEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            MBC
          </button>

          {/* 10 Bands Selector */}
          <div className="flex items-center gap-1 bg-[#090C10] p-0.5 rounded border border-[#1E232E] overflow-x-auto scrollbar-none min-w-0">
            {bands.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBandId(b.id)}
                className={`px-2 py-1 text-[9px] font-mono-console font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
                  selectedBandId === b.id
                    ? 'bg-red-950/80 text-red-300 border border-red-500/80 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#181C26]'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>
        </div>

        {/* Mode switches: BAND, TREBLE SOFT, HEAD */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setBandMode(!bandMode)}
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border ${
              bandMode
                ? 'bg-[#15231D] text-emerald-400 border-emerald-700'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                bandMode ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            BAND
          </button>

          <button
            type="button"
            onClick={() => setTrebleSoft(!trebleSoft)}
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border ${
              trebleSoft
                ? 'bg-[#291818] text-red-400 border-red-700'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                trebleSoft ? 'bg-red-400 led-glow-red' : 'bg-slate-700'
              }`}
            />
            TREBLE SOFT
          </button>

          <span className="text-[9px] font-mono-console text-amber-400 px-1.5 py-0.5 bg-[#090C10] rounded border border-[#202735]">
            HEAD {headroomMode ? '-2.0 dB' : '0.0 dB'}
          </span>
        </div>
      </div>

      {/* Active Band Frequency Label */}
      <div className="flex items-center px-2.5 text-[10px] font-mono-console text-slate-400 shrink-0">
        <span>{selectedBand.name} • {selectedBand.freqRange} • {mbcEnabled ? 'ON' : 'BYPASS'}</span>
      </div>

      {/* Bottom Rack: 4 Rotary Knobs + Standalone Limiter Switch */}
      <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 p-2.5 bg-[#121620] border border-[#232B3B] rounded-md shadow-lg">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-center justify-items-center flex-1 min-h-0">
          {/* Knob 1: THRESHOLD */}
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="THRESHOLD"
              value={selectedBand.threshold}
              min={-40}
              max={0}
              step={1}
              unit="dBFS"
              size="md"
              accentColor="#06B6D4"
              onChange={(val) => handleUpdateCurrentBand('threshold', val)}
            />
          </div>

          {/* Knob 2: RATIO */}
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="RATIO"
              value={selectedBand.ratio}
              min={1.0}
              max={20.0}
              step={0.1}
              unit=":1"
              size="md"
              accentColor="#FF9800"
              onChange={(val) => handleUpdateCurrentBand('ratio', val)}
            />
          </div>

          {/* Knob 3: KNEE */}
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="KNEE"
              value={selectedBand.knee}
              min={0}
              max={12}
              step={0.5}
              unit="dB"
              size="md"
              accentColor="#10B981"
              onChange={(val) => handleUpdateCurrentBand('knee', val)}
            />
          </div>

          {/* Knob 4: ATTACK */}
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="ATTACK"
              value={selectedBand.attack}
              min={1}
              max={100}
              step={1}
              unit="ms"
              size="md"
              accentColor="#EF4444"
              onChange={(val) => handleUpdateCurrentBand('attack', val)}
            />
          </div>
        </div>

        {/* Standalone Limiter & Auto-Makeup Switches in Bottom Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1C222E] shrink-0">
          <button
            type="button"
            onClick={onToggleLimiter}
            className={`px-3.5 py-1 text-[10px] font-mono-console font-bold rounded flex items-center gap-2 border transition-all ${
              limiterEnabled
                ? 'bg-[#291818] text-red-300 border-red-600 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                limiterEnabled ? 'bg-red-400 led-glow-red' : 'bg-slate-700'
              }`}
            />
            LIMITER {limiterEnabled ? 'ENGAGED' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onToggleAutoMakeup}
            className={`px-3 py-1 text-[10px] font-mono-console font-bold rounded flex items-center gap-2 border transition-all ${
              autoMakeupEnabled
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.25)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                autoMakeupEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            AUTO MAKEUP {autoMakeupEnabled ? 'ON' : 'OFF'}
          </button>
          <span className="text-[9px] font-mono-console text-slate-400">
            Transparent peak protector ceiling: -0.8 dBFS • Soft-knee 3.0 dB
          </span>
        </div>
      </div>
    </div>
  );
};
