import React from 'react';
import type { MbcBandConfig, MbcProcessorMode } from '../../types/mbc';

interface CrossoverValidationResult {
  passed: boolean;
  magnitudePassed: boolean;
  phasePassed: boolean;
  maxMagnitudeErrorDb: number;
  maxRecombinedPhaseErrorDeg: number;
  sampleRate: number;
  devicePhaseVerified: false;
}

interface DynamicsViewProps {
  mbcEnabled: boolean;
  processorMode: MbcProcessorMode;
  bands: MbcBandConfig[];
  gainReductionDb: number[] | null;
  nativeStatus: string;
  crossoverValidation: CrossoverValidationResult | null;
  sampleRate: number;
  limiterEnabled: boolean;
  autoMakeupEnabled: boolean;
  headroomMode: boolean;
  onToggleMbc: () => void;
  onChangeProcessorMode: (mode: MbcProcessorMode) => void;
  onUpdateBand: (index: number, patch: Partial<MbcBandConfig>) => void;
  onValidateCrossover: () => void;
  onToggleLimiter: () => void;
  onToggleAutoMakeup: () => void;
}

const RangeControl: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => (
  <label className="flex min-w-0 flex-col gap-1 text-[9px] font-mono-console text-slate-400">
    <span className="flex items-center justify-between gap-1">
      <span>{label}</span>
      <span className="tabular-nums text-slate-200">{Number(value.toFixed(1))}{unit}</span>
    </span>
    <input
      type="range"
      min={min}
      max={Math.max(min, max)}
      step={step}
      value={Math.max(min, Math.min(max, value))}
      onChange={(event) => onChange(Number(event.target.value))}
      className="w-full accent-cyan-400"
    />
  </label>
);

