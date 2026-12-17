import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  RTA_60_BANDS,
  RTA_BAND_COUNT,
  RtaRenderMode,
  RtaSpeed,
  RtaWeighting,
  computeRta60Bands,
  formatFreqHz
} from '../../utils/rtaAnalyzer';
import { AudioLevels } from '../../types/dsp';
import {
  Activity,
  Eye,
  Maximize2,
  Minimize2,
  Mic,
  RotateCcw,
  X
} from 'lucide-react';

interface Rta60OverlayProps {
  fftData: Uint8Array<ArrayBuffer> | null;
  sampleRate: number;
  levels: AudioLevels;
  masterDspOn: boolean;
  isMicActive: boolean;
  idlePhase: number;
  variant?: 'overlay' | 'embedded';
  expanded?: boolean;
  onToggleExpand?: () => void;
  onClose?: () => void;
  onToggleMic: () => void;
  onChangeSpeed?: (speed: RtaSpeed) => void;
}

const FREQ_GRID_MARKS = [20, 50, 100, 250, 500, 1000, 2000, 5000, 10000, 20000];
const DB_GRID_MARKS = [0, -12, -24, -36, -48, -60, -72];

function pctToDb(pct: number): number {
  if (pct <= 0.5) return -84;
  return -84 + (pct / 100) * 84;
}

