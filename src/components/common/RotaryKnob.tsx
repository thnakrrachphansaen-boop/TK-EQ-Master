import React, { useState, useRef, useCallback } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  size?: 'sm' | 'md' | 'lg';
  decimals?: number;
  showSteppers?: boolean;
  accentColor?: string; // e.g. '#FF9800', '#10B981', '#38BDF8'
  onChange: (val: number) => void;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = React.memo(({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue = (min + max) / 2,
  unit = '',
  size = 'md',
  decimals = 1,
  showSteppers = true,
  accentColor = '#FF9800',
  onChange
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number>(0);
  const startValRef = useRef<number>(value);
  const knobRef = useRef<HTMLDivElement>(null);

  // Map value to angle (-135deg to +135deg = 270 deg total)
  const pct = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -135 + pct * 270;

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    dragStartYRef.current = e.clientY;
    startValRef.current = value;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return;
      const deltaY = dragStartYRef.current - e.clientY;
      const range = max - min;
      // 150px drag for full range
      const deltaVal = (deltaY / 150) * range;
      let nextVal = startValRef.current + deltaVal;
      nextVal = Math.max(min, Math.min(max, nextVal));

      if (step >= 1) {
        nextVal = Math.round(nextVal / step) * step;
      } else {
        const factor = 1 / step;
        nextVal = Math.round(nextVal * factor) / factor;
      }
      onChange(Number(nextVal.toFixed(decimals)));
    },
    [isDragging, max, min, step, decimals, onChange]
  );

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignored
      }
    }
  };

  const handleDoubleClick = () => {
    onChange(defaultValue);
  };

  const stepDown = () => {
    const nextVal = Math.max(min, value - step);
    onChange(Number(nextVal.toFixed(decimals)));
  };

  const stepUp = () => {
    const nextVal = Math.min(max, value + step);
    onChange(Number(nextVal.toFixed(decimals)));
  };

  const diameter = size === 'sm' ? 42 : size === 'lg' ? 68 : 54;

  return (
    <div className="flex flex-col items-center select-none text-slate-200">
      {/* Label */}
      <span className="text-[10px] font-semibold tracking-wider uppercase text-slate-400 mb-1">
        {label}
      </span>

      <div className="flex items-center gap-2">
        {/* Step Down Button if enabled */}
        {showSteppers && (
          <button
            type="button"
            onClick={stepDown}
            className="w-5 h-5 rounded bg-[#1C202A] hover:bg-[#252C3A] active:bg-[#14171E] border border-[#2D3547] text-slate-300 text-xs flex items-center justify-center transition-colors"
            title="Decrease"
          >
            -
          </button>
        )}

        {/* Knob Body */}
        <div
          ref={knobRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onDoubleClick={handleDoubleClick}
          style={{ width: diameter, height: diameter }}
          className={`console-knob-dial relative rounded-full cursor-ns-resize touch-none transition-shadow ${
            isDragging ? 'ring-2 ring-[#FF9800]/60' : 'hover:ring-1 hover:ring-white/20'
          }`}
          title={`${label}: ${value} ${unit} (Drag up/down to adjust, double click to reset)`}
        >
          {/* Outer bezel ring */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[#353C4D] via-[#1E232E] to-[#0E1015] shadow-lg border border-[#454E63]" />

          {/* Recessed dial face */}
          <div className="absolute inset-[3px] rounded-full bg-gradient-to-tr from-[#161921] via-[#202531] to-[#2B3242] shadow-inner flex items-center justify-center">
            {/* Radial ticks ring */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none -rotate-90">
              <circle
                cx={diameter / 2}
                cy={diameter / 2}
                r={(diameter - 10) / 2}
                fill="none"
                stroke="#12151B"
                strokeWidth="2.5"
                strokeDasharray="3 2"
              />
              <circle
                cx={diameter / 2}
                cy={diameter / 2}
                r={(diameter - 10) / 2}
                fill="none"
                stroke={accentColor}
                strokeWidth="2.5"
                strokeDasharray={`${pct * 105} 200`}
                strokeLinecap="round"
                className="opacity-70"
              />
            </svg>

            {/* Rotating center cap */}
            <div
              className="relative w-3/4 h-3/4 rounded-full bg-gradient-to-b from-[#2E3545] to-[#12151B] border border-[#3E475C] shadow-md flex items-center justify-center"
              style={{
                transform: `rotate(${angle}deg)`,
                transition: isDragging ? 'none' : 'transform 100ms ease-out'
              }}
            >
              {/* Indicator needle/dot */}
              <div
                className="absolute top-1 w-1 rounded-full shadow-sm"
                style={{
                  height: diameter * 0.24,
                  backgroundColor: accentColor,
                  boxShadow: `0 0 4px ${accentColor}`
                }}
              />
            </div>
          </div>
        </div>

        {/* Step Up Button if enabled */}
        {showSteppers && (
          <button
            type="button"
            onClick={stepUp}
            className="w-5 h-5 rounded bg-[#1C202A] hover:bg-[#252C3A] active:bg-[#14171E] border border-[#2D3547] text-slate-300 text-xs flex items-center justify-center transition-colors"
            title="Increase"
          >
            +
          </button>
        )}
      </div>

      {/* Numeric value display pill */}
      <div className="mt-1.5 px-2 py-0.5 rounded bg-[#0A0C10] border border-[#202633] text-[11px] font-mono-console text-amber-400 font-semibold text-center min-w-[50px] shadow-inner">
        {value > 0 && unit.includes('dB') ? `+${value}` : value}
        <span className="text-[9px] text-slate-400 ml-0.5 font-normal">{unit}</span>
      </div>
    </div>
  );
});

RotaryKnob.displayName = 'RotaryKnob';
