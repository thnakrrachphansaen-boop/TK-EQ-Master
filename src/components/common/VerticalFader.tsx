import React from 'react';
import { LedStripMeter } from './LedStripMeter';

interface VerticalFaderProps {
  id: string;
  label: string;
  subLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  displayValue?: string;
  meterLevel?: number; // 0 to 100 for LED meter alongside
  peakLevel?: number; // 0 to 100 peak hold dot
  ledEnabled?: boolean;
  selected?: boolean;
  active?: boolean;
  height?: number; // in pixels
  compact?: boolean;
  onSelect?: () => void;
  onToggleActive?: () => void;
  onChange: (val: number) => void;
}

export const VerticalFader: React.FC<VerticalFaderProps> = ({
  label,
  subLabel,
  value,
  min,
  max,
  step = 0.5,
  defaultValue = 0,
  unit = 'dB',
  displayValue,
  meterLevel = 0,
  peakLevel,
  ledEnabled = true,
  selected = false,
  active = true,
  height = 160,
  compact = false,
  onSelect,
  onToggleActive,
  onChange
}) => {
  const pct = Math.max(0, Math.min(1, (value - min) / (max - min)));

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(parseFloat(e.target.value));
  };

  const handleDoubleClick = () => {
    onChange(defaultValue);
  };

  // Format readout text
  const formattedVal = displayValue
    ? displayValue
    : unit === 'dB'
    ? `${value > 0 ? '+' : ''}${value.toFixed(1)} dB`
    : unit === '%'
    ? `${Math.round(value)}%`
    : `${value} ${unit}`;

  return (
    <div
      onClick={onSelect}
      className={`flex flex-col items-center select-none rounded p-1 transition-all ${
        selected
          ? 'bg-[#1E2430] border border-[#FF9800]/50 shadow-md'
          : 'bg-[#12151B] border border-[#1E232E] hover:border-[#2C3545]'
      } ${compact ? 'w-[52px]' : 'w-[64px]'}`}
    >
      {/* Top Selector (SEL) / ON Buttons */}
      <div className="flex flex-col items-center w-full gap-0.5 mb-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.();
          }}
          className={`w-full py-0.5 px-1 text-[9px] font-mono-console uppercase font-bold rounded tracking-tight flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
            selected
              ? 'bg-[#FF5722] text-white shadow-[0_0_8px_rgba(255,87,34,0.45)] border border-orange-300/60'
              : 'bg-[#1D222D] text-slate-300 hover:bg-[#282F3E] border border-[#2C3446]'
          }`}
          title={`SEL ${label}`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              selected ? 'bg-amber-200 shadow-[0_0_5px_#FEF3C7]' : 'bg-slate-600'
            }`}
          />
          <span>SEL</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleActive?.();
          }}
          className={`w-full py-0.5 text-[8px] font-bold rounded flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
            active ? 'bg-[#15231E] text-emerald-400 border border-emerald-900/50' : 'bg-[#1C1717] text-slate-500 border border-[#2C2020]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              active ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
            }`}
          />
          {active ? 'ON' : 'MUTE'}
        </button>
      </div>

      {/* Channel Label */}
      <div className="text-center w-full px-0.5 mb-1">
        <div className="text-[10px] font-bold tracking-tight text-slate-200 truncate leading-snug" title={label}>
          {label}
        </div>
        {subLabel && (
          <div className="text-[8px] text-slate-500 truncate leading-snug" title={subLabel}>
            {subLabel}
          </div>
        )}
      </div>

      {/* Fader Track and Tick Scale Section */}
      <div
        className="relative flex items-center justify-center w-full px-1"
        style={{ height }}
      >
        {/* dB Tick Marks (Left side) */}
        {!compact && (
          <div className="absolute left-1 top-0 bottom-0 flex flex-col justify-between py-1 text-[7px] font-mono-console text-slate-400 pointer-events-none select-none">
            <span>+12</span>
            <span>+6</span>
            <span className="text-slate-300 font-bold">0</span>
            <span>-6</span>
            <span>-12</span>
            <span>-24</span>
            <span>-∞</span>
          </div>
        )}

        {/* Vertical Fader Track Slot */}
        <div className="relative h-full flex items-center justify-center">
          {/* Hardware track groove */}
          <div className="w-1.5 h-full bg-[#08090C] rounded-full border border-[#1A1F29] shadow-inner" />

          {/* 0 dB Center reference mark */}
          <div className="absolute left-[-6px] right-[-6px] top-1/2 h-[1px] bg-amber-500/40 pointer-events-none" />

          {/* Native / styled vertical range slider */}
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={handleSliderChange}
            onDoubleClick={handleDoubleClick}
            className="fader-vert absolute cursor-pointer"
            style={{
              height: height - 12,
              width: compact ? 30 : 36
            }}
            title={`${label}: ${formattedVal} (Double click to reset)`}
          />
        </div>

        {/* Segmented Digital Mixer LED Strip (Right side) */}
        <div className="absolute right-1 top-1.5 bottom-1.5 flex items-stretch pointer-events-none">
          <LedStripMeter
            level={active ? meterLevel : 0}
            peak={active ? peakLevel : 0}
            enabled={ledEnabled}
            segments={height >= 180 ? 16 : 12}
            slim={compact}
            height="full"
          />
        </div>
      </div>

      {/* Bottom Readout Badge */}
      <div className="w-full mt-2 py-0.5 px-1 rounded bg-[#090B0E] border border-[#1D232E] text-center shadow-inner">
        <span className="text-[10px] font-mono-console font-bold text-amber-400 truncate block">
          {formattedVal}
        </span>
      </div>
    </div>
  );
};
