import React, { useEffect, useState } from 'react';
import { Sparkles, Activity, Radio, Volume2 } from 'lucide-react';
import { TranslationDictionary } from '../../i18n/translations';

interface StudioSplashIntroProps {
  t: TranslationDictionary;
  onComplete: () => void;
}

export const StudioSplashIntro: React.FC<StudioSplashIntroProps> = ({ t, onComplete }) => {
  const [phase, setPhase] = useState<'booting' | 'analyzing' | 'ready'>('booting');
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    const startTime = Date.now();
    const duration = 2200; // 2.2 seconds startup animation

    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const p = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(p);

      if (p > 65) {
        setPhase('analyzing');
      }

      if (p >= 100) {
        clearInterval(timer);
        setTimeout(() => {
          onComplete();
        }, 350);
      }
    }, 30);

    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 bg-[#090B0F] flex flex-col items-center justify-center p-4 select-none font-mono-console text-slate-100 animate-fade-in">
      {/* Background ambient glowing studio console rings */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
        <div className="w-[420px] h-[420px] rounded-full bg-gradient-to-r from-orange-600/10 via-amber-500/10 to-emerald-500/15 blur-3xl animate-pulse" />
        <div className="absolute w-[280px] h-[280px] rounded-full border border-orange-500/20 animate-ping opacity-25 duration-1000" />
      </div>

      <div className="relative z-10 flex flex-col items-center max-w-md w-full bg-[#12151D]/90 border border-[#2A3242] rounded-2xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.9)] backdrop-blur-xl">
        {/* App Icon Glow Emblem */}
        <div className="relative mb-4 group">
          <div className="absolute -inset-1 bg-gradient-to-r from-orange-500 to-emerald-500 rounded-2xl blur opacity-60 animate-pulse" />
          <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-orange-400/60 shadow-2xl bg-[#090B0E]">
            <img
              src="/assets/aistudio/1797365044439_e389abaa.jpg"
              alt="TK EQ Master"
              className="w-full h-full object-cover scale-[1.58]"
            />
          </div>
        </div>

        {/* Studio Branding */}
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xl font-display-console font-bold tracking-wider uppercase bg-gradient-to-r from-amber-200 via-orange-400 to-amber-100 bg-clip-text text-transparent">
            TK EQ Master
          </span>
          <span className="px-2 py-0.5 text-[9px] font-bold font-ui-i18n bg-amber-500/20 text-amber-300 border border-amber-500/50 rounded-full flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5" /> {t.studioBadge}
          </span>
        </div>
        <span className="text-[10px] font-ui-i18n text-slate-400 tracking-tight mb-5">
          {t.appSubtitle}
        </span>

        {/* Live Animated Frequency Spectrum Bars */}
        <div className="flex items-end justify-center gap-1 h-12 w-full px-4 mb-6 bg-[#08090C] rounded-xl border border-[#1E2432] py-2 shadow-inner">
          {Array.from({ length: 24 }).map((_, i) => {
            const h = Math.round(
              15 + 75 * Math.abs(Math.sin((progress * 0.08) + (i * 0.4))) * (0.4 + 0.6 * Math.random())
            );
            const isRed = i > 19;
            const isAmber = i > 14 && !isRed;
            return (
              <div
                key={i}
                className="flex-1 rounded-[2px] transition-all duration-75"
                style={{
                  height: `${h}%`,
                  backgroundColor: isRed ? '#EF4444' : isAmber ? '#FF9800' : '#00E676',
                  boxShadow: isRed ? '0 0 6px #EF4444' : isAmber ? '0 0 6px #FF9800' : '0 0 6px #00E676'
                }}
              />
            );
          })}
        </div>

        {/* DSP Status Readout */}
        <div className="w-full flex items-center justify-between text-[10px] font-mono-console text-slate-300 mb-2 px-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 led-glow-green animate-ping" />
            <span className="text-amber-300">
              {phase === 'booting' ? 'INITIALIZING STUDIO DSP KERNEL...' : 'CALIBRATING 30-BAND MASTER EQ & RTA...'}
            </span>
          </div>
          <span className="text-cyan-400 font-bold tabular-nums">{progress}%</span>
        </div>

        {/* Progress Bar Track */}
        <div className="w-full h-2 bg-[#090A0D] rounded-full border border-[#1E2432] overflow-hidden p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-orange-500 transition-all duration-75 shadow-[0_0_10px_rgba(255,152,0,0.6)]"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Footer Hardware Info */}
        <div className="flex items-center gap-4 mt-4 text-[9px] font-mono-console text-slate-500">
          <span className="flex items-center gap-1"><Activity className="w-3 h-3 text-emerald-400" /> 48 kHz / 24-Bit</span>
          <span className="flex items-center gap-1"><Radio className="w-3 h-3 text-cyan-400" /> 60-Band RTA</span>
          <span className="flex items-center gap-1"><Volume2 className="w-3 h-3 text-amber-400" /> Dual VU</span>
        </div>
      </div>
    </div>
  );
};
