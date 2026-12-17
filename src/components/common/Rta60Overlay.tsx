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
import { AudioLevels, RtaColorPaletteId, RtaVisualStyleId } from '../../types/dsp';
import { TranslationDictionary } from '../../i18n/translations';
import {
  Activity,
  Eye,
  Maximize2,
  Minimize2,
  Mic,
  Palette,
  RotateCcw,
  X
} from 'lucide-react';

interface Rta60OverlayProps {
  t?: TranslationDictionary;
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

interface PaletteDef {
  id: RtaColorPaletteId;
  stops: [string, string, string, string]; // top -> high -> mid -> base
  capHot: string;
  capNormal: string;
  curveStroke: string;
  curveFillTop: string;
  swatchColors: string[];
}

const PALETTES: PaletteDef[] = [
  {
    id: 'CLASSIC',
    stops: ['#EF4444', '#F59E0B', '#10B981', '#065F46'],
    capHot: '#FCA5A5',
    capNormal: '#6EE7B7',
    curveStroke: '#34D399',
    curveFillTop: 'rgba(16, 185, 129, 0.32)',
    swatchColors: ['#10B981', '#34D399', '#84CC16', '#FACC15', '#F97316', '#EF4444']
  },
  {
    id: 'ICE',
    stops: ['#F8FAFC', '#7DD3FC', '#0284C7', '#082F49'],
    capHot: '#FFFFFF',
    capNormal: '#BAE6FD',
    curveStroke: '#38BDF8',
    curveFillTop: 'rgba(56, 189, 248, 0.34)',
    swatchColors: ['#0369A1', '#0284C7', '#0EA5E9', '#38BDF8', '#7DD3FC', '#E0F2FE']
  },
  {
    id: 'EMBER',
    stops: ['#FEF08A', '#FB923C', '#EA580C', '#450A0A'],
    capHot: '#FEF9C3',
    capNormal: '#FDBA74',
    curveStroke: '#FB923C',
    curveFillTop: 'rgba(251, 146, 60, 0.32)',
    swatchColors: ['#7F1D1D', '#B91C1C', '#DC2626', '#EA580C', '#F97316', '#FACC15']
  },
  {
    id: 'AURORA',
    stops: ['#A7F3D0', '#2DD4BF', '#0EA5E9', '#1E1B4B'],
    capHot: '#ECFDF5',
    capNormal: '#5EEAD4',
    curveStroke: '#2DD4BF',
    curveFillTop: 'rgba(45, 212, 191, 0.30)',
    swatchColors: ['#312E81', '#0284C7', '#0D9488', '#14B8A6', '#34D399', '#A7F3D0']
  },
  {
    id: 'VIOLET',
    stops: ['#F5D0FE', '#E879F9', '#9333EA', '#2E1065'],
    capHot: '#FAE8FF',
    capNormal: '#F0ABFC',
    curveStroke: '#E879F9',
    curveFillTop: 'rgba(232, 121, 249, 0.32)',
    swatchColors: ['#3B0764', '#6B21A8', '#9333EA', '#C026D3', '#E879F9', '#F5D0FE']
  },
  {
    id: 'AMBER',
    stops: ['#FEF3C7', '#FBBF24', '#D97706', '#451A03'],
    capHot: '#FFFBEB',
    capNormal: '#FDE68A',
    curveStroke: '#FBBF24',
    curveFillTop: 'rgba(251, 191, 36, 0.32)',
    swatchColors: ['#78350F', '#92400E', '#B45309', '#D97706', '#F59E0B', '#FDE047']
  },
  {
    id: 'NEON',
    stops: ['#FACC15', '#EC4899', '#22D3EE', '#1E1B4B'],
    capHot: '#FEF08A',
    capNormal: '#67E8F9',
    curveStroke: '#22D3EE',
    curveFillTop: 'rgba(34, 211, 238, 0.34)',
    swatchColors: ['#06B6D4', '#3B82F6', '#A855F7', '#EC4899', '#F43F5E', '#A3E635']
  },
  {
    id: 'FIRE',
    stops: ['#FEF08A', '#F97316', '#DC2626', '#2B0909'],
    capHot: '#FFFFFF',
    capNormal: '#FDE047',
    curveStroke: '#F97316',
    curveFillTop: 'rgba(249, 115, 22, 0.35)',
    swatchColors: ['#450A0A', '#991B1B', '#DC2626', '#EF4444', '#F97316', '#FDE047']
  },
  {
    id: 'SILVER',
    stops: ['#FFFFFF', '#CBD5E1', '#64748B', '#1E293B'],
    capHot: '#FFFFFF',
    capNormal: '#E2E8F0',
    curveStroke: '#E2E8F0',
    curveFillTop: 'rgba(226, 232, 240, 0.25)',
    swatchColors: ['#1E293B', '#334155', '#475569', '#64748B', '#94A3B8', '#E2E8F0']
  },
  {
    id: 'PRISM',
    stops: ['#F43F5E', '#FACC15', '#22D3EE', '#3B0764'],
    capHot: '#FFFFFF',
    capNormal: '#A5F3FC',
    curveStroke: '#FDE047',
    curveFillTop: 'rgba(250, 204, 21, 0.26)',
    swatchColors: ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#06B6D4', '#A855F7']
  }
];

const VISUAL_STYLES: RtaVisualStyleId[] = ['LENS', 'DOT', 'SLIT', 'TWIN'];

function pctToDb(pct: number): number {
  if (pct <= 0.5) return -84;
  return -84 + (pct / 100) * 84;
}

const PALETTE_STORAGE_KEY = 'mixer360_rta_palette';
const VISUAL_STYLE_STORAGE_KEY = 'mixer360_rta_visual_style';

export const Rta60Overlay: React.FC<Rta60OverlayProps> = React.memo(({
  t,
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
  const [paletteId, setPaletteId] = useState<RtaColorPaletteId>(() => {
    const saved = localStorage.getItem(PALETTE_STORAGE_KEY) as RtaColorPaletteId | null;
    return saved && PALETTES.some((p) => p.id === saved) ? saved : 'CLASSIC';
  });
  const [visualStyle, setVisualStyle] = useState<RtaVisualStyleId>(() => {
    const saved = localStorage.getItem(VISUAL_STYLE_STORAGE_KEY) as RtaVisualStyleId | null;
    return saved && VISUAL_STYLES.includes(saved) ? saved : 'LENS';
  });
  const [styleModalOpen, setStyleModalOpen] = useState<boolean>(false);

  const [peakHoldEnabled, setPeakHoldEnabled] = useState<boolean>(true);
  const [peakDecayDbPerSec, setPeakDecayDbPerSec] = useState<number>(() => {
    const saved = localStorage.getItem('mixer360_rta_peak_decay');
    const parsed = saved !== null ? Number(saved) : NaN;
    return Number.isFinite(parsed) ? Math.max(0, Math.min(48, parsed)) : 14;
  });
  const [ghostMode, setGhostMode] = useState<boolean>(false);
  const [hoverBandIdx, setHoverBandIdx] = useState<number | null>(null);

  const activePalette = useMemo(
    () => PALETTES.find((p) => p.id === paletteId) || PALETTES[0],
    [paletteId]
  );

  const handleSelectPalette = (id: RtaColorPaletteId) => {
    setPaletteId(id);
    localStorage.setItem(PALETTE_STORAGE_KEY, id);
  };

  const handleSelectVisualStyle = (style: RtaVisualStyleId) => {
    setVisualStyle(style);
    localStorage.setItem(VISUAL_STYLE_STORAGE_KEY, style);
  };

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

  // Close RTA style modal on Escape key cleanly
  useEffect(() => {
    if (!styleModalOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStyleModalOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [styleModalOpen]);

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

  const handleClearPeaks = () => {
    peakHoldRef.current.fill(0);
    peakCaptureTimeRef.current.fill(0);
  };

  // High-DPI Canvas rendering for crisp 60-band spectrum graphics with 10 palettes & 4 bar styles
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

    // Compute live low-end sub energy from genuine audio signal only
    let subBassSum = 0;
    for (let i = 0; i < 12; i++) {
      subBassSum += smoothedRef.current[i];
    }
    const subEnergy = Math.max(0, Math.min(1, subBassSum / 12 / 72));

    const barGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    barGrad.addColorStop(0.0, activePalette.stops[0]);
    barGrad.addColorStop(0.24, activePalette.stops[1]);
    barGrad.addColorStop(0.55, activePalette.stops[2]);
    barGrad.addColorStop(1.0, activePalette.stops[3]);

    const getBarFillStyle = (bandIdx: number): string | CanvasGradient => {
      if (paletteId === 'PRISM') {
        const hue = Math.round((bandIdx / RTA_BAND_COUNT) * 300);
        return `hsl(${hue}, 90%, 58%)`;
      }
      return barGrad;
    };

    // Draw 60 frequency bars styled by LENS / DOT / SLIT / TWIN
    if (renderMode === 'BARS' || renderMode === 'HYBRID') {
      const centerY = padT + plotH * 0.5;
      for (let i = 0; i < RTA_BAND_COUNT; i++) {
        const val = smoothedRef.current[i];
        if (val <= 0.25) continue;
        const barH = Math.max(1.5, (val / 100) * plotH);
        const x = padL + i * stepW + barGap * 0.5;
        const fillStyle = getBarFillStyle(i);

        ctx.globalAlpha = renderMode === 'HYBRID' ? 0.86 + subEnergy * 0.12 : 0.96;

        if (visualStyle === 'DOT') {
          const dotRadius = Math.max(1.3, Math.min(barW * 0.48, 3.2));
          const pitch = Math.max(4.5, dotRadius * 2.5);
          const steps = Math.max(1, Math.floor(barH / pitch));
          ctx.fillStyle = fillStyle;
          for (let s = 0; s < steps; s++) {
            const cy = padT + plotH - (s * pitch + dotRadius + 1);
            if (cy < padT) break;
            ctx.beginPath();
            ctx.arc(x + barW * 0.5, cy, dotRadius, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (visualStyle === 'SLIT') {
          const segH = 2.6;
          const segGap = 1.8;
          const pitch = segH + segGap;
          const steps = Math.max(1, Math.floor(barH / pitch));
          ctx.fillStyle = fillStyle;
          for (let s = 0; s < steps; s++) {
            const sy = padT + plotH - (s + 1) * pitch + segGap * 0.5;
            if (sy < padT) break;
            ctx.fillRect(x, sy, barW, segH);
          }
        } else if (visualStyle === 'TWIN') {
          const halfH = Math.max(1.5, barH * 0.5);
          ctx.fillStyle = fillStyle;
          ctx.fillRect(x, centerY - halfH, barW, halfH);
          ctx.globalAlpha = (renderMode === 'HYBRID' ? 0.86 : 0.95) * 0.72;
          ctx.fillRect(x, centerY + 0.5, barW, halfH);
        } else {
          // LENS (glowing bevel bar with luminous top cap)
          const y = padT + plotH - barH;
          ctx.fillStyle = fillStyle;
          ctx.fillRect(x, y, barW, barH);
          // Subtle glass lens inner highlight strip
          if (barW >= 3 && barH >= 4) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.fillRect(x + 0.5, y, Math.max(1, barW * 0.28), barH);
          }
          if (val > 4) {
            ctx.fillStyle = val > 78 ? activePalette.capHot : activePalette.capNormal;
            ctx.globalAlpha = 0.95;
            ctx.fillRect(x, y, barW, 1.8);
          }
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
        curveFill.addColorStop(0, activePalette.curveFillTop);
        curveFill.addColorStop(1, 'rgba(15, 23, 42, 0.04)');
        ctx.fillStyle = curveFill;
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = activePalette.curveStroke;
      ctx.lineWidth = renderMode === 'CURVE' ? 2 : 1.35;
      ctx.stroke();
    }

    // Draw continuous peak-hold decay line + subtle area trace + per-band caps
    if (peakHoldEnabled) {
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
  }, [bands, renderMode, activePalette, paletteId, visualStyle, peakHoldEnabled, peakDecayDbPerSec, hoverBandIdx, expanded, speed]);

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

          {/* RTA STYLE Picker Trigger (10 Palettes + 4 Styles) */}
          <button
            type="button"
            onClick={() => setStyleModalOpen(true)}
            className="px-2 py-0.5 text-[9px] font-mono-console font-bold rounded bg-[#102029] hover:bg-[#16303D] text-cyan-200 border border-cyan-500/70 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors shadow-[0_0_8px_rgba(34,211,238,0.2)] cursor-pointer"
            title={t?.rtaStyle.modalTitle || 'RTA Style & Color Palette'}
          >
            <Palette className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
            <span>{t?.rtaStyle.button || 'RTA STYLE'}</span>
            <span className="text-[8px] text-amber-300">
              ({paletteId} · {visualStyle})
            </span>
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

      {/* Hardware RTA Style & Color Palette Picker Modal */}
      {styleModalOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setStyleModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-[#3B4861] bg-[#121721] shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-3 sm:p-4 flex flex-col gap-3 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#232D3F]">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-cyan-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-ui-i18n font-bold text-slate-100">
                  {t?.rtaStyle.modalTitle || 'รูปแบบ & สีสันกราฟ RTA 60 แบนด์'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStyleModalOpen(false)}
                className="p-1 rounded bg-[#1A2130] text-slate-400 hover:text-white border border-[#2D384D] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 10 Color Palettes (2 rows x 5 cols) */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-ui-i18n font-bold text-slate-400 uppercase tracking-wider">
                {t?.rtaStyle.palettesTitle || 'ชุดสีกราฟ (10 โทนสี)'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {PALETTES.map((p) => {
                  const isSelected = paletteId === p.id;
                  const heights = [42, 68, 86, 60, 78, 92, 54, 72, 48, 64];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPalette(p.id)}
                      className={`flex flex-col items-center p-2 rounded-lg border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#172636] border-cyan-400 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                          : 'bg-[#0B0F17] border-[#253042] hover:border-[#3E506E]'
                      }`}
                    >
                      {/* Miniature Live Swatch Preview Bars */}
                      <div className="w-full h-9 bg-[#070A0F] rounded border border-[#1E2736] px-1.5 py-1 flex items-end justify-between gap-[2px] mb-1.5">
                        {heights.map((bh, idx) => {
                          const color =
                            p.id === 'PRISM'
                              ? p.swatchColors[idx % p.swatchColors.length]
                              : `linear-gradient(to top, ${p.stops[3]}, ${p.stops[2]}, ${p.stops[1]}, ${p.stops[0]})`;
                          return (
                            <span
                              key={idx}
                              className="flex-1 rounded-t-[1px]"
                              style={{
                                height: `${bh}%`,
                                background: color
                              }}
                            />
                          );
                        })}
                      </div>
                      <span
                        className={`text-[10px] font-mono-console font-bold tracking-wider ${
                          isSelected ? 'text-cyan-300' : 'text-slate-300'
                        }`}
                      >
                        {p.id}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Render Styles: LENS, DOT, SLIT, TWIN */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-ui-i18n font-bold text-slate-400 uppercase tracking-wider">
                {t?.rtaStyle.stylesTitle || 'สไตล์แท่งความถี่ (4 รูปแบบ)'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VISUAL_STYLES.map((st) => {
                  const isSelected = visualStyle === st;
                  const sampleHeights = [55, 80, 92, 68, 84, 52, 74, 44];
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleSelectVisualStyle(st)}
                      className={`flex flex-col items-center p-2 rounded-lg border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#1D2534] border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                          : 'bg-[#0B0F17] border-[#253042] hover:border-[#3E506E]'
                      }`}
                    >
                      <div className="w-full h-9 bg-[#070A0F] rounded border border-[#1E2736] px-2 py-1 flex items-center justify-between gap-1 mb-1.5 overflow-hidden">
                        {st === 'DOT' &&
                          sampleHeights.map((bh, idx) => (
                            <div key={idx} className="flex-1 h-full flex flex-col justify-end items-center gap-[2px]">
                              {Array.from({ length: Math.max(2, Math.round(bh / 25)) }, (_, k) => (
                                <span
                                  key={k}
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: activePalette.stops[k === 0 ? 0 : 1] }}
                                />
                              ))}
                            </div>
                          ))}
                        {st === 'SLIT' &&
                          sampleHeights.map((bh, idx) => (
                            <div key={idx} className="flex-1 h-full flex flex-col justify-end gap-[2px]">
                              {Array.from({ length: Math.max(2, Math.round(bh / 22)) }, (_, k) => (
                                <span
                                  key={k}
                                  className="w-full h-[3px] rounded-[0.5px]"
                                  style={{ backgroundColor: activePalette.stops[k === 0 ? 0 : 2] }}
                                />
                              ))}
                            </div>
                          ))}
                        {st === 'TWIN' &&
                          sampleHeights.map((bh, idx) => (
                            <div key={idx} className="flex-1 h-full flex flex-col items-center justify-center">
                              <span
                                className="w-full rounded-[1px]"
                                style={{
                                  height: `${bh * 0.8}%`,
                                  background: `linear-gradient(to bottom, ${activePalette.stops[0]}, ${activePalette.stops[2]}, ${activePalette.stops[0]})`
                                }}
                              />
                            </div>
                          ))}
                        {st === 'LENS' &&
                          sampleHeights.map((bh, idx) => (
                            <div key={idx} className="flex-1 h-full flex items-end">
                              <span
                                className="w-full rounded-t-[1px] border-t border-white/60"
                                style={{
                                  height: `${bh}%`,
                                  background: `linear-gradient(to top, ${activePalette.stops[3]}, ${activePalette.stops[1]}, ${activePalette.stops[0]})`
                                }}
                              />
                            </div>
                          ))}
                      </div>
                      <span
                        className={`text-[10px] font-mono-console font-bold tracking-wider ${
                          isSelected ? 'text-amber-300' : 'text-slate-300'
                        }`}
                      >
                        {st}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer Confirm Button */}
            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                onClick={() => setStyleModalOpen(false)}
                className="px-5 py-1.5 rounded-md bg-gradient-to-b from-[#FF6D33] to-[#E64A19] hover:brightness-110 text-white text-xs font-ui-i18n font-bold border border-orange-300/40 shadow-md cursor-pointer"
              >
                {t?.rtaStyle.confirm || 'ตกลง'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

Rta60Overlay.displayName = 'Rta60Overlay';
