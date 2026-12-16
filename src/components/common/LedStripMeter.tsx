import React from 'react';

interface LedStripMeterProps {
  /** Normalized level 0 to 100 */
  level: number;
  /** Optional peak level 0 to 100 */
  peak?: number;
  /** Whether animated LED strip is turned on */
  enabled?: boolean;
  /** Number of discrete LED segments */
  segments?: number;
  /** Width class or pixel width */
  slim?: boolean;
  /** Height in pixels or 'full' */
  height?: number | 'full';
}

export const LedStripMeter: React.FC<LedStripMeterProps> = React.memo(({
  level,
  peak,
  enabled = true,
  segments = 14,
  slim = false,
  height = 'full'
}) => {
  if (!enabled) {
    return null;
  }

  const clampedLevel = Math.max(0, Math.min(100, level));
  const clampedPeak = peak !== undefined ? Math.max(0, Math.min(100, peak)) : -1;
  const peakIndex =
    clampedPeak > 4
      ? Math.min(segments - 1, Math.floor((clampedPeak / 100) * segments))
      : -1;

  return (
    <div
      className={`console-led-track flex flex-col-reverse justify-between bg-[#07090C] border border-[#1B212C] rounded-[2px] shadow-inner pointer-events-none select-none ${
        slim ? 'w-[4px] p-[1px] gap-[1px]' : 'w-[7px] p-[1.5px] gap-[1.5px]'
      }`}
      style={height === 'full' ? { height: '100%' } : { height }}
      aria-hidden="true"
    >
      {Array.from({ length: segments }).map((_, i) => {
        // Threshold for segment i (0 is bottom, segments-1 is top)
        const threshold = ((i + 0.5) / segments) * 100;
        const isLit = clampedLevel >= threshold;
        const isPeakDot = peakIndex === i && clampedPeak > 6;

        // Color zones: 0-64% Emerald Green, 64-85% Amber/Orange, 85-100% Crimson
        const ratio = (i + 1) / segments;
        let activeColor = '#10B981';
        let inactiveColor = 'rgba(16, 185, 129, 0.10)';
        let glowShadow = '0 0 4px rgba(16, 185, 129, 0.75)';

        if (ratio > 0.85) {
          activeColor = '#EF4444';
          inactiveColor = 'rgba(239, 68, 68, 0.11)';
          glowShadow = '0 0 5px rgba(239, 68, 68, 0.85)';
        } else if (ratio > 0.64) {
          activeColor = '#FF9800';
          inactiveColor = 'rgba(255, 152, 0, 0.11)';
          glowShadow = '0 0 4px rgba(255, 152, 0, 0.8)';
        }

        const lit = isLit || isPeakDot;

        return (
          <div
            key={i}
            className="w-full flex-1 rounded-[1px] transition-colors duration-75"
            style={{
              backgroundColor: lit ? activeColor : inactiveColor,
              boxShadow: lit ? glowShadow : 'none'
            }}
          />
        );
      })}
    </div>
  );
});

LedStripMeter.displayName = 'LedStripMeter';
