import React, { useState } from 'react';
import { BandMode, AudioLevels } from '../../types/dsp';
import { FREQ_LABELS_30, ISO_FREQUENCIES_30 } from '../../services/audioDspEngine';
import { VerticalFader } from '../common/VerticalFader';
import { LedStripMeter } from '../common/LedStripMeter';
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
  onBandChange: (channel: 'L' | 'R' | 'BOTH', index: number, value: number) => void;
  onVolumeChange: (channel: 'L' | 'R', value: number) => void;
  onToggleLinkLR: () => void;
  onToggleLedBar: () => void;
  onResetBands: () => void;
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
  masterDspOn,
  ledBarEnabled,
  idlePhase,
  onBandChange,
  onVolumeChange,
  onToggleLinkLR,
  onToggleLedBar,
  onResetBands
}) => {
  const [bandMode, setBandMode] = useState<BandMode>('EQ 30');
  const [fineTune, setFineTune] = useState<boolean>(false);

  // Band modes selector list
  const modes: BandMode[] = ['EQ 5', 'EQ 10', 'EQ 15', 'EQ 30', 'EQ 31', 'EQ 45'];

  // Determine which band indices are shown / highlighted based on mode
  const getVisibleBandIndices = (): number[] => {
    switch (bandMode) {
      case 'EQ 5':
        return [3, 10, 16, 22, 28];
      case 'EQ 10':
        return [1, 4, 7, 10, 13, 16, 19, 22, 25, 28];
      case 'EQ 15':
        return Array.from({ length: 15 }, (_, i) => i * 2);
      default:
        // EQ 30, 31, 45 (Full 30 ISO bands 25Hz–20kHz)
        return Array.from({ length: 30 }, (_, i) => i);
    }
  };

  const visibleIndices = getVisibleBandIndices();
  const step = fineTune ? 0.1 : 0.5;

  const handleSliderL = (idx: number, val: number) => {
    if (linkLR) {
      onBandChange('BOTH', idx, val);
    } else {
      onBandChange('L', idx, val);
    }
  };

  const handleSliderR = (idx: number, val: number) => {
    if (linkLR) {
      onBandChange('BOTH', idx, val);
    } else {
      onBandChange('R', idx, val);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#0B0D10] overflow-hidden p-2 gap-2">
      {/* Sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between px-3 py-1.5 bg-[#181B22] border border-[#2A2F3A] rounded-md gap-2 shrink-0">
        {/* Left: Band Mode Selectors */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-mono-console text-slate-400 mr-1.5 font-bold whitespace-nowrap">
            EQ 30 L/R
          </span>
          <div className="flex items-center gap-0.5 bg-[#090C10] p-0.5 rounded border border-[#1E232E]">
            {modes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setBandMode(m)}
                className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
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
        <div className="flex items-center gap-2 shrink-0">
          {/* Fine Tune Button */}
          <button
            type="button"
            onClick={() => setFineTune(!fineTune)}
            className={`px-2.5 py-0.5 text-[9.5px] font-ui-i18n font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
              fineTune
                ? 'bg-[#15231D] text-emerald-400 border-emerald-700 shadow-[0_0_8px_rgba(0,230,118,0.28)]'
                : 'bg-[#181C26] text-slate-300 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                fineTune ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            {t.eq30.fineTune} {fineTune ? '0.1 dB' : '0.5 dB'}
          </button>

          {/* Link L/R Toggle */}
          <button
            type="button"
            onClick={onToggleLinkLR}
            className={`px-2.5 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
              linkLR
                ? 'bg-[#15231D] text-emerald-400 border-emerald-700 shadow-[0_0_8px_rgba(0,230,118,0.28)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                linkLR ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            LINK L/R
          </button>

          {/* LED BAR Toggle */}
          <button
            type="button"
            onClick={onToggleLedBar}
            className={`px-2 py-0.5 text-[9.5px] font-ui-i18n font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
              ledBarEnabled
                ? 'bg-[#15231D] text-emerald-400 border-emerald-700'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                ledBarEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            {t.eq30.ledBar}
          </button>

          {/* Flat Reset */}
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

      {/* Main Equalizer Rack: L VOL on left, 30-band matrix in center, R VOL on right */}
      <div className="flex-1 min-h-0 flex items-stretch gap-2 overflow-hidden">
        {/* Left Master Fader: L VOL */}
        <div className="shrink-0 flex items-stretch">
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
            meterLevel={
              levels.leftVuNeedle > 2
                ? levels.leftVuNeedle
                : masterDspOn
                ? 12 + 6 * Math.sin(idlePhase * 0.09)
                : 0
            }
            peakLevel={((levels.leftPeak + 60) / 66) * 100}
            ledEnabled={ledBarEnabled}
            height={220}
            onChange={(val) => onVolumeChange('L', val)}
          />
        </div>

        {/* Center: Dual Stacked Rows (Left Row top, Right Row bottom) */}
        <div className="flex-1 min-w-0 flex flex-col gap-2 bg-[#090B0E] border border-[#2A2F3A] rounded-md p-2 overflow-x-auto shadow-inner">
          {/* Row 1: Left Channel (L) 30 Bands */}
          <div className="flex-1 flex flex-col justify-center min-w-max border-b border-[#181D26] pb-2">
            <div className="flex items-center gap-1.5 mb-1 px-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 led-glow-green" />
              <span className="text-[10.5px] font-ui-i18n font-bold text-emerald-400">
                {t.eq30.leftBandTitle}
              </span>
            </div>

            <div className="flex items-end gap-1 px-1">
              {visibleIndices.map((idx) => {
                const val = bandsL[idx] || 0;
                const freqLabel = FREQ_LABELS_30[idx];
                const fullFreq = ISO_FREQUENCIES_30[idx];

                const binIdx = Math.min(fftData ? fftData.length - 1 : 0, Math.round((idx / 29) * 180) + 1);
                const fftVal = fftData ? (fftData[binIdx] / 255) * 100 : 0;
                const gainFactor = Math.max(0.4, Math.pow(10, val / 24));
                const bandMeter =
                  fftVal > 3 || levels.leftVuNeedle > 3
                    ? Math.min(100, Math.max(fftVal, levels.leftVuNeedle * 0.75) * gainFactor)
                    : masterDspOn
                    ? Math.max(0, (10 + 8 * Math.sin(idlePhase * 0.1 + idx * 0.45)) * gainFactor)
                    : 0;

                return (
                  <div
                    key={`l-${idx}`}
                    className={`flex flex-col items-center shrink-0 ${ledBarEnabled ? 'w-[34px]' : 'w-[30px]'}`}
                  >
                    {/* Value readout above slider */}
                    <span
                      className={`text-[8px] font-mono-console font-bold mb-0.5 truncate ${
                        val > 0
                          ? 'text-amber-400'
                          : val < 0
                          ? 'text-cyan-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {val > 0 ? `+${val.toFixed(fineTune ? 1 : 0)}` : val.toFixed(fineTune ? 1 : 0)}
                    </span>

                    {/* Hardware vertical slider + slim LED strip */}
                    <div className="relative h-20 w-full flex items-center justify-center">
                      <div className="relative h-full flex items-center justify-center">
                        <div className="w-1 h-full bg-[#07090C] rounded-full border border-[#181C26]" />
                        <div className="absolute left-[-2px] right-[-2px] top-1/2 h-[1px] bg-slate-600/50" />
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={step}
                          value={val}
                          onChange={(e) => handleSliderL(idx, parseFloat(e.target.value))}
                          onDoubleClick={() => handleSliderL(idx, 0)}
                          className="fader-vert absolute cursor-pointer"
                          style={{ height: 72, width: 24 }}
                          title={`L ${fullFreq} Hz: ${val > 0 ? '+' : ''}${val} dB`}
                        />
                      </div>
                      {ledBarEnabled && (
                        <div className="absolute right-0.5 top-1 bottom-1 pointer-events-none">
                          <LedStripMeter
                            level={bandMeter}
                            enabled={ledBarEnabled}
                            segments={10}
                            slim={true}
                            height="full"
                          />
                        </div>
                      )}
                    </div>

                    {/* Frequency label below slider */}
                    <span className="text-[7.5px] font-mono-console text-slate-400 mt-1 select-none whitespace-nowrap text-center">
                      {freqLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Row 2: Right Channel (R) 30 Bands */}
          <div className="flex-1 flex flex-col justify-center min-w-max pt-1">
            <div className="flex items-center gap-1.5 mb-1 px-1">
              <span className="w-2 h-2 rounded-full bg-amber-400 led-glow-amber" />
              <span className="text-[10.5px] font-ui-i18n font-bold text-amber-400">
                {t.eq30.rightBandTitle}
              </span>
            </div>

            <div className="flex items-end gap-1 px-1">
              {visibleIndices.map((idx) => {
                const val = bandsR[idx] || 0;
                const freqLabel = FREQ_LABELS_30[idx];
                const fullFreq = ISO_FREQUENCIES_30[idx];

                const binIdx = Math.min(fftData ? fftData.length - 1 : 0, Math.round((idx / 29) * 180) + 1);
                const fftVal = fftData ? (fftData[binIdx] / 255) * 100 : 0;
                const gainFactor = Math.max(0.4, Math.pow(10, val / 24));
                const bandMeter =
                  fftVal > 3 || levels.rightVuNeedle > 3
                    ? Math.min(100, Math.max(fftVal, levels.rightVuNeedle * 0.75) * gainFactor)
                    : masterDspOn
                    ? Math.max(0, (10 + 8 * Math.sin(idlePhase * 0.1 + idx * 0.45 + 1.1)) * gainFactor)
                    : 0;

                return (
                  <div
                    key={`r-${idx}`}
                    className={`flex flex-col items-center shrink-0 ${ledBarEnabled ? 'w-[34px]' : 'w-[30px]'}`}
                  >
                    {/* Value readout above slider */}
                    <span
                      className={`text-[8px] font-mono-console font-bold mb-0.5 truncate ${
                        val > 0
                          ? 'text-amber-400'
                          : val < 0
                          ? 'text-cyan-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {val > 0 ? `+${val.toFixed(fineTune ? 1 : 0)}` : val.toFixed(fineTune ? 1 : 0)}
                    </span>

                    {/* Hardware vertical slider + slim LED strip */}
                    <div className="relative h-20 w-full flex items-center justify-center">
                      <div className="relative h-full flex items-center justify-center">
                        <div className="w-1 h-full bg-[#07090C] rounded-full border border-[#181C26]" />
                        <div className="absolute left-[-2px] right-[-2px] top-1/2 h-[1px] bg-slate-600/50" />
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={step}
                          value={val}
                          onChange={(e) => handleSliderR(idx, parseFloat(e.target.value))}
                          onDoubleClick={() => handleSliderR(idx, 0)}
                          className="fader-vert absolute cursor-pointer"
                          style={{ height: 72, width: 24 }}
                          title={`R ${fullFreq} Hz: ${val > 0 ? '+' : ''}${val} dB`}
                        />
                      </div>
                      {ledBarEnabled && (
                        <div className="absolute right-0.5 top-1 bottom-1 pointer-events-none">
                          <LedStripMeter
                            level={bandMeter}
                            enabled={ledBarEnabled}
                            segments={10}
                            slim={true}
                            height="full"
                          />
                        </div>
                      )}
                    </div>

                    {/* Frequency label below slider */}
                    <span className="text-[7.5px] font-mono-console text-slate-400 mt-1 select-none whitespace-nowrap text-center">
                      {freqLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Master Fader: R VOL */}
        <div className="shrink-0 flex items-stretch">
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
            meterLevel={
              levels.rightVuNeedle > 2
                ? levels.rightVuNeedle
                : masterDspOn
                ? 12 + 6 * Math.sin(idlePhase * 0.09 + 0.8)
                : 0
            }
            peakLevel={((levels.rightPeak + 60) / 66) * 100}
            ledEnabled={ledBarEnabled}
            height={220}
            onChange={(val) => onVolumeChange('R', val)}
          />
        </div>
      </div>
    </div>
  );
};
