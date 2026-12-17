import React, { useMemo, useState } from 'react';
import { BandMode, AudioLevels } from '../../types/dsp';
import { FREQ_LABELS_30, ISO_FREQUENCIES_30 } from '../../services/audioDspEngine';
import { VerticalFader } from '../common/VerticalFader';
import { LedStripMeter } from '../common/LedStripMeter';
import { HardwareVerticalSlider } from '../common/HardwareVerticalSlider';
import { TranslationDictionary } from '../../i18n/translations';
import { RotateCcw } from 'lucide-react';

interface Eq30ViewProps {
  t: TranslationDictionary;
  bandsL: number[];
  bandsR: number[];
  lVol: number;
  rVol: number;
  linkLR: boolean;
  levels: AudioLevels;
  fftData: Uint8Array<ArrayBuffer> | null;
  masterDspOn: boolean;
  ledBarEnabled: boolean;
  idlePhase: number;
  bandMode?: BandMode;
  fineTune?: boolean;
  onChangeBandMode?: (mode: BandMode) => void;
  onToggleFineTune?: () => void;
  onBandChange: (channel: 'L' | 'R' | 'BOTH', index: number, value: number) => void;
  onBatchBandChange?: (channel: 'L' | 'R' | 'BOTH', updates: Array<{ index: number; value: number }>) => void;
  onVolumeChange: (channel: 'L' | 'R', value: number) => void;
  onToggleLinkLR: () => void;
  onToggleLedBar: () => void;
  onResetBands: () => void;
}

interface VirtualEqBand {
  key: string;
  freqHz: number;
  label: string;
  isoIndex: number | null; // direct index for <=30 discrete modes
  lowIdx: number;
  highIdx: number;
  frac: number;
}

const LOG_MIN_ISO = Math.log10(ISO_FREQUENCIES_30[0]);
const LOG_MAX_ISO = Math.log10(ISO_FREQUENCIES_30[ISO_FREQUENCIES_30.length - 1]);

function formatEqFreqLabel(hz: number): string {
  if (hz >= 1000) {
    const k = hz / 1000;
    return Number.isInteger(k) ? `${k}kHz` : `${k.toFixed(1)}k`;
  }
  return hz >= 100 ? `${Math.round(hz)}Hz` : `${Math.round(hz * 10) / 10}`;
}

function buildVirtualBands(mode: BandMode): VirtualEqBand[] {
  const mapDiscrete = (indices: number[]): VirtualEqBand[] =>
    indices.map((idx) => ({
      key: `iso-${idx}`,
      freqHz: ISO_FREQUENCIES_30[idx],
      label: FREQ_LABELS_30[idx],
      isoIndex: idx,
      lowIdx: idx,
      highIdx: idx,
      frac: 0
    }));

  if (mode === 'EQ 5') return mapDiscrete([3, 10, 16, 22, 28]);
  if (mode === 'EQ 10') return mapDiscrete([1, 4, 7, 10, 13, 16, 19, 22, 25, 28]);
  if (mode === 'EQ 15') return mapDiscrete(Array.from({ length: 15 }, (_, i) => i * 2));
  if (mode === 'EQ 30') return mapDiscrete(Array.from({ length: 30 }, (_, i) => i));

  const targetCount =
    mode === 'EQ 31'
      ? 31
      : mode === 'EQ 35'
      ? 35
      : mode === 'EQ 45'
      ? 45
      : mode === 'EQ 60'
      ? 60
      : 100;

  const list: VirtualEqBand[] = [];
  for (let i = 0; i < targetCount; i++) {
    const norm = targetCount <= 1 ? 0 : i / (targetCount - 1);
    const freqHz = Math.pow(10, LOG_MIN_ISO + norm * (LOG_MAX_ISO - LOG_MIN_ISO));
    const exactIsoFloat = norm * (ISO_FREQUENCIES_30.length - 1);
    const lowIdx = Math.max(0, Math.min(ISO_FREQUENCIES_30.length - 1, Math.floor(exactIsoFloat)));
    const highIdx = Math.max(0, Math.min(ISO_FREQUENCIES_30.length - 1, Math.ceil(exactIsoFloat)));
    const frac = exactIsoFloat - lowIdx;

    list.push({
      key: `${mode}-${i}`,
      freqHz,
      label: formatEqFreqLabel(freqHz),
      isoIndex: Math.abs(frac) < 0.001 ? lowIdx : null,
      lowIdx,
      highIdx,
      frac
    });
  }
  return list;
}

