import React, { useRef, useState, useCallback } from 'react';
import { ParametricPoint } from '../../types/dsp';

interface FrequencyGraphProps {
  title?: string;
  points?: ParametricPoint[];
  selectedPointId?: number;
  graphicGains?: number[]; // 30 gains for graphic curve preview
  fftData?: Uint8Array<ArrayBuffer> | null;
  interactive?: boolean; // enable point dragging
  height?: number;
  onSelectPoint?: (id: number) => void;
  onUpdatePoint?: (point: ParametricPoint) => void;
}

export const FrequencyGraph: React.FC<FrequencyGraphProps> = ({
  title = 'PARAMETRIC • BELL • Hz / dB / Q • L/R TOTAL',
  points = [],
  selectedPointId,
  graphicGains,
  fftData,
  interactive = true,
  height = 200,
  onSelectPoint,
  onUpdatePoint
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingPointId, setDraggingPointId] = useState<number | null>(null);

  // Coordinate transforms:
  // Frequency 10Hz to 20000Hz (logarithmic) -> 0..100% X
  const freqToX = (freq: number): number => {
    const minLog = Math.log10(10);
    const maxLog = Math.log10(20000);
    const clamped = Math.max(10, Math.min(20000, freq));
    return ((Math.log10(clamped) - minLog) / (maxLog - minLog)) * 100;
  };

  const xToFreq = (pctX: number): number => {
    const minLog = Math.log10(10);
    const maxLog = Math.log10(20000);
    const logVal = minLog + (pctX / 100) * (maxLog - minLog);
    return Math.pow(10, logVal);
  };

  // Gain -20dB to +20dB -> 100%..0% Y (top is +20, bottom is -20)
  const gainToY = (gain: number): number => {
    const clamped = Math.max(-20, Math.min(20, gain));
    return ((20 - clamped) / 40) * 100;
  };

  const yToGain = (pctY: number): number => {
    return 20 - (pctY / 100) * 40;
  };

  // Generate SVG curve path for parametric points or graphic EQ gains
  const generateCurvePath = (): string => {
    const steps = 100;
    const pts: { x: number; y: number }[] = [];

    for (let i = 0; i <= steps; i++) {
      const xPct = (i / steps) * 100;
      const freq = xToFreq(xPct);
      let totalGain = 0;

      if (graphicGains && graphicGains.length === 30) {
        // Interpolate graphic EQ 30-band gains using ISO frequencies (25Hz-20kHz)
        const isoFreqs = [
          25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200,
          250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000,
          2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000
        ];
        // Gaussian bell contribution for each band
        isoFreqs.forEach((bfreq, idx) => {
          const g = graphicGains[idx] || 0;
          if (Math.abs(g) > 0.1) {
            const octDiff = Math.abs(Math.log2(freq / bfreq));
            if (octDiff < 1.2) {
              const weight = Math.exp(-Math.pow(octDiff / 0.45, 2));
              totalGain += g * weight;
            }
          }
        });
      } else if (points.length > 0) {
        // Sum response of parametric points across all supported filter shapes
        points.forEach((pt) => {
          if (!pt.enabled) return;
          const safeFreq = Math.max(10, pt.freq);
          const octDiff = Math.log2(freq / safeFreq);
          const qVal = Math.max(0.1, pt.q || 1);

          if (pt.type === 'BELL') {
            const bandwidth = 1 / qVal;
            const bell = Math.exp(-Math.pow(octDiff / (bandwidth * 0.7), 2));
            totalGain += pt.gain * bell;
          } else if (pt.type === 'LOW SHELF') {
            const slope = Math.max(0.6, Math.min(3.5, qVal * 1.4));
            const shelf = 1 / (1 + Math.exp(octDiff * slope * 2.2));
            totalGain += pt.gain * shelf;
          } else if (pt.type === 'HIGH SHELF') {
            const slope = Math.max(0.6, Math.min(3.5, qVal * 1.4));
            const shelf = 1 / (1 + Math.exp(-octDiff * slope * 2.2));
            totalGain += pt.gain * shelf;
          } else if (pt.type === 'HPF') {
            if (freq < safeFreq) {
              const octBelow = Math.log2(safeFreq / freq);
              totalGain -= Math.min(20, octBelow * (6 + qVal * 4));
            }
          } else if (pt.type === 'LPF') {
            if (freq > safeFreq) {
              const octAbove = Math.log2(freq / safeFreq);
              totalGain -= Math.min(20, octAbove * (6 + qVal * 4));
            }
          }
        });
      }

      const yPct = gainToY(totalGain);
      pts.push({ x: xPct, y: yPct });
    }

    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` L ${pts[i].x} ${pts[i].y}`;
    }
    return d;
  };

  // Generate FFT path from live byte frequency data
  const generateFftPath = (): string => {
    if (!fftData || fftData.length === 0) return '';
    const numBins = Math.min(128, fftData.length);
    let d = 'M 0 100';

    for (let i = 0; i < numBins; i++) {
      // Map bin index to frequency
      const binFreq = (i / numBins) * 20000;
      const xPct = freqToX(Math.max(10, binFreq));
      const val = fftData[i]; // 0..255
      const yPct = 100 - (val / 255) * 80;
      d += ` L ${xPct.toFixed(1)} ${yPct.toFixed(1)}`;
    }
    d += ' L 100 100 Z';
    return d;
  };

  // Pointer drag handling for control points
  const handlePointerDownPoint = (e: React.PointerEvent, pt: ParametricPoint) => {
    if (!interactive) return;
    e.stopPropagation();
    setDraggingPointId(pt.id);
    onSelectPoint?.(pt.id);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!interactive || draggingPointId === null || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const clientX = Math.max(rect.left, Math.min(rect.right, e.clientX));
      const clientY = Math.max(rect.top, Math.min(rect.bottom, e.clientY));

      const pctX = ((clientX - rect.left) / rect.width) * 100;
      const pctY = ((clientY - rect.top) / rect.height) * 100;

      const newFreq = Math.round(xToFreq(pctX));
      const newGain = Math.round(yToGain(pctY) * 10) / 10;

      const targetPt = points.find((p) => p.id === draggingPointId);
      if (targetPt && onUpdatePoint) {
        onUpdatePoint({
          ...targetPt,
          freq: Math.max(10, Math.min(20000, newFreq)),
          gain: Math.max(-20, Math.min(20, newGain))
        });
      }
    },
    [interactive, draggingPointId, points, onUpdatePoint]
  );

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggingPointId !== null) {
      setDraggingPointId(null);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignored
      }
    }
  };

  const curveD = generateCurvePath();
  const fftD = generateFftPath();

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="console-eq-graph relative w-full rounded-md console-inset overflow-hidden flex flex-col p-2 select-none border border-[#202737]"
      style={{ height }}
    >
      {/* Top Header Tag */}
      <div className="flex items-center justify-between text-[9px] font-mono-console text-slate-400 mb-1 z-10 px-1">
        <span className="font-semibold text-slate-300">{title}</span>
        <div className="flex items-center gap-2">
          <span className="text-[8px] text-cyan-400">LIVE FFT REL ≥47 Hz</span>
          <span className="text-[8px] bg-[#171C26] px-1 rounded text-amber-400 border border-[#2B3547]">
            L • R
          </span>
        </div>
      </div>

      {/* SVG Canvas for Grid, FFT & Response Curve */}
      <div className="relative flex-1 w-full h-full">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="w-full h-full absolute inset-0"
        >
          <defs>
            <linearGradient id="fftGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="eqCurveGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FF9800" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#FF9800" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid Lines: Frequency Vertical lines (10Hz, 100Hz, 1kHz, 10kHz, 20kHz) */}
          <line x1={freqToX(10)} y1="0" x2={freqToX(10)} y2="100" stroke="#1D2433" strokeWidth="0.5" />
          <line x1={freqToX(100)} y1="0" x2={freqToX(100)} y2="100" stroke="#252E40" strokeWidth="0.6" strokeDasharray="1 1" />
          <line x1={freqToX(1000)} y1="0" x2={freqToX(1000)} y2="100" stroke="#2D374D" strokeWidth="0.8" strokeDasharray="1 1" />
          <line x1={freqToX(10000)} y1="0" x2={freqToX(10000)} y2="100" stroke="#252E40" strokeWidth="0.6" strokeDasharray="1 1" />
          <line x1={freqToX(20000)} y1="0" x2={freqToX(20000)} y2="100" stroke="#1D2433" strokeWidth="0.5" />

          {/* Grid Lines: Gain Horizontal lines (+20, +10, 0, -10, -20 dB) */}
          <line x1="0" y1={gainToY(20)} x2="100" y2={gainToY(20)} stroke="#1E2536" strokeWidth="0.5" />
          <line x1="0" y1={gainToY(10)} x2="100" y2={gainToY(10)} stroke="#1E2536" strokeWidth="0.5" strokeDasharray="1 1" />
          {/* 0 dB Center reference axis */}
          <line x1="0" y1={gainToY(0)} x2="100" y2={gainToY(0)} stroke="#3E4C66" strokeWidth="0.8" />
          <line x1="0" y1={gainToY(-10)} x2="100" y2={gainToY(-10)} stroke="#1E2536" strokeWidth="0.5" strokeDasharray="1 1" />
          <line x1="0" y1={gainToY(-20)} x2="100" y2={gainToY(-20)} stroke="#1E2536" strokeWidth="0.5" />

          {/* Live FFT Background fill */}
          {fftD && <path d={fftD} fill="url(#fftGradient)" />}

          {/* EQ Curve fill under curve */}
          {curveD && (
            <path
              d={`${curveD} L 100 100 L 0 100 Z`}
              fill="url(#eqCurveGradient)"
            />
          )}

          {/* Combined EQ Response Curve Stroke */}
          {curveD && (
            <path
              d={curveD}
              fill="none"
              stroke="#FFA726"
              strokeWidth="1.8"
              strokeLinecap="round"
              filter="drop-shadow(0 0 3px rgba(255, 152, 0, 0.6))"
            />
          )}
        </svg>

        {/* Draggable Parametric Points */}
        {interactive &&
          points.map((pt) => {
            if (!pt.enabled) return null;
            const x = freqToX(pt.freq);
            const y = gainToY(pt.gain);
            const isSelected = pt.id === selectedPointId;

            return (
              <div
                key={pt.id}
                onPointerDown={(e) => handlePointerDownPoint(e, pt)}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: 'translate(-50%, -50%)'
                }}
                className={`absolute w-4 h-4 rounded-full cursor-move flex items-center justify-center transition-transform ${
                  isSelected
                    ? 'bg-amber-400 border-2 border-white shadow-lg ring-2 ring-amber-500/50 scale-125 z-20'
                    : 'bg-[#1E2636] border-2 border-amber-400 hover:scale-110 z-10'
                }`}
                title={`Point ${pt.id}: ${pt.freq} Hz, ${pt.gain > 0 ? '+' : ''}${pt.gain} dB, Q:${pt.q}`}
              >
                <span className="text-[8px] font-bold text-black font-mono-console">
                  {pt.id}
                </span>
              </div>
            );
          })}

        {/* Axis scale legends */}
        <div className="absolute left-1 top-1 bottom-1 flex flex-col justify-between text-[7px] font-mono-console text-slate-500 pointer-events-none">
          <span>+20</span>
          <span>+10</span>
          <span className="text-slate-400 font-bold">0</span>
          <span>-10</span>
          <span>-20</span>
        </div>

        <div className="absolute left-3 right-3 bottom-0.5 flex justify-between text-[7px] font-mono-console text-slate-500 pointer-events-none">
          <span>10</span>
          <span>100</span>
          <span>1k</span>
          <span>10k</span>
          <span>20k</span>
        </div>
      </div>
    </div>
  );
};
