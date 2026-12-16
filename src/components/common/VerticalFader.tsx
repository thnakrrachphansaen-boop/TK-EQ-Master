import React from 'react';
import { LedStripMeter } from './LedStripMeter';
import { HardwareVerticalSlider } from './HardwareVerticalSlider';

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
  fillHeight?: boolean;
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
  fillHeight = false,
  compact = false,
  onSelect,
  onToggleActive,
  onChange
}) => {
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
      className={`console-fader-channel flex flex-col items-center select-none rounded p-1 transition-all shrink-0 ${
        fillHeight ? 'h-full min-h-0 ' : ''
      }${
        selected
          ? 'bg-[#1E2430] border border-[#FF9800]/50 shadow-md'
          : 'bg-[#12151B] border border-[#1E232E] hover:border-[#2C3545]'
      } ${compact ? 'w-[58px]' : 'w-[72px]'}`}
    >
      {/* Top Selector (SEL) / ON Buttons */}
      <div className="flex flex-col items-center w-full gap-0.5 mb-1 shrink-0">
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
      <div className="text-center w-full px-0.5 mb-1 shrink-0">
        <div className="text-[9.5px] font-bold tracking-tight text-slate-200 truncate leading-tight" title={label}>
          {label}
        </div>
        {subLabel && (
          <div className="text-[7.5px] text-slate-400 truncate leading-tight" title={subLabel}>
            {subLabel}
          </div>
        )}
      </div>

      {/* Fader Track, dB Scale & LED Section */}
      <div
        className={`relative flex items-stretch justify-between w-full px-0.5 gap-0.5 ${
          fillHeight ? 'flex-1 min-h-[96px]' : ''
        }`}
        style={fillHeight ? undefined : { height }}
      >
        {/* dB Tick Marks (Left side) */}
        {!compact && (
          <div className="w-[15px] shrink-0 py-[7px] flex flex-col items-end justify-between text-[6.5px] font-mono-console leading-none text-slate-400 pointer-events-none select-none tabular-nums">
            <span>+12</span>
            <span>+6</span>
            <span className="text-amber-300 font-bold">0</span>
            <span>-6</span>
            <span>-12</span>
            <span>-24</span>
            <span>-∞</span>
          </div>
        )}

        {/* Center Hardware Fader Slot & Cap */}
        <div className="flex-1 h-full flex items-center justify-center min-w-0">
          <HardwareVerticalSlider
            value={value}
            min={min}
            max={max}
            step={step}
            defaultValue={defaultValue}
            capWidth={compact ? 22 : 26}
            capHeight={20}
            trackWidth={5}
            referenceValue={unit === 'dB' ? 0 : undefined}
            title={`${label}: ${formattedVal} (Double click to reset)`}
            ariaLabel={label}
            onChange={onChange}
          />
        </div>

        {/* Segmented Digital Mixer LED Strip (Right side) */}
        <div className="w-[7px] shrink-0 py-1 flex items-stretch justify-center pointer-events-none">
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
      <div className="w-full mt-1.5 py-0.5 px-1 rounded bg-[#090B0E] border border-[#1D232E] text-center shadow-inner shrink-0">
        <span className="text-[9.5px] font-mono-console font-bold text-amber-400 tabular-nums whitespace-nowrap block">
          {formattedVal}
        </span>
      </div>
    </div>
  );
};