export const Rta60Overlay: React.FC<Rta60OverlayProps> = React.memo(({
  fftData,
  sampleRate,
  levels,
  masterDspOn,
  isMicActive,
  idlePhase,
  variant = 'overlay',
  expanded = false,
  onToggleExpand,
  onClose,
  onToggleMic,
  onChangeSpeed
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peakHoldRef = useRef<Float32Array>(new Float32Array(RTA_BAND_COUNT));
  const peakCaptureTimeRef = useRef<Float64Array>(new Float64Array(RTA_BAND_COUNT));
  const lastStepTimeRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : 0);
  const smoothedRef = useRef<Float32Array>(new Float32Array(RTA_BAND_COUNT));
  const processedBandsRef = useRef<Float32Array | null>(null);

  const [weighting, setWeighting] = useState<RtaWeighting>('FLAT');
  const [speed, setSpeed] = useState<RtaSpeed>('FAST');
  const [renderMode, setRenderMode] = useState<RtaRenderMode>('HYBRID');
  const [colorTheme, setColorTheme] = useState<'STUDIO' | 'CAR BASS' | 'EDM BEAT'>('EDM BEAT');
  const [peakHoldEnabled, setPeakHoldEnabled] = useState<boolean>(true);
  const [peakDecayDbPerSec, setPeakDecayDbPerSec] = useState<number>(() => {
    const saved = localStorage.getItem('mixer360_rta_peak_decay');
    const parsed = saved !== null ? Number(saved) : NaN;
    return Number.isFinite(parsed) ? Math.max(0, Math.min(48, parsed)) : 14;
  });
  const [ghostMode, setGhostMode] = useState<boolean>(false);
  const [hoverBandIdx, setHoverBandIdx] = useState<number | null>(null);

  const handleChangePeakDecay = (val: number) => {
    const clamped = Math.max(0, Math.min(48, Math.round(val)));
    setPeakDecayDbPerSec(clamped);
    localStorage.setItem('mixer360_rta_peak_decay', String(clamped));
  };

  const handleCyclePeakDecayPreset = () => {
    const presets = [6, 14, 28, 48, 0];
    const next = presets.find((p) => p > peakDecayDbPerSec) ?? presets[0];
    handleChangePeakDecay(next);
  };

  const bands = useMemo(
    () => computeRta60Bands(fftData, sampleRate, weighting, masterDspOn, idlePhase),
    [fftData, sampleRate, weighting, masterDspOn, idlePhase]
  );

  // Compute smoothed values, time-accurate peak-hold decay trace, and dominant peak frequency
  const { dominantIdx, dominantPct, hoverCurrentDb, hoverPeakDb } = useMemo(() => {
    const shouldStep = processedBandsRef.current !== bands;
    processedBandsRef.current = bands;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dtSec = shouldStep
      ? Math.min(0.25, Math.max(0.01, (now - lastStepTimeRef.current) / 1000))
      : 0;
    if (shouldStep) {
      lastStepTimeRef.current = now;
    }

    const attackRate = speed === 'FAST' ? 0.72 : speed === 'MED' ? 0.48 : 0.28;
    const releaseRate = speed === 'FAST' ? 0.34 : speed === 'MED' ? 0.18 : 0.08;
    const peakDwellMs = 180;
    const decayStepPct = peakDecayDbPerSec > 0 ? (peakDecayDbPerSec / 84) * 100 * dtSec : 0;

    let maxIdx = 0;
    let maxVal = 0;

    for (let i = 0; i < RTA_BAND_COUNT; i++) {
      if (shouldStep) {
        const target = bands[i];
        const prev = smoothedRef.current[i];
        const rate = target > prev ? attackRate : releaseRate;
        const next = prev + (target - prev) * rate;
        smoothedRef.current[i] = next;

        if (peakHoldEnabled) {
          if (next >= peakHoldRef.current[i]) {
            peakHoldRef.current[i] = next;
            peakCaptureTimeRef.current[i] = now;
          } else if (peakDecayDbPerSec > 0 && now - peakCaptureTimeRef.current[i] >= peakDwellMs) {
            peakHoldRef.current[i] = Math.max(next, peakHoldRef.current[i] - decayStepPct);
          }
        } else {
          peakHoldRef.current[i] = next;
          peakCaptureTimeRef.current[i] = now;
        }
      }

      const curr = smoothedRef.current[i];
      if (curr > maxVal) {
        maxVal = curr;
        maxIdx = i;
      }
    }

    const activeInspectIdx = hoverBandIdx !== null ? hoverBandIdx : maxIdx;
    return {
      dominantIdx: maxIdx,
      dominantPct: maxVal,
      hoverCurrentDb: pctToDb(smoothedRef.current[activeInspectIdx] || 0),
      hoverPeakDb: pctToDb(peakHoldRef.current[activeInspectIdx] || 0)
    };
  }, [bands, speed, peakHoldEnabled, peakDecayDbPerSec, hoverBandIdx]);

  const handleCycleWeighting = () => {
    setWeighting((prev) => (prev === 'FLAT' ? 'A-WT' : prev === 'A-WT' ? 'C-WT' : 'FLAT'));
  };

  const handleCycleSpeed = () => {
    const next: RtaSpeed = speed === 'FAST' ? 'MED' : speed === 'MED' ? 'SLOW' : 'FAST';
    setSpeed(next);
    onChangeSpeed?.(next);
  };

  const handleCycleRenderMode = () => {
    setRenderMode((prev) => (prev === 'HYBRID' ? 'BARS' : prev === 'BARS' ? 'CURVE' : 'HYBRID'));
  };

  const handleCycleColorTheme = () => {
    setColorTheme((prev) =>
      prev === 'EDM BEAT' ? 'CAR BASS' : prev === 'CAR BASS' ? 'STUDIO' : 'EDM BEAT'
    );
  };

  const handleClearPeaks = () => {
    peakHoldRef.current.fill(0);
    peakCaptureTimeRef.current.fill(0);
  };

  // High-DPI Canvas rendering for crisp 60-band spectrum graphics
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const padL = 28;
    const padR = 8;
    const padT = 8;
    const padB = 16;
    const plotW = Math.max(10, w - padL - padR);
    const plotH = Math.max(10, h - padT - padB);

    ctx.clearRect(0, 0, w, h);

    // Horizontal dB grid lines
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    DB_GRID_MARKS.forEach((db) => {
      const norm = (db + 84) / 84;
      const y = padT + (1 - norm) * plotH;
      ctx.strokeStyle = db === 0 ? 'rgba(239, 68, 68, 0.35)' : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();

      if (expanded || db === 0 || db === -24 || db === -48 || db === -72) {
        ctx.fillStyle = db === 0 ? '#FCA5A5' : '#64748B';
        ctx.fillText(`${db}`, padL - 4, y);
      }
    });

    // Vertical logarithmic frequency grid lines
    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    FREQ_GRID_MARKS.forEach((freq) => {
      const xNorm = (Math.log10(freq) - minLog) / (maxLog - minLog);
      const x = padL + xNorm * plotW;

      ctx.strokeStyle = freq === 1000 ? 'rgba(56, 189, 248, 0.2)' : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = freq === 1000 ? '#38BDF8' : '#64748B';
      const label = formatFreqHz(freq);
      const clampedX = Math.max(padL + 10, Math.min(padL + plotW - 10, x));
      ctx.fillText(label, clampedX, padT + plotH + 3);
    });

    const stepW = plotW / RTA_BAND_COUNT;
    const barGap = stepW > 6 ? 1.5 : 0.8;
    const barW = Math.max(1.5, stepW - barGap);

    // Compute live low-end sub/kick energy (20Hz-80Hz, bands 0..11) from genuine audio signal only
    let subBassSum = 0;
    for (let i = 0; i < 12; i++) {
      subBassSum += smoothedRef.current[i];
    }
    const subEnergy = Math.max(0, Math.min(1, (subBassSum / 12) / 72));

    // Spectrum gradient fill for bars (Studio / Car Bass / Beat-Synced EDM)
    const barGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    if (colorTheme === 'CAR BASS') {
      barGrad.addColorStop(0.0, subEnergy > 0.65 ? '#FF5722' : '#FB923C');
      barGrad.addColorStop(0.3, '#38BDF8');
      barGrad.addColorStop(0.65, '#0284C7');
      barGrad.addColorStop(1.0, '#0C4A6E');
    } else if (colorTheme === 'EDM BEAT') {
      barGrad.addColorStop(0.0, subEnergy > 0.6 ? '#FACC15' : '#F43F5E');
      barGrad.addColorStop(0.28, subEnergy > 0.45 ? '#E879F9' : '#A855F7');
      barGrad.addColorStop(0.62, '#22D3EE');
      barGrad.addColorStop(1.0, '#1E1B4B');
    } else {
      barGrad.addColorStop(0.0, '#EF4444'); // Crimson peak
      barGrad.addColorStop(0.18, '#FF9800'); // Amber warm
      barGrad.addColorStop(0.42, '#10B981'); // Emerald body
      barGrad.addColorStop(1.0, '#065F46'); // Deep emerald floor
    }

    // Draw 60 frequency bars
    if (renderMode === 'BARS' || renderMode === 'HYBRID') {
      for (let i = 0; i < RTA_BAND_COUNT; i++) {
        const val = smoothedRef.current[i];
        if (val <= 0.25) continue;
        const barH = Math.max(1.5, (val / 100) * plotH);
        const x = padL + i * stepW + barGap * 0.5;
        const y = padT + plotH - barH;

        ctx.fillStyle = barGrad;
        ctx.globalAlpha = renderMode === 'HYBRID' ? 0.82 + subEnergy * 0.14 : 0.95;
        ctx.fillRect(x, y, barW, barH);

        // Crisp illuminated cap
        if (val > 4) {
          ctx.fillStyle =
            colorTheme === 'EDM BEAT'
              ? subEnergy > 0.6
                ? '#FEF08A'
                : '#F5D0FE'
              : colorTheme === 'CAR BASS'
              ? val > 78
                ? '#FDBA74'
                : '#7DD3FC'
              : val > 84
              ? '#FCA5A5'
              : val > 62
              ? '#FCD34D'
              : '#6EE7B7';
          ctx.globalAlpha = 0.95;
          ctx.fillRect(x, y, barW, 1.5);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Draw smooth RTA envelope curve
    if (renderMode === 'CURVE' || renderMode === 'HYBRID') {
      ctx.beginPath();
      for (let i = 0; i < RTA_BAND_COUNT; i++) {
        const val = smoothedRef.current[i];
        const x = padL + (i + 0.5) * stepW;
        const y = padT + plotH - (val / 100) * plotH;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          const prevX = padL + (i - 0.5) * stepW;
          const prevY = padT + plotH - (smoothedRef.current[i - 1] / 100) * plotH;
          const midX = (prevX + x) * 0.5;
          ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + y) * 0.5);
        }
      }
      const lastX = padL + (RTA_BAND_COUNT - 0.5) * stepW;
      const lastY = padT + plotH - (smoothedRef.current[RTA_BAND_COUNT - 1] / 100) * plotH;
      ctx.lineTo(lastX, lastY);

      if (renderMode === 'CURVE') {
        ctx.save();
        ctx.lineTo(padL + plotW, padT + plotH);
        ctx.lineTo(padL, padT + plotH);
        ctx.closePath();
        const curveFill = ctx.createLinearGradient(0, padT, 0, padT + plotH);
        curveFill.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
        curveFill.addColorStop(1, 'rgba(16, 185, 129, 0.04)');
        ctx.fillStyle = curveFill;
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = renderMode === 'CURVE' ? 2 : 1.35;
      ctx.stroke();
    }

    // Draw continuous peak-hold decay line + subtle area trace + per-band caps
    if (peakHoldEnabled) {
      // Translucent peak envelope under-fill
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < RTA_BAND_COUNT; i++) {
        const pVal = peakHoldRef.current[i];
        const x = padL + (i + 0.5) * stepW;
        const y = Math.max(padT, padT + plotH - (pVal / 100) * plotH);
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.lineTo(padL + (RTA_BAND_COUNT - 0.5) * stepW, padT + plotH);
      ctx.lineTo(padL + 0.5 * stepW, padT + plotH);
      ctx.closePath();
      const peakAreaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      peakAreaGrad.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
      peakAreaGrad.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
      ctx.fillStyle = peakAreaGrad;
      ctx.fill();
      ctx.restore();

      // Continuous glowing peak-hold decay line across all 60 center frequencies
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < RTA_BAND_COUNT; i++) {
        const pVal = peakHoldRef.current[i];
        const x = padL + (i + 0.5) * stepW;
        const y = Math.max(padT, padT + plotH - (pVal / 100) * plotH);
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = peakDecayDbPerSec === 0 ? '#FDE047' : '#FF9800';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = peakDecayDbPerSec === 0 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(255, 152, 0, 0.6)';
      ctx.shadowBlur = 4;
      ctx.stroke();
      ctx.restore();

      // Crisp per-band peak-hold tick caps
      for (let i = 0; i < RTA_BAND_COUNT; i++) {
        const pVal = peakHoldRef.current[i];
        if (pVal < 3) continue;
        const x = padL + i * stepW + barGap * 0.5;
        const y = padT + plotH - (pVal / 100) * plotH;
        ctx.fillStyle = pVal > 84 ? '#EF4444' : pVal > 62 ? '#FBBF24' : '#FEF3C7';
        ctx.fillRect(x, Math.max(padT, y - 1.25), barW, 1.5);
      }
    }

    // Interactive inspect crosshair
    if (hoverBandIdx !== null && hoverBandIdx >= 0 && hoverBandIdx < RTA_BAND_COUNT) {
      const cx = padL + (hoverBandIdx + 0.5) * stepW;
      const val = smoothedRef.current[hoverBandIdx];
      const cy = padT + plotH - (val / 100) * plotH;

      ctx.strokeStyle = 'rgba(255, 152, 0, 0.75)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#FF9800';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }, [bands, renderMode, colorTheme, peakHoldEnabled, peakDecayDbPerSec, hoverBandIdx, expanded, speed]);

  const handlePointerInspect = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const padL = 28;
    const padR = 8;
    const plotW = Math.max(10, rect.width - padL - padR);
    const localX = e.clientX - rect.left - padL;
    if (localX < 0 || localX > plotW) {
      setHoverBandIdx(null);
      return;
    }
    const idx = Math.max(0, Math.min(RTA_BAND_COUNT - 1, Math.floor((localX / plotW) * RTA_BAND_COUNT)));
    setHoverBandIdx(idx);
  }, []);

  const inspectBand = RTA_60_BANDS[hoverBandIdx !== null ? hoverBandIdx : dominantIdx];
  const isOverlay = variant === 'overlay';

  const containerSurfaceClass = isOverlay
    ? ghostMode
      ? 'bg-[#070A0F]/68 backdrop-blur-sm border-cyan-500/45 shadow-2xl'
      : 'bg-[#070A0F]/94 backdrop-blur-md border-[#2D384D] shadow-[0_14px_34px_rgba(0,0,0,0.85)]'
    : 'bg-[#090C10] border-[#1E2432] shadow-inner';

  return (
    <div
      className={`console-spectrum-panel flex flex-col rounded-md border overflow-hidden select-none transition-colors ${containerSurfaceClass} ${
        isOverlay
          ? expanded
            ? 'absolute inset-2 z-20'
            : 'absolute top-1 left-2 right-2 min-h-[126px] max-h-[168px] h-[136px] z-20'
          : 'w-full h-full'
      }`}
    >
      {/* RTA Control & Acoustic Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between px-2 py-1 bg-[#0E131B]/95 border-b border-[#1E2738] gap-x-2 gap-y-1 shrink-0 min-w-0">
        {/* Title & Live Acoustic Telemetry */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-[10px] font-mono-console font-bold text-slate-100 whitespace-nowrap">
              60-BAND RTA SPECTRUM
            </span>
          </div>

          <span className="hidden md:inline text-[9px] font-mono-console text-slate-400 whitespace-nowrap">
            1/6 OCT · 20 Hz–20 kHz · FFT 4096
          </span>

          {/* Dominant or Cursor Inspected Readout */}
          <span className="text-[9px] font-mono-console text-amber-300 tabular-nums whitespace-nowrap">
            {hoverBandIdx !== null ? 'CURSOR' : 'PEAK'}: {inspectBand.label} Hz ·{' '}
            {hoverCurrentDb.toFixed(1)} dB
            {peakHoldEnabled ? ` (MAX ${hoverPeakDb.toFixed(1)} dB)` : ''}
          </span>

          {expanded && (
            <span className="hidden xl:inline text-[9px] font-mono-console text-emerald-400 tabular-nums whitespace-nowrap">
              · L {levels.leftRms.toFixed(1)} / R {levels.rightRms.toFixed(1)} dBFS
            </span>
          )}
        </div>

        {/* Interactive Analyzer Controls */}
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {/* Mic Live Acoustic Monitoring Button */}
          <button
            type="button"
            onClick={onToggleMic}
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border whitespace-nowrap shrink-0 transition-colors ${
              isMicActive
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600'
                : 'bg-[#151A24] text-slate-300 hover:text-white border-[#293246]'
            }`}
            title="Toggle live microphone room acoustic monitoring"
          >
            {isMicActive && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 led-glow-green" />
            )}
            <Mic className="w-2.5 h-2.5" />
            <span>{isMicActive ? 'MIC LIVE' : 'MIC'}</span>
          </button>

          {/* Weighting Curve */}
          <button
            type="button"
            onClick={handleCycleWeighting}
            className="px-2 py-0.5 text-[9px] font-mono-console font-bold rounded bg-[#151A24] hover:bg-[#1E2534] text-cyan-300 border border-[#293246] whitespace-nowrap shrink-0 transition-colors"
            title="Cycle acoustic frequency weighting (Flat / A-Weighted / C-Weighted)"
          >
            {weighting}
          </button>

          {/* Ballistics Speed */}
          <button
            type="button"
            onClick={handleCycleSpeed}
            className="px-2 py-0.5 text-[9px] font-mono-console font-bold rounded bg-[#151A24] hover:bg-[#1E2534] text-slate-200 border border-[#293246] whitespace-nowrap shrink-0 transition-colors"
            title="Cycle analyzer decay speed (FAST / MED / SLOW)"
          >
            {speed}
          </button>

          {/* Render Mode */}
          <button
            type="button"
            onClick={handleCycleRenderMode}
            className="px-2 py-0.5 text-[9px] font-mono-console font-bold rounded bg-[#151A24] hover:bg-[#1E2534] text-amber-300 border border-[#293246] whitespace-nowrap shrink-0 transition-colors"
            title="Cycle spectrum render style (HYBRID / BARS / CURVE)"
          >
            {renderMode}
          </button>

          {/* Beat-Synced Color Theme */}
          <button
            type="button"
            onClick={handleCycleColorTheme}
            className="px-2 py-0.5 text-[9px] font-mono-console font-bold rounded bg-[#151A24] hover:bg-[#1E2534] text-fuchsia-300 border border-[#293246] whitespace-nowrap shrink-0 transition-colors"
            title="Cycle RTA color theme (EDM BEAT / CAR BASS / STUDIO)"
          >
            {colorTheme}
          </button>

          {/* Peak Hold Line Toggle + Adjustable Decay Speed Control + Reset */}
          <div className="flex items-center gap-1 bg-[#10151E] px-1 py-0.5 rounded border border-[#242E42] shrink-0">
            <button
              type="button"
              onClick={() => setPeakHoldEnabled((prev) => !prev)}
              className={`px-1.5 py-0.5 text-[9px] font-mono-console font-bold rounded border whitespace-nowrap shrink-0 transition-colors ${
                peakHoldEnabled
                  ? 'bg-[#251D11] text-amber-300 border-amber-600/70'
                  : 'bg-[#151A24] text-slate-400 border-[#293246]'
              }`}
              title="Toggle peak-hold decay line"
            >
              PEAK LINE
            </button>

            {peakHoldEnabled && (
              <>
                <button
                  type="button"
                  onClick={handleCyclePeakDecayPreset}
                  className="px-1.5 py-0.5 text-[8.5px] font-mono-console font-bold text-amber-200 hover:text-white bg-[#171D28] border border-[#2A354A] rounded tabular-nums whitespace-nowrap shrink-0 transition-colors"
                  title="Tap to step peak decay presets (6 / 14 / 28 / 48 dB/s / HOLD)"
                >
                  {peakDecayDbPerSec === 0 ? 'DECAY HOLD' : `${peakDecayDbPerSec} dB/s`}
                </button>
                <input
                  type="range"
                  min={0}
                  max={48}
                  step={2}
                  value={peakDecayDbPerSec}
                  onChange={(e) => handleChangePeakDecay(Number(e.target.value))}
                  aria-label="Peak-hold decay speed in dB per second"
                  title={`Adjust peak-hold decay speed: ${peakDecayDbPerSec === 0 ? 'Infinite Hold' : `${peakDecayDbPerSec} dB/s`}`}
                  className="w-14 sm:w-20 h-1.5 accent-amber-400 cursor-pointer shrink-0"
                />
                <button
                  type="button"
                  onClick={handleClearPeaks}
                  className="p-0.5 text-slate-300 hover:text-white bg-[#151A24] hover:bg-[#1E2534] border border-[#293246] rounded shrink-0 transition-colors"
                  title="Reset peak-hold decay line"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              </>
            )}
          </div>

          {/* Overlay-specific controls: Scrim transparency, Expand, Close */}
          {isOverlay && (
            <>
              <button
                type="button"
                onClick={() => setGhostMode((prev) => !prev)}
                className={`p-1 rounded border shrink-0 transition-colors ${
                  ghostMode
                    ? 'bg-[#13242E] text-cyan-300 border-cyan-500/60'
                    : 'bg-[#151A24] text-slate-300 hover:text-white border-[#293246]'
                }`}
                title="Toggle semi-transparent scrim overlay"
              >
                <Eye className="w-3 h-3" />
              </button>

              {onToggleExpand && (
                <button
                  type="button"
                  onClick={onToggleExpand}
                  className="px-1.5 py-0.5 text-[9px] font-mono-console font-bold rounded bg-[#151A24] hover:bg-[#1E2534] text-slate-200 border border-[#293246] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  title={expanded ? 'Dock RTA overlay to upper master rack' : 'Expand RTA overlay over full master view'}
                >
                  {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                  <span className="hidden sm:inline">{expanded ? 'DOCK' : 'EXPAND'}</span>
                </button>
              )}

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1 text-slate-400 hover:text-red-300 bg-[#151A24] hover:bg-[#2A161A] border border-[#293246] rounded shrink-0 transition-colors"
                  title="Hide 60-Band RTA Overlay"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* High-Resolution Canvas Viewport */}
      <div className="relative flex-1 min-h-0 w-full">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerInspect}
          onPointerDown={handlePointerInspect}
          onPointerLeave={() => setHoverBandIdx(null)}
          className="w-full h-full block cursor-crosshair touch-none"
        />

        {/* Quick Live Status Caption when audio signal is idle */}
        {dominantPct < 8 && !isMicActive && (
          <div className="pointer-events-none absolute right-3 top-2 text-[8.5px] font-mono-console text-slate-400">
            LIVE MONITORING READY · TAP MIC OR PLAY AUDIO
          </div>
        )}
      </div>
    </div>
  );
});

Rta60Overlay.displayName = 'Rta60Overlay';
