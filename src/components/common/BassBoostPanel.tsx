import React from 'react';
import { TranslationDictionary } from '../../i18n/translations';
import { ShieldCheck } from 'lucide-react';

interface BassBoostPanelProps {
  t: TranslationDictionary;
  enabled: boolean;
  gainDb: number;
  centerFreq: number;
  subsonicFreq: number;
  limiterEnabled: boolean;
  compact?: boolean;
  onToggleEnabled: () => void;
  onChangeGain: (gainDb: number) => void;
  onChangeCenterFreq: (freq: number) => void;
  onChangeSubsonic: (freq: number) => void;
}

const CENTER_FREQS = [40, 50, 63, 80, 100];
const SUBSONIC_OPTIONS = [
  { freq: 20, label: '20Hz' },
  { freq: 25, label: '25Hz' },
  { freq: 30, label: '30Hz' },
  { freq: 0, label: 'OFF' }
];

export const BassBoostPanel: React.FC<BassBoostPanelProps> = ({
  t,
  enabled,
  gainDb,
  centerFreq,
  subsonicFreq,
  limiterEnabled,
  compact = false,
  onToggleEnabled,
  onChangeGain,
  onChangeCenterFreq,
  onChangeSubsonic
}) => {
  const effectiveGain = enabled ? gainDb : 0;

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-2.5 py-1.5 bg-[#12161F] border border-[#252D3D] rounded-md shrink-0 shadow-inner">
        {/* Toggle & Title */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleEnabled}
            className={`px-2.5 py-1 rounded border text-[9.5px] font-ui-i18n font-bold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
              enabled
                ? 'bg-[#291711] border-[#FF5722] text-amber-300 shadow-[0_0_8px_rgba(255,87,34,0.3)]'
                : 'bg-[#181C26] border-[#283142] text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                enabled ? 'bg-[#FF5722] led-glow-amber' : 'bg-slate-700'
              }`}
            />
            <span>{t.bassBoost.title}</span>
            <span className="font-mono-console text-[9px]">
              {enabled ? t.bassBoost.on : t.bassBoost.off}
            </span>
          </button>

          {limiterEnabled && (
            <span
              className="hidden xl:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0E1815] border border-emerald-800/70 text-[8.5px] font-ui-i18n text-emerald-400 whitespace-nowrap"
              title={t.bassBoost.peakProtected}
            >
              <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
              {t.bassBoost.peakProtected}
            </span>
          )}
        </div>

        {/* Gain Level Slider 0 - +12 dB */}
        <div className="flex items-center gap-2 min-w-[175px] flex-1 max-w-[260px]">
          <span className="text-[9.5px] font-ui-i18n text-slate-300 whitespace-nowrap shrink-0">
            {t.bassBoost.level}
          </span>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={gainDb}
            aria-label={t.bassBoost.level}
            onChange={(e) => onChangeGain(Number(e.target.value))}
            className="flex-1 min-w-[70px] h-1.5 accent-[#FF5722] cursor-pointer touch-none"
          />
          <span
            className={`text-[10px] font-mono-console font-bold tabular-nums w-[48px] text-right shrink-0 ${
              enabled && gainDb > 0 ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            +{effectiveGain.toFixed(1)} dB
          </span>
        </div>

        {/* Center Frequency Selector */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[9px] font-ui-i18n text-slate-400 mr-0.5 whitespace-nowrap">
            {t.bassBoost.centerFreq}:
          </span>
          <div className="flex items-center gap-0.5 bg-[#090B0E] p-0.5 rounded border border-[#1E2533]">
            {CENTER_FREQS.map((freq) => (
              <button
                key={freq}
                type="button"
                onClick={() => onChangeCenterFreq(freq)}
                className={`px-1.5 py-0.5 text-[8.5px] font-mono-console font-bold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  centerFreq === freq
                    ? 'bg-[#FF5722] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {freq}Hz
              </button>
            ))}
          </div>
        </div>

        {/* Subsonic High-Pass Filter Selector */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[9px] font-ui-i18n text-slate-400 mr-0.5 whitespace-nowrap">
            {t.bassBoost.subsonicFilter}:
          </span>
          <div className="flex items-center gap-0.5 bg-[#090B0E] p-0.5 rounded border border-[#1E2533]">
            {SUBSONIC_OPTIONS.map((opt) => (
              <button
                key={opt.freq}
                type="button"
                onClick={() => onChangeSubsonic(opt.freq)}
                className={`px-1.5 py-0.5 text-[8.5px] font-mono-console font-bold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  subsonicFreq === opt.freq
                    ? opt.freq === 0
                      ? 'bg-slate-600 text-white'
                      : 'bg-cyan-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.freq === 0 ? t.bassBoost.subsonicOff : opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1E2533]">
        <div>
          <div className="text-[11px] font-ui-i18n font-bold text-amber-400 flex items-center gap-2">
            <span>{t.bassBoost.title}</span>
            {limiterEnabled && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0E1815] border border-emerald-800/70 text-[8.5px] text-emerald-400 font-normal">
                <ShieldCheck className="w-2.5 h-2.5" />
                {t.bassBoost.peakProtected}
              </span>
            )}
          </div>
          <p className="text-[9.5px] font-ui-i18n text-slate-400 mt-0.5">{t.bassBoost.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onToggleEnabled}
          className={`px-3 py-1 rounded border text-[10px] font-ui-i18n font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
            enabled
              ? 'bg-[#291711] border-[#FF5722] text-amber-300 shadow-[0_0_10px_rgba(255,87,34,0.35)]'
              : 'bg-[#181C26] border-[#283142] text-slate-400 hover:text-slate-200'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              enabled ? 'bg-[#FF5722] led-glow-amber' : 'bg-slate-700'
            }`}
          />
          <span>{enabled ? t.bassBoost.on : t.bassBoost.off}</span>
        </button>
      </div>

      {/* Level Slider */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] font-ui-i18n">
          <span className="text-slate-300">{t.bassBoost.level}</span>
          <span
            className={`font-mono-console font-bold tabular-nums ${
              enabled && gainDb > 0 ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            +{effectiveGain.toFixed(1)} dB
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={12}
          step={0.5}
          value={gainDb}
          aria-label={t.bassBoost.level}
          onChange={(e) => onChangeGain(Number(e.target.value))}
          className="w-full h-2 accent-[#FF5722] cursor-pointer touch-none"
        />
      </div>

      {/* Frequency & Subsonic Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <div>
          <span className="block text-[9.5px] font-ui-i18n text-slate-400 mb-1">
            {t.bassBoost.centerFreq}
          </span>
          <div className="flex flex-wrap gap-1 bg-[#090B0E] p-1 rounded border border-[#1E2533]">
            {CENTER_FREQS.map((freq) => (
              <button
                key={freq}
                type="button"
                onClick={() => onChangeCenterFreq(freq)}
                className={`flex-1 min-w-[44px] py-1 text-[9px] font-mono-console font-bold rounded transition-colors cursor-pointer ${
                  centerFreq === freq
                    ? 'bg-[#FF5722] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#161B24]'
                }`}
              >
                {freq}Hz
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-[9.5px] font-ui-i18n text-slate-400 mb-1">
            {t.bassBoost.subsonicFilter}
          </span>
          <div className="flex flex-wrap gap-1 bg-[#090B0E] p-1 rounded border border-[#1E2533]">
            {SUBSONIC_OPTIONS.map((opt) => (
              <button
                key={opt.freq}
                type="button"
                onClick={() => onChangeSubsonic(opt.freq)}
                className={`flex-1 min-w-[44px] py-1 text-[9px] font-mono-console font-bold rounded transition-colors cursor-pointer ${
                  subsonicFreq === opt.freq
                    ? opt.freq === 0
                      ? 'bg-slate-600 text-white shadow-sm'
                      : 'bg-cyan-700 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#161B24]'
                }`}
              >
                {opt.freq === 0 ? t.bassBoost.subsonicOff : opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