export const Eq30View: React.FC<Eq30ViewProps> = ({
  t,
  bandsL,
  bandsR,
  lVol,
  rVol,
  linkLR,
  levels,
  fftData,
  ledBarEnabled,
  bandMode: controlledBandMode,
  fineTune: controlledFineTune,
  onChangeBandMode,
  onToggleFineTune,
  onBandChange,
  onBatchBandChange,
  onVolumeChange,
  onToggleLinkLR,
  onToggleLedBar,
  onResetBands
}) => {
  const [localBandMode, setLocalBandMode] = useState<BandMode>('EQ 30');
  const [localFineTune, setLocalFineTune] = useState<boolean>(false);

  const bandMode = controlledBandMode ?? localBandMode;
  const fineTune = controlledFineTune ?? localFineTune;

  const handleSetBandMode = (mode: BandMode) => {
    if (onChangeBandMode) {
      onChangeBandMode(mode);
    } else {
      setLocalBandMode(mode);
    }
  };

  const handleToggleFineTune = () => {
    if (onToggleFineTune) {
      onToggleFineTune();
    } else {
      setLocalFineTune((prev) => !prev);
    }
  };

  // All discrete & high-density sub-band modes up to EQ 100
  const modes: BandMode[] = ['EQ 5', 'EQ 10', 'EQ 15', 'EQ 30', 'EQ 31', 'EQ 35', 'EQ 45', 'EQ 60', 'EQ 100'];

  const virtualBands = useMemo(() => buildVirtualBands(bandMode), [bandMode]);
  const step = fineTune ? 0.1 : 0.5;

  const applyVirtualSliderChange = (channel: 'L' | 'R', vBand: VirtualEqBand, nextVal: number) => {
    const targetChan: 'L' | 'R' | 'BOTH' = linkLR ? 'BOTH' : channel;
    if (vBand.isoIndex !== null) {
      onBandChange(targetChan, vBand.isoIndex, nextVal);
      return;
    }

    const srcBands = channel === 'L' ? bandsL : bandsR;
    const lowCurrent = srcBands[vBand.lowIdx] ?? 0;
    const highCurrent = srcBands[vBand.highIdx] ?? 0;
    const currentInterp = lowCurrent * (1 - vBand.frac) + highCurrent * vBand.frac;
    const delta = nextVal - currentInterp;

    const wLow = 1 - vBand.frac;
    const wHigh = vBand.frac;
    const nextLow = Math.max(-12, Math.min(12, Number((lowCurrent + delta * wLow).toFixed(2))));
    const nextHigh = Math.max(-12, Math.min(12, Number((highCurrent + delta * wHigh).toFixed(2))));

    if (onBatchBandChange) {
      const updates =
        vBand.lowIdx === vBand.highIdx
          ? [{ index: vBand.lowIdx, value: nextLow }]
          : [
              { index: vBand.lowIdx, value: nextLow },
              { index: vBand.highIdx, value: nextHigh }
            ];
      onBatchBandChange(targetChan, updates);
    } else {
      onBandChange(targetChan, vBand.lowIdx, nextLow);
      if (vBand.highIdx !== vBand.lowIdx) {
        onBandChange(targetChan, vBand.highIdx, nextHigh);
      }
    }
  };

  const renderChannelRow = (channel: 'L' | 'R') => {
    const isLeft = channel === 'L';
    const bands = isLeft ? bandsL : bandsR;
    const needle = isLeft ? levels.leftVuNeedle : levels.rightVuNeedle;
    const compactWidth = virtualBands.length >= 60;

    return (
      <div
        className={`flex-1 min-h-0 flex flex-col min-w-max pr-2 ${
          isLeft ? 'pb-1.5 border-b border-[#181D26]' : 'pt-1'
        }`}
      >
        <div className="shrink-0 flex items-center gap-1.5 mb-1 px-1">
          <span
            className={`w-2 h-2 rounded-full ${
              isLeft ? 'bg-emerald-400 led-glow-green' : 'bg-amber-400 led-glow-amber'
            }`}
          />
          <span
            className={`text-[10px] font-ui-i18n font-bold leading-none ${
              isLeft ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {isLeft ? t.eq30.leftBandTitle : t.eq30.rightBandTitle} · {bandMode}
          </span>
        </div>

        <div className="flex-1 min-h-0 flex items-stretch gap-1 px-1">
          {/* Left Graphic EQ dB Scale Rail aligned precisely to slider cap center travel */}
          <div className="shrink-0 w-[26px] flex flex-col items-end pr-1 py-1 border border-transparent select-none pointer-events-none">
            <div className="w-full shrink-0 py-[2px] px-0.5 mb-1 border border-transparent invisible">
              <span className="text-[8px] font-mono-console leading-none block">0</span>
            </div>
            <div className="flex-1 min-h-[60px] w-full flex flex-col items-end justify-between py-[9px] text-[7px] font-mono-console leading-none text-slate-400 tabular-nums">
              <span>+12</span>
              <span>+6</span>
              <span className="text-amber-300 font-bold">0</span>
              <span>-6</span>
              <span>-12</span>
            </div>
            <span className="shrink-0 text-[8px] font-mono-console mt-1 leading-none invisible">
              Hz
            </span>
          </div>

          {virtualBands.map((vb) => {
            const val =
              vb.isoIndex !== null
                ? bands[vb.isoIndex] || 0
                : (bands[vb.lowIdx] || 0) * (1 - vb.frac) + (bands[vb.highIdx] || 0) * vb.frac;

            const binNorm = (vb.lowIdx + vb.frac) / 29;
            const binIdx = Math.min(fftData ? fftData.length - 1 : 0, Math.round(binNorm * 180) + 1);
            const fftVal = fftData ? (fftData[binIdx] / 255) * 100 : 0;
            const gainFactor = Math.max(0.4, Math.pow(10, val / 24));
            const bandMeter =
              fftVal > 3 || needle > 3
                ? Math.min(100, Math.max(fftVal, needle * 0.75) * gainFactor)
                : 0;

            return (
              <div
                key={`${channel}-${vb.key}`}
                className={`flex flex-col items-center shrink-0 h-full bg-[#11141B] border border-[#1E232E] hover:border-[#2C3545] rounded px-1 py-1 transition-colors ${
                  compactWidth
                    ? ledBarEnabled
                      ? 'w-[42px]'
                      : 'w-[36px]'
                    : ledBarEnabled
                    ? 'w-[52px]'
                    : 'w-[46px]'
                }`}
              >
                {/* Numeric value readout badge at top */}
                <div className="w-full shrink-0 py-[2px] px-0.5 mb-1 rounded bg-[#090B0E] border border-[#1B212C] text-center shadow-inner">
                  <span
                    className={`text-[8px] font-mono-console leading-none tabular-nums whitespace-nowrap block ${
                      val > 0.05 ? 'text-amber-400 font-bold' : val < -0.05 ? 'text-cyan-400 font-bold' : 'text-slate-300'
                    }`}
                  >
                    {val > 0.05
                      ? `+${val.toFixed(fineTune ? 1 : 0)}`
                      : val < -0.05
                      ? val.toFixed(fineTune ? 1 : 0)
                      : '0'}
                  </span>
                </div>

                {/* Dead-center 3D hardware fader + right non-overlapping LED strip */}
                <div className="flex-1 min-h-[60px] w-full flex items-stretch justify-center gap-0.5">
                  <div className="flex-1 h-full flex items-center justify-center min-w-0">
                    <HardwareVerticalSlider
                      value={val}
                      min={-12}
                      max={12}
                      step={step}
                      defaultValue={0}
                      capWidth={compactWidth ? 20 : 24}
                      capHeight={18}
                      trackWidth={5}
                      referenceValue={0}
                      showScaleTicks={!compactWidth}
                      title={`${channel} ${Math.round(vb.freqHz)} Hz: ${val > 0 ? '+' : ''}${val.toFixed(1)} dB (Double click to reset)`}
                      ariaLabel={`${channel} ${Math.round(vb.freqHz)} Hz`}
                      onChange={(next) => applyVirtualSliderChange(channel, vb, next)}
                    />
                  </div>
                  {ledBarEnabled && (
                    <div className="w-[5px] shrink-0 py-1 flex items-stretch justify-center pointer-events-none">
                      <LedStripMeter
                        level={bandMeter}
                        enabled={ledBarEnabled}
                        segments={12}
                        slim={true}
                        height="full"
                      />
                    </div>
                  )}
                </div>

                {/* Frequency Label */}
                <span className="shrink-0 text-[7.5px] font-mono-console font-medium text-slate-300 mt-1 leading-none whitespace-nowrap text-center">
                  {vb.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0B0D10] p-1.5 sm:p-2 landscape:p-1 gap-1.5 landscape:gap-1">
      {/* Sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between px-2.5 sm:px-3 py-1 landscape:py-0.5 bg-[#181B22] border border-[#2A2F3A] rounded-md gap-1.5 shrink-0">
        {/* Left: Band Mode Selectors (EQ 5 .. EQ 100) */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-bold text-slate-300 tracking-wider mr-1 font-display-console whitespace-nowrap shrink-0">
            EQ L/R
          </span>
          <div className="flex items-center gap-0.5 bg-[#090C10] p-0.5 rounded border border-[#1E232E]">
            {modes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleSetBandMode(m)}
                className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  bandMode === m
                    ? 'bg-[#FF5722] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A1F2B]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Fine Tune, Link L/R, LED BAR, Reset */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleFineTune}
            className={`px-2.5 py-0.5 text-[9.5px] font-ui-i18n font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
              fineTune
                ? 'bg-[#15231D] text-emerald-400 border-emerald-700 shadow-[0_0_8px_rgba(0,230,118,0.28)]'
                : 'bg-[#181C26] text-slate-300 border-[#283142]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${fineTune ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'}`} />
            {t.eq30.fineTune} {fineTune ? '0.1 dB' : '0.5 dB'}
          </button>

          <button
            type="button"
            onClick={onToggleLinkLR}
            className={`px-2.5 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
              linkLR
                ? 'bg-[#15231D] text-emerald-400 border-emerald-700 shadow-[0_0_8px_rgba(0,230,118,0.28)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${linkLR ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'}`} />
            LINK L/R
          </button>

          <button
            type="button"
            onClick={onToggleLedBar}
            className={`px-2 py-0.5 text-[9.5px] font-ui-i18n font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
              ledBarEnabled ? 'bg-[#15231D] text-emerald-400 border-emerald-700' : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${ledBarEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'}`} />
            {t.eq30.ledBar}
          </button>

          <button
            type="button"
            onClick={onResetBands}
            className="px-2.5 py-0.5 text-[9.5px] font-ui-i18n text-slate-200 hover:text-white bg-[#1D222E] hover:bg-[#282F40] border border-[#2D364A] rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            {t.eq30.resetFlat}
          </button>
        </div>
      </div>

      {/* Main Equalizer Rack: L VOL on left, dynamic multi-band matrix in center, R VOL on right */}
      <div className="flex-1 min-h-0 flex items-stretch gap-1.5 sm:gap-2 overflow-hidden">
        {/* Left Master Fader: L VOL */}
        <div className="shrink-0 flex items-stretch h-full">
          <VerticalFader
            id="l_vol"
            label="L VOL"
            subLabel={t.eq30.leftLabel}
            value={lVol}
            min={-18}
            max={6}
            step={0.5}
            defaultValue={0}
            unit="dB"
            meterLevel={levels.leftVuNeedle > 2 ? levels.leftVuNeedle : 0}
            peakLevel={((levels.leftPeak + 60) / 66) * 100}
            ledEnabled={ledBarEnabled}
            fillHeight={true}
            onChange={(val) => onVolumeChange('L', val)}
          />
        </div>

        {/* Center: Scrollable Matrix containing Row 1 (L) and Row 2 (R) */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1 bg-[#090B0E] border border-[#2A2F3A] rounded-md p-1.5 landscape:p-1 overflow-x-auto overflow-y-hidden shadow-inner">
          {renderChannelRow('L')}
          {renderChannelRow('R')}
        </div>

        {/* Right Master Fader: R VOL */}
        <div className="shrink-0 flex items-stretch h-full">
          <VerticalFader
            id="r_vol"
            label="R VOL"
            subLabel={t.eq30.rightLabel}
            value={rVol}
            min={-18}
            max={6}
            step={0.5}
            defaultValue={0}
            unit="dB"
            meterLevel={levels.rightVuNeedle > 2 ? levels.rightVuNeedle : 0}
            peakLevel={((levels.rightPeak + 60) / 66) * 100}
            ledEnabled={ledBarEnabled}
            fillHeight={true}
            onChange={(val) => onVolumeChange('R', val)}
          />
        </div>
      </div>
    </div>
  );
};
