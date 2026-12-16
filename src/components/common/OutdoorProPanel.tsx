import React from 'react';
import { TranslationDictionary } from '../../i18n/translations';
import { ShieldAlert, Volume2, Waves, Radio, Speaker, Check } from 'lucide-react';

interface OutdoorProPanelProps {
  t: TranslationDictionary;
  longThrowMode: 'OFF' | 'NEAR' | 'MID' | 'FAR';
  subsonicHz: number;
  limiterEnabled: boolean;
  limiterReductionDb: number;
  activePresetId?: string;
  compact?: boolean;
  onChangeLongThrow: (mode: 'OFF' | 'NEAR' | 'MID' | 'FAR') => void;
  onChangeSubsonic: (hz: number) => void;
  onToggleLimiter: () => void;
  onSelectEnvironment: (presetId: string) => void;
}

export const OutdoorProPanel: React.FC<OutdoorProPanelProps> = ({
  t,
  longThrowMode,
  subsonicHz,
  limiterEnabled,
  limiterReductionDb,
  activePresetId,
  compact = false,
  onChangeLongThrow,
  onChangeSubsonic,
  onToggleLimiter,
  onSelectEnvironment
}) => {
  const envs = [
    { id: 'outdoor-balanced-pa', labelTh: 'กลางแจ้ง PA', labelEn: 'Outdoor PA', icon: <Radio className="w-3 h-3 text-amber-400" /> },
    { id: 'outdoor-parade-heavy-bass', labelTh: 'รถแห่ / เบสหนัก', labelEn: 'Parade Bass', icon: <Volume2 className="w-3 h-3 text-red-400" /> },
    { id: 'factory-car-audio-hifi', labelTh: 'เครื่องเสียงรถยนต์', labelEn: 'Car Hi-Fi', icon: <Speaker className="w-3 h-3 text-cyan-400" /> },
    { id: 'bluetooth-headphones', labelTh: 'หูฟังบลูทูธ', labelEn: 'Headphones', icon: <Waves className="w-3 h-3 text-emerald-400" /> },
    { id: 'diy-bluetooth-speaker', labelTh: 'บลูทูธ DIY', labelEn: 'DIY Speaker', icon: <Radio className="w-3 h-3 text-purple-400" /> },
    { id: 'indoor-room-listening', labelTh: 'ฟังในห้อง', labelEn: 'Room Listen', icon: <ShieldAlert className="w-3 h-3 text-blue-400" /> }
  ];

  return (
    <div className="bg-[#13161D] border border-[#2A303E] rounded-md p-2 sm:p-2.5 flex flex-col gap-2 shadow-inner">
      {/* Header & Quick Environment Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-[#202531]">
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-amber-400 led-glow-amber" />
          <span className="text-[10.5px] sm:text-[11px] font-display-console font-bold text-amber-300 tracking-wider">
            {t.outdoorPro.panelTitle}
          </span>
          <span className="hidden md:inline text-[9px] font-ui-i18n text-slate-400">
            • {t.outdoorPro.subtitle}
          </span>
        </div>

        {/* Quick Environment Switcher Pills */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5">
          <span className="text-[9px] font-ui-i18n text-slate-400 font-bold whitespace-nowrap mr-0.5">
            {t.outdoorPro.envSwitcher}:
          </span>
          {envs.map((env) => {
            const isActive = activePresetId === env.id;
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => onSelectEnvironment(env.id)}
                className={`px-2 py-0.5 text-[9px] font-ui-i18n font-bold rounded flex items-center gap-1 border transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#FF5722] text-white border-orange-400 shadow-sm'
                    : 'bg-[#1A1F2B] text-slate-300 hover:text-white border-[#2A3244]'
                }`}
              >
                {env.icon}
                <span>{env.labelTh}</span>
                {isActive && <Check className="w-2.5 h-2.5 text-white ml-0.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Control Rows: Long-Throw, Subsonic HPF, Peak Limiter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {/* 1. Long-Throw / Air Compensation */}
        <div className="flex flex-col bg-[#0B0D12] border border-[#1F2633] p-1.5 rounded">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9.5px] font-mono-console font-bold text-slate-200">
              {t.outdoorPro.longThrow}
            </span>
            <span className="text-[9px] font-mono-console text-amber-400 font-bold">
              {longThrowMode}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(['OFF', 'NEAR', 'MID', 'FAR'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeLongThrow(mode)}
                className={`py-0.5 text-[9px] font-mono-console font-bold rounded border transition-all ${
                  longThrowMode === mode
                    ? 'bg-[#291A11] text-amber-300 border-[#FF5722] shadow-sm'
                    : 'bg-[#151A24] text-slate-400 hover:text-slate-200 border-[#222A3A]'
                }`}
              >
                {mode === 'OFF' ? t.outdoorPro.off : mode === 'NEAR' ? t.outdoorPro.near : mode === 'MID' ? t.outdoorPro.mid : t.outdoorPro.far}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Speaker Protect Subsonic HPF */}
        <div className="flex flex-col bg-[#0B0D12] border border-[#1F2633] p-1.5 rounded">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9.5px] font-mono-console font-bold text-slate-200">
              {t.outdoorPro.subsonicHpf}
            </span>
            <span className="text-[9px] font-mono-console text-cyan-400 font-bold">
              {subsonicHz > 0 ? `${subsonicHz} Hz` : t.outdoorPro.off}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-0.5">
            {[0, 30, 35, 40, 45, 50].map((hz) => (
              <button
                key={hz}
                type="button"
                onClick={() => onChangeSubsonic(hz)}
                className={`py-0.5 text-[8.5px] font-mono-console font-bold rounded border transition-all ${
                  subsonicHz === hz
                    ? 'bg-[#102029] text-cyan-300 border-cyan-500 shadow-sm'
                    : 'bg-[#151A24] text-slate-400 hover:text-slate-200 border-[#222A3A]'
                }`}
              >
                {hz === 0 ? 'OFF' : `${hz}`}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Peak Limiter + Gain Reduction Meter */}
        <div className="flex items-center justify-between bg-[#0B0D12] border border-[#1F2633] p-1.5 rounded">
          <div className="flex flex-col">
            <span className="text-[9.5px] font-mono-console font-bold text-slate-200">
              {t.outdoorPro.limiter}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className={`w-2 h-2 rounded-full ${limiterEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-red-500 led-glow-red animate-pulse'}`} />
              <span className="text-[9px] font-mono-console text-slate-400">
                {limiterEnabled ? (limiterReductionDb > 0.3 ? `GR: -${limiterReductionDb.toFixed(1)}dB` : 'ACTIVE • CLEAN') : 'BYPASSED'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLimiter}
            className={`px-3 py-1 text-[10px] font-mono-console font-bold rounded border transition-all shadow-md ${
              limiterEnabled
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600 shadow-[0_0_8px_rgba(0,230,118,0.25)]'
                : 'bg-[#2B1414] text-red-300 border-red-500 shadow-[0_0_8px_rgba(239,68,68,0.25)]'
            }`}
          >
            {limiterEnabled ? 'LIMITER ON' : 'LIMITER OFF'}
          </button>
        </div>
      </div>
    </div>
  );
};
