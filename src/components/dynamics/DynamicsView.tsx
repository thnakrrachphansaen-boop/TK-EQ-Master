import React from 'react';
import { RotaryKnob } from '../common/RotaryKnob';

interface DynamicsViewProps {
  mbcEnabled: boolean;
  limiterEnabled: boolean;
  autoMakeupEnabled: boolean;
  headroomMode: boolean;
  threshold: number;
  ratio: number;
  knee: number;
  attack: number;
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
  threshold,
  ratio,
  knee,
  attack,
  onToggleMbc,
  onToggleLimiter,
  onToggleAutoMakeup,
  onUpdateCompressor
}) => {
  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0D0F14] p-2 gap-1.5">
      <div className="flex flex-wrap items-center justify-between px-2.5 py-2 bg-[#141720] border border-[#232938] rounded-md gap-2 shrink-0">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            DYNAMICS / BROADBAND COMPRESSOR
          </span>
          <span className="text-[9px] font-mono-console text-slate-400">
            One real-time compressor for the full stereo signal • Not a 10-band multiband compressor
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleMbc}
          aria-pressed={mbcEnabled}
          className={`px-3 py-1 text-[10px] font-mono-console font-bold rounded flex items-center gap-2 border transition-all ${
            mbcEnabled
              ? 'bg-[#15231D] text-emerald-400 border-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
              : 'bg-[#181C26] text-slate-400 border-[#283142]'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${mbcEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'}`} />
          COMPRESSOR {mbcEnabled ? 'ON' : 'BYPASS'}
        </button>
      </div>

      <div className="flex items-center px-2.5 text-[10px] font-mono-console text-slate-400 shrink-0">
        The four controls below are connected to the same broadband compressor and stay synchronized with Presets.
      </div>

      <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 p-2.5 bg-[#121620] border border-[#232B3B] rounded-md shadow-lg">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-center justify-items-center flex-1 min-h-0">
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="THRESHOLD"
              value={threshold}
              min={-40}
              max={0}
              step={1}
              unit="dBFS"
              size="md"
              accentColor="#06B6D4"
              onChange={(val) => onUpdateCompressor(val, ratio, knee, attack)}
            />
          </div>
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="RATIO"
              value={ratio}
              min={1}
              max={20}
              step={0.1}
              unit=":1"
              size="md"
              accentColor="#FF9800"
              onChange={(val) => onUpdateCompressor(threshold, val, knee, attack)}
            />
          </div>
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="KNEE"
              value={knee}
              min={0}
              max={12}
              step={0.5}
              unit="dB"
              size="md"
              accentColor="#10B981"
              onChange={(val) => onUpdateCompressor(threshold, ratio, val, attack)}
            />
          </div>
          <div className="p-2 bg-[#0A0D12] border border-[#1E2533] rounded-lg w-full flex flex-col items-center shadow-inner">
            <RotaryKnob
              label="ATTACK"
              value={attack}
              min={1}
              max={100}
              step={1}
              unit="ms"
              size="md"
              accentColor="#EF4444"
              onChange={(val) => onUpdateCompressor(threshold, ratio, knee, val)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1C222E] shrink-0">
          <button
            type="button"
            onClick={onToggleLimiter}
            aria-pressed={limiterEnabled}
            className={`px-3.5 py-1 text-[10px] font-mono-console font-bold rounded flex items-center gap-2 border transition-all ${
              limiterEnabled
                ? 'bg-[#291818] text-red-300 border-red-600 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${limiterEnabled ? 'bg-red-400 led-glow-red' : 'bg-slate-700'}`} />
            LIMITER {limiterEnabled ? 'ENGAGED' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onToggleAutoMakeup}
            aria-pressed={autoMakeupEnabled}
            className={`px-3 py-1 text-[10px] font-mono-console font-bold rounded flex items-center gap-2 border transition-all ${
              autoMakeupEnabled
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.25)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${autoMakeupEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'}`} />
            AUTO MAKEUP {autoMakeupEnabled ? 'ON' : 'OFF'}
          </button>
          <span className="text-[9px] font-mono-console text-slate-400">
            Headroom trim: {headroomMode ? '-2.0 dB' : '0.0 dB'} • Limiter ceiling: -0.8 dBFS
          </span>
        </div>
      </div>
    </div>
  );
};
