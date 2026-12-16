import React from 'react';

interface DigitalPeakMeterProps {
  rmsL: number; // dB (-60 to +6)
  rmsR: number;
  peakL: number;
  peakR: number;
  width?: number | string;
}

export const DigitalPeakMeter: React.FC<DigitalPeakMeterProps> = React.memo(({
  rmsL,
  rmsR,
  peakL,
  peakR,
  width = '100%'
}) => {
  // Convert -60..+6 dB to 0..100%
  const dbToPct = (db: number) => {
    const clamped = Math.max(-60, Math.min(6, db));
    return ((clamped + 60) / 66) * 100;
  };

  const pctRmsL = dbToPct(rmsL);
  const pctRmsR = dbToPct(rmsR);
  const pctPeakL = dbToPct(peakL);
  const pctPeakR = dbToPct(peakR);

  // 24 LED segments
  const numSegments = 24;

  const renderSegments = (valPct: number, peakPct: number) => {
    return (
      <div className="flex items-center gap-[2px] w-full h-2.5 bg-[#090A0D] p-[2px] rounded border border-[#1A1F29]">
        {Array.from({ length: numSegments }).map((_, i) => {
          const segThreshold = (i / numSegments) * 100;
          const isActive = valPct >= segThreshold;
          const isPeak = Math.abs(peakPct - segThreshold) < 100 / numSegments && peakPct > 10;

          // Color calculation: 0..65% green, 65..88% amber, 88..100% red
          const isRed = segThreshold >= 88;
          const isAmber = segThreshold >= 65 && segThreshold < 88;

          const colorClass = isRed
            ? isActive || isPeak
              ? 'bg-red-500 led-glow-red'
              : 'bg-red-950/40'
            : isAmber
            ? isActive || isPeak
              ? 'bg-amber-400 led-glow-amber'
              : 'bg-amber-950/40'
            : isActive || isPeak
            ? 'bg-emerald-400 led-glow-green'
            : 'bg-emerald-950/40';

          return (
            <div
              key={i}
              className={`flex-1 h-full rounded-[1px] transition-colors duration-75 ${colorClass}`}
            />
          );
        })}
      </div>
    );
  };

  return (
    <div
      className="console-meter-face flex flex-col gap-1 p-2 bg-[#101319] border border-[#232A38] rounded-md shadow-inner"
      style={{ width }}
    >
      {/* Legend Scale */}
      <div className="flex justify-between text-[8px] font-mono-console text-slate-400 px-1">
        <span>RMS L</span>
        <span>-40</span>
        <span>-20</span>
        <span>-12</span>
        <span>-6</span>
        <span className="text-amber-400 font-bold">0</span>
        <span className="text-red-400 font-bold">+6</span>
      </div>

      {/* Row 1: Left Channel */}
      {renderSegments(pctRmsL, pctPeakL)}

      {/* Row 2: Right Channel */}
      <div className="flex justify-between text-[8px] font-mono-console text-slate-400 px-1 pt-0.5">
        <span>PEAK R</span>
        <span>-40</span>
        <span>-20</span>
        <span>-12</span>
        <span>-6</span>
        <span className="text-amber-400 font-bold">0</span>
        <span className="text-red-400 font-bold">+6</span>
      </div>
      {renderSegments(pctRmsR, pctPeakR)}
    </div>
  );
});

DigitalPeakMeter.displayName = 'DigitalPeakMeter';