export const DynamicsView: React.FC<DynamicsViewProps> = ({
  mbcEnabled,
  processorMode,
  bands,
  gainReductionDb,
  nativeStatus,
  crossoverValidation,
  sampleRate,
  limiterEnabled,
  autoMakeupEnabled,
  headroomMode,
  onToggleMbc,
  onChangeProcessorMode,
  onUpdateBand,
  onValidateCrossover,
  onToggleLimiter,
  onToggleAutoMakeup
}) => {
  const nyquist = Math.max(1000, sampleRate / 2 - 1);

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-2 overflow-y-auto bg-[#0D0F14] p-2">
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#232938] bg-[#141720] p-3">
        <div>
          <div className="text-[11px] font-mono-console font-bold text-slate-100">10-BAND MULTIBAND DYNAMICS</div>
          <div className="text-[9px] font-mono-console text-slate-400">
            Nine LR4 crossover points • Phase-compensated ten-band stereo compressors • Live GR from each compressor
          </div>
        </div>
        <button type="button" onClick={onToggleMbc} aria-pressed={mbcEnabled}
          className={`rounded border px-3 py-1.5 text-[10px] font-bold ${mbcEnabled ? 'border-emerald-600 bg-emerald-950 text-emerald-300' : 'border-slate-700 bg-slate-900 text-slate-400'}`}>
          MBC {mbcEnabled ? 'ON' : 'BYPASS'}
        </button>
      </section>

      <section className="rounded-md border border-[#232938] bg-[#111722] p-3">
        <div className="mb-2 text-[10px] font-mono-console font-bold text-slate-200">PROCESSING PATH</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onChangeProcessorMode('APP_DSP')}
            aria-pressed={processorMode === 'APP_DSP'}
            className={`rounded border px-3 py-2 text-[10px] font-bold ${processorMode === 'APP_DSP' ? 'border-cyan-500 bg-cyan-950 text-cyan-200' : 'border-slate-700 text-slate-400'}`}>
            APP DSP / LR4
          </button>
          <button type="button" onClick={() => onChangeProcessorMode('NATIVE_SESSION_0')}
            aria-pressed={processorMode === 'NATIVE_SESSION_0'}
            className={`rounded border px-3 py-2 text-[10px] font-bold ${processorMode === 'NATIVE_SESSION_0' ? 'border-amber-500 bg-amber-950 text-amber-200' : 'border-slate-700 text-slate-400'}`}>
            ANDROID NATIVE / SESSION 0
          </button>
        </div>
        <p className="mt-2 text-[9px] leading-relaxed text-slate-400">
          App DSP processes only audio routed through this app's Web Audio graph. Native Session 0 is device/OEM dependent and does not prove that YouTube or every Android app is routed through this effect.
        </p>
        {processorMode === 'NATIVE_SESSION_0' && (
          <p className="mt-2 rounded border border-amber-800 bg-amber-950/40 p-2 text-[9px] text-amber-200">
            {nativeStatus || 'Native status pending'} • Native API does not expose per-band GR. GR meters are unavailable in this mode.
          </p>
        )}
      </section>

      <section className="rounded-md border border-[#263244] bg-[#121620] p-2">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] font-mono-console font-bold text-slate-200">INDEPENDENT BAND PARAMETERS</div>
          <div className="text-[9px] text-slate-500">Cutoff is each band's upper edge</div>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {bands.map((band, index) => {
            const previous = index === 0 ? 20 : bands[index - 1].cutoffHz + 1;
            const next = index === bands.length - 1 ? nyquist : bands[index + 1].cutoffHz - 1;
            const gr = gainReductionDb?.[index];
            return (
              <article key={band.id} className="rounded border border-[#273244] bg-[#090E16] p-2">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-cyan-200">{String(index + 1).padStart(2, '0')} / {band.label}</span>
                    <span className="text-[9px] text-slate-500">≤ {Math.round(band.cutoffHz).toLocaleString()} Hz</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] text-slate-500">GR</span>
                    <strong className="min-w-14 text-right text-[11px] tabular-nums text-emerald-300">
                      {processorMode !== 'APP_DSP' ? 'N/A' : gr === undefined || gr === null ? '--' : `${gr.toFixed(1)} dB`}
                    </strong>
                    <button type="button" onClick={() => onUpdateBand(index, { enabled: !band.enabled })}
                      aria-pressed={band.enabled}
                      className={`rounded border px-2 py-1 text-[9px] ${band.enabled ? 'border-emerald-700 text-emerald-300' : 'border-slate-700 text-slate-500'}`}>
                      {band.enabled ? 'ACTIVE' : 'BYPASS'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 md:grid-cols-3">
                  <RangeControl label="CUTOFF" value={band.cutoffHz} min={previous} max={next} step={10} unit=" Hz"
                    onChange={(value) => onUpdateBand(index, { cutoffHz: value })} />
                  <RangeControl label="THRESHOLD" value={band.thresholdDb} min={-60} max={0} step={0.5} unit=" dB"
                    onChange={(value) => onUpdateBand(index, { thresholdDb: value })} />
                  <RangeControl label="RATIO" value={band.ratio} min={1} max={20} step={0.1} unit=":1"
                    onChange={(value) => onUpdateBand(index, { ratio: value })} />
                  <RangeControl label="ATTACK" value={band.attackMs} min={0.1} max={500} step={0.1} unit=" ms"
                    onChange={(value) => onUpdateBand(index, { attackMs: value })} />
                  <RangeControl label="RELEASE" value={band.releaseMs} min={1} max={2000} step={1} unit=" ms"
                    onChange={(value) => onUpdateBand(index, { releaseMs: value })} />
                  <RangeControl label="MAKEUP" value={band.makeupGainDb} min={-12} max={12} step={0.1} unit=" dB"
                    onChange={(value) => onUpdateBand(index, { makeupGainDb: value })} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[9px] text-slate-500">
                  <span>Knee: {band.kneeDb.toFixed(1)} dB</span>
                  <RangeControl label="KNEE" value={band.kneeDb} min={0} max={24} step={0.5} unit=" dB"
                    onChange={(value) => onUpdateBand(index, { kneeDb: value })} />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-md border border-[#263244] bg-[#121620] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono-console font-bold text-slate-200">CROSSOVER / PHASE VALIDATION</div>
            <div className="text-[9px] text-slate-400">Offline LR4 transfer test; hardware speaker phase still requires field measurement.</div>
          </div>
          <button type="button" onClick={onValidateCrossover}
            className="rounded border border-cyan-700 bg-cyan-950 px-3 py-2 text-[9px] font-bold text-cyan-200">
            RUN LR4 CHECK
          </button>
        </div>
        {crossoverValidation && (
          <div className={`mt-2 rounded border p-2 text-[9px] ${crossoverValidation.passed ? 'border-emerald-800 bg-emerald-950/30 text-emerald-200' : 'border-red-800 bg-red-950/30 text-red-200'}`}>
            Offline magnitude: {crossoverValidation.magnitudePassed ? 'PASS' : 'FAIL'} ({crossoverValidation.maxMagnitudeErrorDb.toFixed(2)} dB max error) •
            Recombined phase: {crossoverValidation.phasePassed ? 'PASS' : 'FAIL'} ({crossoverValidation.maxRecombinedPhaseErrorDeg.toFixed(1)}° max delta).
            <div className="mt-1 text-amber-200">Physical output-device phase: NOT VERIFIED.</div>
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-center gap-2 rounded-md border border-[#232938] bg-[#141720] p-3">
        <button type="button" onClick={onToggleLimiter} aria-pressed={limiterEnabled}
          className={`rounded border px-3 py-1.5 text-[10px] font-bold ${limiterEnabled ? 'border-red-700 text-red-300' : 'border-slate-700 text-slate-400'}`}>
          LIMITER {limiterEnabled ? 'ENGAGED' : 'OFF'}
        </button>
        <button type="button" onClick={onToggleAutoMakeup} aria-pressed={autoMakeupEnabled}
          className={`rounded border px-3 py-1.5 text-[10px] font-bold ${autoMakeupEnabled ? 'border-emerald-700 text-emerald-300' : 'border-slate-700 text-slate-400'}`}>
          AUTO MAKEUP {autoMakeupEnabled ? 'ON' : 'OFF'}
        </button>
        <span className="text-[9px] text-slate-500">Headroom trim: {headroomMode ? '-2.0 dB' : '0.0 dB'} • Existing limiter and FX stages are retained.</span>
      </section>
    </div>
  );
};
