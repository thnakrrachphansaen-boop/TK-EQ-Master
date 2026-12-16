import React, { useEffect, useState } from 'react';
import { Activity, AudioWaveform, Check, Radio, SlidersHorizontal, Volume2 } from 'lucide-react';
import { TranslationDictionary } from '../../i18n/translations';

interface StudioSplashIntroProps {
  t: TranslationDictionary;
  onComplete: () => void;
}

const bootStages = [
  { at: 0, label: 'POWERING THE CONTROL SURFACE' },
  { at: 34, label: 'LOADING AUDIO PROCESSING INTERFACE' },
  { at: 72, label: 'PREPARING THE MASTERING CONSOLE' },
  { at: 100, label: 'STUDIO INTERFACE READY' }
];

export const StudioSplashIntro: React.FC<StudioSplashIntroProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const duration = 2600;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;

    const timer = window.setInterval(() => {
      const next = Math.min(100, Math.round(((Date.now() - startedAt) / duration) * 100));
      setProgress(next);

      if (next >= 100) {
        window.clearInterval(timer);
        finishTimer = window.setTimeout(onComplete, 420);
      }
    }, 32);

    return () => {
      window.clearInterval(timer);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [onComplete]);

  const stage = [...bootStages].reverse().find(item => progress >= item.at) ?? bootStages[0];

  return (
    <div className="fixed inset-0 z-[100] isolate flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#07090b] px-4 py-6 text-[#e9e5dc] select-none">
      <style>{`
        @keyframes tk-spectrum-rise {
          0% { transform: scaleY(.18); opacity: .48; }
          100% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes tk-light-sweep {
          0% { transform: translateX(-130%) skewX(-18deg); opacity: 0; }
          20% { opacity: .55; }
          65% { opacity: .22; }
          100% { transform: translateX(250%) skewX(-18deg); opacity: 0; }
        }
        @keyframes tk-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes tk-led-breathe {
          0%, 100% { opacity: .45; box-shadow: 0 0 4px rgba(190,145,75,.25); }
          50% { opacity: 1; box-shadow: 0 0 12px rgba(218,170,95,.75); }
        }
        @media (prefers-reduced-motion: reduce) {
          .tk-motion { animation: none !important; transition: none !important; }
        }
      `}</style>

      {/* Restrained architectural background: graphite grid, soft titanium light and instrument rings. */}
      <div className="pointer-events-none absolute inset-0 opacity-[.16]" style={{ backgroundImage: 'linear-gradient(rgba(180,155,115,.13) 1px, transparent 1px), linear-gradient(90deg, rgba(180,155,115,.13) 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(173,126,61,.13)_0%,rgba(173,126,61,.035)_42%,transparent_70%)]" />
      <div className="pointer-events-none absolute -bottom-52 -right-28 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(105,125,126,.10)_0%,transparent_68%)]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[min(86vw,560px)] w-[min(86vw,560px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#b18a52]/[.09]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[min(70vw,450px)] w-[min(70vw,450px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#b18a52]/[.10] tk-motion" style={{ animation: 'tk-orbit 48s linear infinite' }} />

      <main className="relative z-10 w-full max-w-[470px] overflow-hidden rounded-[26px] border border-[#4a4438]/80 bg-[linear-gradient(145deg,rgba(29,31,32,.98),rgba(13,15,17,.99)_58%,rgba(9,11,13,.99))] shadow-[0_32px_100px_rgba(0,0,0,.78),inset_0_1px_0_rgba(255,255,255,.07)]">
        <div className="h-[3px] w-full bg-[linear-gradient(90deg,transparent,#927448_18%,#e0bd7d_50%,#927448_82%,transparent)]" />

        <div className="px-6 pb-6 pt-6 sm:px-8 sm:pb-7 sm:pt-7">
          {/* Hardware identity plate */}
          <header className="flex items-center justify-between gap-3 border-b border-white/[.08] pb-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#a88a5a]/60 bg-[linear-gradient(145deg,#30302c,#111416)] shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_5px_18px_rgba(0,0,0,.55)]">
                <img src="/assets/aistudio/1797365044439_e389abaa.jpg" alt="TK EQ-Master" className="h-full w-full object-cover scale-[1.45]" />
                <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" />
              </div>
              <div className="min-w-0">
                <div className="truncate font-display-console text-[17px] font-bold tracking-[.13em] text-[#eee8db]">TK EQ-MASTER</div>
                <div className="mt-1 text-[8px] font-semibold tracking-[.25em] text-[#a98d61]">PROFESSIONAL AUDIO SYSTEM</div>
              </div>
            </div>
            <div className="shrink-0 rounded-md border border-[#8f754e]/40 bg-[#9a7842]/[.09] px-2.5 py-1.5 text-[8px] font-bold tracking-[.18em] text-[#c6a875]">REFERENCE</div>
          </header>

          {/* Main studio title */}
          <section className="pt-7 text-center">
            <div className="mb-3 flex items-center justify-center gap-2 text-[8px] font-semibold tracking-[.32em] text-[#8c8980]">
              <span className="h-px w-8 bg-[#8f754e]/60" />
              PRECISION AUDIO ENGINE
              <span className="h-px w-8 bg-[#8f754e]/60" />
            </div>
            <h1 className="font-display-console text-[clamp(27px,7vw,36px)] font-semibold leading-none tracking-[.12em] text-transparent bg-clip-text bg-[linear-gradient(180deg,#fff4d9_0%,#cbb58c_48%,#88704d_100%)]">
              MASTER YOUR SOUND
            </h1>
            <p className="mt-3 text-[10px] tracking-[.10em] text-[#858780]">A refined control environment for critical listening</p>
          </section>

          {/* Spectrum analyzer in a recessed instrument window */}
          <section className="relative mt-7 overflow-hidden rounded-xl border border-[#45443d] bg-[linear-gradient(180deg,#090c0d,#101414)] px-4 pb-4 pt-3 shadow-[inset_0_3px_12px_rgba(0,0,0,.9),0_1px_0_rgba(255,255,255,.04)]">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[8px] font-bold tracking-[.22em] text-[#aaa18e]">
                <Activity className="h-3 w-3 text-[#c29a5d]" />
                FREQUENCY RESPONSE
              </div>
              <div className="text-[8px] tracking-[.16em] text-[#6d776e]">LIVE VISUAL</div>
            </div>
            <div className="relative flex h-[76px] items-end gap-[3px] overflow-hidden border-b border-[#9a875e]/25 pb-1">
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between opacity-40">
                <span className="border-t border-dashed border-[#6d756a]/40" />
                <span className="border-t border-dashed border-[#6d756a]/40" />
                <span className="border-t border-dashed border-[#6d756a]/40" />
              </div>
              {Array.from({ length: 36 }).map((_, index) => {
                const height = 18 + Math.round((Math.abs(Math.sin(index * 1.71) * Math.cos(index * .37)) * 58) + ((index % 5) * 3));
                const tone = index > 29 ? '#b77b4d' : index > 23 ? '#c49a5d' : '#8d9b83';
                return (
                  <span
                    key={index}
                    className="tk-motion relative z-[1] min-w-0 flex-1 origin-bottom rounded-t-[2px]"
                    style={{ height: `${Math.min(height, 94)}%`, background: `linear-gradient(180deg,${tone},${tone}55)`, boxShadow: `0 0 7px ${tone}35`, animation: `tk-spectrum-rise ${620 + (index % 7) * 95}ms ease-in-out ${(index % 9) * -110}ms infinite alternate` }}
                  />
                );
              })}
              <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#f1d9a0]/[.08] to-transparent tk-motion" style={{ animation: 'tk-light-sweep 3.4s ease-in-out infinite' }} />
            </div>
            <div className="mt-2 flex justify-between text-[7px] tracking-[.12em] text-[#777b72]">
              <span>20 Hz</span><span>100 Hz</span><span>1 kHz</span><span>10 kHz</span><span>20 kHz</span>
            </div>
          </section>

          {/* Calm instrument-style startup status */}
          <section className="mt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#d3aa69] tk-motion" style={{ animation: 'tk-led-breathe 1.5s ease-in-out infinite' }} />
                <span className="truncate text-[9px] font-semibold tracking-[.12em] text-[#c8b99e]">{stage.label}</span>
              </div>
              <span className="shrink-0 font-mono-console text-[11px] font-bold tabular-nums text-[#d7b77e]">{progress.toString().padStart(3, '0')}%</span>
            </div>
            <div className="relative mt-3 h-[5px] overflow-hidden rounded-full border border-[#4b463b] bg-[#080a0b] p-[1px]">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#82704e,#d8b77b,#f0d9a9)] shadow-[0_0_12px_rgba(211,170,105,.42)] transition-[width] duration-100 ease-linear" style={{ width: `${progress}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-[7px] tracking-[.14em] text-[#666a65]">
              <span>INITIALIZE</span><span>CONFIGURE</span><span>READY</span>
            </div>
          </section>

          {/* Hardware feature markings */}
          <footer className="mt-6 grid grid-cols-3 divide-x divide-white/[.08] border-t border-white/[.08] pt-4">
            <div className="flex flex-col items-center gap-1.5 px-1">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#b79a6c]" />
              <span className="text-[7px] font-semibold tracking-[.15em] text-[#aaa394]">EQUALIZER</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 px-1">
              <Radio className="h-3.5 w-3.5 text-[#b79a6c]" />
              <span className="text-[7px] font-semibold tracking-[.15em] text-[#aaa394]">SIGNAL TOOLS</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 px-1">
              <Volume2 className="h-3.5 w-3.5 text-[#b79a6c]" />
              <span className="text-[7px] font-semibold tracking-[.15em] text-[#aaa394]">MASTER CONTROL</span>
            </div>
          </footer>
          <div className="mt-5 flex items-center justify-center gap-2 text-[7px] tracking-[.22em] text-[#66675f]">
            <Check className="h-3 w-3 text-[#9b9b79]" />
            DESIGNED FOR PRECISION LISTENING
          </div>
        </div>
        <div className="h-[2px] w-full bg-[linear-gradient(90deg,transparent,#766044_50%,transparent)]" />
      </main>
    </div>
  );
};
