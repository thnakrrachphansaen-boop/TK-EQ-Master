import React, { useEffect, useRef, useState } from 'react';

interface HardwareVerticalSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  capWidth?: number;
  capHeight?: number;
  trackWidth?: number;
  referenceValue?: number;
  showScaleTicks?: boolean;
  title?: string;
  ariaLabel?: string;
  onChange: (val: number) => void;
}

export const HardwareVerticalSlider: React.FC<HardwareVerticalSliderProps> = React.memo(({
  value,
  min,
  max,
  step = 0.5,
  defaultValue = 0,
  capWidth = 28,
  capHeight = 20,
  trackWidth = 5,
  referenceValue,
  showScaleTicks = false,
  title,
  ariaLabel,
  onChange
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const pendingValueRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
  }, []);

  const flushPendingValue = () => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    const pending = pendingValueRef.current;
    pendingValueRef.current = null;
    if (pending !== null) onChange(pending);
  };

  const range = max - min || 1;
  const clampedVal = Math.max(min, Math.min(max, value));
  const pct = Math.max(0, Math.min(1, (clampedVal - min) / range));

  const hasReference =
    referenceValue !== undefined && referenceValue >= min && referenceValue <= max;
  const refPct = hasReference
    ? Math.max(0, Math.min(1, (referenceValue! - min) / range))
    : 0.5;

  const snapAndEmit = (rawVal: number, deferToFrame = false) => {
    const clamped = Math.max(min, Math.min(max, rawVal));
    const snapped = Math.round((clamped - min) / step) * step + min;
    const bounded = Number(Math.max(min, Math.min(max, snapped)).toFixed(step < 1 ? (step.toString().split('.')[1]?.length ?? 1) : 0));
    if (!deferToFrame) {
      pendingValueRef.current = null;
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      onChange(bounded);
      return;
    }
    pendingValueRef.current = bounded;
    if (animationFrameRef.current === null) {
      animationFrameRef.current = requestAnimationFrame(() => {
        animationFrameRef.current = null;
        const pending = pendingValueRef.current;
        pendingValueRef.current = null;
        if (pending !== null) onChange(pending);
      });
    }
  };

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const usableHeight = Math.max(1, rect.height - capHeight);
    const distFromBottom = rect.bottom - capHeight / 2 - clientY;
    const nextPct = Math.max(0, Math.min(1, distFromBottom / usableHeight));
    snapAndEmit(min + nextPct * range, true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    e.preventDefault();
    updateFromClientY(e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    flushPendingValue();
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      snapAndEmit(value + step);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      snapAndEmit(value - step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      snapAndEmit(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      snapAndEmit(max);
    }
  };

  const grooveInset = Math.max(2, Math.floor(capHeight / 2) - 2);
  const tickSpan = capWidth + 6;
  const scaleTickPcts = showScaleTicks ? [0, 0.25, 0.75, 1] : [];

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel || title}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={clampedVal}
      title={title}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={(e) => {
        e.stopPropagation();
        snapAndEmit(defaultValue);
      }}
      onKeyDown={handleKeyDown}
      style={{ width: Math.max(capWidth + 8, 28) }}
      className="relative h-full flex items-center justify-center cursor-pointer touch-none select-none focus:outline-none group"
    >
      {/* Recessed Vertical Fader Groove centered dead-on */}
      <div
        className="absolute left-1/2 -translate-x-1/2 rounded-full bg-[#05070A] border border-[#1E2532] shadow-[inset_0_2px_4px_rgba(0,0,0,0.95)] pointer-events-none"
        style={{
          width: trackWidth,
          top: grooveInset,
          bottom: grooveInset
        }}
      />

      {/* Minor Hardware Scale Ticks (+12, +6, -6, -12) */}
      {scaleTickPcts.map((tPct) => (
        <div
          key={tPct}
          className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 flex items-center justify-between pointer-events-none"
          style={{
            width: capWidth + 4,
            bottom: `calc(${capHeight / 2}px + ${tPct} * (100% - ${capHeight}px))`
          }}
        >
          <span className="w-1 h-[1px] bg-slate-500/45 rounded-full" />
          <span className="w-1 h-[1px] bg-slate-500/45 rounded-full" />
        </div>
      ))}

      {/* Reference / 0 dB Tick Marks centered at exact reference value */}
      <div
        className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 flex items-center justify-between pointer-events-none"
        style={{
          width: tickSpan,
          bottom: `calc(${capHeight / 2}px + ${refPct} * (100% - ${capHeight}px))`
        }}
      >
        <span className="w-1.5 h-[1.5px] bg-amber-400/85 rounded-full" />
        <span className="w-1.5 h-[1.5px] bg-amber-400/85 rounded-full" />
      </div>

      {/* Tactile 3D Hardware Fader Cap centered dead-on */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 rounded-[3px] pointer-events-none transition-[border-color,box-shadow] duration-100 ${
          isDragging
            ? 'border-[#FF9800] shadow-[0_3px_9px_rgba(0,0,0,0.92),0_0_8px_rgba(255,152,0,0.5),inset_0_1px_0_rgba(255,255,255,0.45)]'
            : 'border-[#616D85] group-focus-visible:border-[#FF9800] shadow-[0_3px_6px_rgba(0,0,0,0.88),0_1px_2px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.38),inset_0_-1px_0_rgba(0,0,0,0.65)]'
        }`}
        style={{
          width: capWidth,
          height: capHeight,
          bottom: `calc(${pct} * (100% - ${capHeight}px))`,
          borderWidth: 1,
          borderTopColor: isDragging ? '#FFB74D' : '#8F9DB7',
          borderBottomColor: '#0B0E14',
          background:
            'linear-gradient(180deg, #586376 0%, #373E4D 20%, #212631 46%, #14181F 54%, #262D39 82%, #3D4556 100%)'
        }}
      >
        {/* Subtle side grip ribs */}
        <div className="absolute inset-x-1 top-[2px] h-[1px] bg-white/20 rounded-full" />
        <div className="absolute inset-x-1 bottom-[2px] h-[1px] bg-black/50 rounded-full" />

        {/* Machined Center Grip Notch & Indicator Line */}
        <div
          className={`absolute inset-x-[2px] top-1/2 -translate-y-1/2 h-[3px] flex items-center justify-center rounded-full ${
            isDragging ? 'bg-amber-950/90' : 'bg-black/80'
          }`}
        >
          <div
            className={`w-full h-[1.5px] rounded-full ${
              isDragging
                ? 'bg-[#FFE082] shadow-[0_0_4px_#FF9800]'
                : 'bg-[#F1F5F9] shadow-[0_0_2px_rgba(255,255,255,0.4)]'
            }`}
          />
        </div>
      </div>
    </div>
  );
});

HardwareVerticalSlider.displayName = 'HardwareVerticalSlider';
