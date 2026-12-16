import React, { useState } from 'react';
import { FilterType, ParametricPoint } from '../../types/dsp';
import { FrequencyGraph } from '../common/FrequencyGraph';
import { RotaryKnob } from '../common/RotaryKnob';
import { TranslationDictionary } from '../../i18n/translations';
import { Plus, Minus, RotateCcw, Check } from 'lucide-react';

interface ParametricViewProps {
  t: TranslationDictionary;
  points: ParametricPoint[];
  fftData: Uint8Array<ArrayBuffer> | null;
  onUpdatePoint: (point: ParametricPoint) => void;
  onAddPoint: () => void;
  onRemovePoint: (id: number) => void;
  onResetPoints: () => void;
}

export const ParametricView: React.FC<ParametricViewProps> = ({
  t,
  points,
  fftData,
  onUpdatePoint,
  onAddPoint,
  onRemovePoint,
  onResetPoints
}) => {
  const [selectedPointId, setSelectedPointId] = useState<number>(points[0]?.id || 1);
  const [paramSend] = useState<number>(100);
  const [appliedFeedback, setAppliedFeedback] = useState<boolean>(false);

  const selectedPoint = points.find((p) => p.id === selectedPointId) || points[0] || {
    id: 1,
    freq: 1000,
    gain: 0,
    q: 1.0,
    type: 'BELL' as FilterType,
    enabled: true
  };

  const filterTypes: FilterType[] = ['BELL', 'LOW SHELF', 'HIGH SHELF', 'HPF', 'LPF'];

  const handleApplyValues = () => {
    setAppliedFeedback(true);
    setTimeout(() => setAppliedFeedback(false), 1200);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0B0D10] p-2 gap-1.5">
      {/* Sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1.5 bg-[#181B22] border border-[#2A2F3A] rounded-md gap-1.5 shrink-0">
        {/* Left: Param status, Point Selector & Filter Type */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <div className="px-2 py-0.5 bg-[#090C10] rounded border border-[#202735] text-[10px] font-ui-i18n text-amber-400 font-bold whitespace-nowrap">
            {t.param.sendLabel} {paramSend}%
          </div>

          {/* Point Selector Buttons */}
          <div className="flex items-center gap-1 bg-[#090C10] p-0.5 rounded border border-[#1E232E] overflow-x-auto scrollbar-none max-w-full">
            {points.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => setSelectedPointId(pt.id)}
                className={`px-2 py-0.5 text-[9.5px] font-ui-i18n font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
                  selectedPointId === pt.id
                    ? 'bg-[#FF5722] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.param.pointLabel} {pt.id}
              </button>
            ))}
          </div>

          {/* Filter Type Selector */}
          <div className="flex items-center gap-0.5 bg-[#090C10] p-0.5 rounded border border-[#1E232E] overflow-x-auto scrollbar-none max-w-full">
            {filterTypes.map((ft) => (
              <button
                key={ft}
                type="button"
                onClick={() => onUpdatePoint({ ...selectedPoint, type: ft })}
                className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
                  selectedPoint.type === ft
                    ? 'bg-[#FF5722] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ft}
              </button>
            ))}
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleApplyValues}
            className={`px-2.5 py-0.5 text-[9.5px] font-ui-i18n font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
              appliedFeedback
                ? 'bg-emerald-900/60 text-emerald-300 border-emerald-500'
                : 'bg-[#181C26] hover:bg-[#202736] text-slate-200 border-[#2D364A]'
            }`}
          >
            <Check className="w-2.5 h-2.5" />
            {appliedFeedback ? t.param.applied : t.param.applyValues}
          </button>

          <button
            type="button"
            onClick={onAddPoint}
            disabled={points.length >= 8}
            className="px-2 py-0.5 text-[9.5px] font-ui-i18n text-slate-200 hover:text-white bg-[#1D222E] hover:bg-[#282F40] disabled:opacity-40 border border-[#2D364A] rounded flex items-center gap-0.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-2.5 h-2.5" />
            {t.param.addPoint}
          </button>

          <button
            type="button"
            onClick={() => onRemovePoint(selectedPointId)}
            disabled={points.length <= 1}
            className="px-2 py-0.5 text-[9.5px] font-ui-i18n text-slate-200 hover:text-white bg-[#1D222E] hover:bg-[#282F40] disabled:opacity-40 border border-[#2D364A] rounded flex items-center gap-0.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Minus className="w-2.5 h-2.5" />
            {t.param.removePoint}
          </button>

          <button
            type="button"
            onClick={onResetPoints}
            className="px-2 py-0.5 text-[9.5px] font-ui-i18n text-slate-200 hover:text-white bg-[#1D222E] hover:bg-[#282F40] border border-[#2D364A] rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            {t.param.reset}
          </button>
        </div>
      </div>

      {/* Main Rack: Interactive Frequency Graph on Left/Top, Rotary Knobs Rack on Right/Bottom */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row items-stretch gap-2">
        {/* Interactive Response Curve Canvas */}
        <div className="flex-1 min-w-0 min-h-[165px] flex flex-col">
          <FrequencyGraph
            title={`${t.param.graphTitle} (${selectedPoint.type})`}
            points={points}
            selectedPointId={selectedPointId}
            fftData={fftData}
            interactive={true}
            height={220}
            onSelectPoint={setSelectedPointId}
            onUpdatePoint={onUpdatePoint}
          />
        </div>

        {/* Right Control Rack: Rotary Knobs for Frequency, Gain, and Q */}
        <div className="w-full md:w-[192px] shrink-0 grid grid-cols-3 md:flex md:flex-col justify-around gap-1.5 p-2 bg-[#181B22] border border-[#2A2F3A] rounded-md shadow-lg md:overflow-y-auto">
          {/* Knob 1: FREQUENCY */}
          <div className="flex flex-col items-center">
            <RotaryKnob
              label={t.param.frequency}
              value={selectedPoint.freq}
              min={10}
              max={20000}
              step={1}
              unit="Hz"
              size="sm"
              showSteppers={true}
              accentColor="#06B6D4"
              onChange={(val) => onUpdatePoint({ ...selectedPoint, freq: val })}
            />
          </div>

          {/* Knob 2: GAIN */}
          <div className="flex flex-col items-center">
            <RotaryKnob
              label={t.param.gain}
              value={selectedPoint.gain}
              min={-20}
              max={20}
              step={0.1}
              unit="dB"
              size="sm"
              showSteppers={true}
              accentColor="#FF5722"
              onChange={(val) => onUpdatePoint({ ...selectedPoint, gain: val })}
            />
          </div>

          {/* Knob 3: Q / WIDTH */}
          <div className="flex flex-col items-center">
            <RotaryKnob
              label="Q / WIDTH"
              value={selectedPoint.q}
              min={0.1}
              max={10.0}
              step={0.05}
              unit="Q"
              size="sm"
              showSteppers={true}
              accentColor="#00E676"
              onChange={(val) => onUpdatePoint({ ...selectedPoint, q: val })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
