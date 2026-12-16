import React, { useEffect, useState } from 'react';

interface StudioSplashIntroProps {
  onComplete: () => void;
}

/**
 * TK EQ-Master premium logo reveal.
 * Intentionally isolated from the DSP/audio engine: visual-only startup layer.
 */
export const StudioSplashIntro: React.FC<StudioSplashIntroProps> = ({ onComplete }) => {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const revealTimer = window.setTimeout(() => setLeaving(true), 1850);
    const finishTimer = window.setTimeout(onComplete, 2350);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onComplete]);

  return (
    <div
      aria-label="TK EQ-Master"
      className={`tk-eq-splash fixed inset-0 z-[100] flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#050607] transition-opacity duration-500 ease-out ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      <style>{`
        @keyframes tk-logo-arrive {
          0% { opacity: 0; transform: scale(.88); filter: blur(9px) brightness(.55); }
          58% { opacity: 1; transform: scale(1.025); filter: blur(0) brightness(1.18); }
          100% { opacity: 1; transform: scale(1); filter: blur(0) brightness(1); }
        }
        @keyframes tk-ring-open {
          0% { opacity: 0; transform: scale(.78) rotate(-28deg); }
          55% { opacity: .85; }
          100% { opacity: .42; transform: scale(1) rotate(0deg); }
        }
        @keyframes tk-ring-turn {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes tk-logo-sheen {
          0%, 28% { transform: translateX(-180%) skewX(-20deg); opacity: 0; }
          42% { opacity: .7; }
          70%, 100% { transform: translateX(180%) skewX(-20deg); opacity: 0; }
        }
        @keyframes tk-halo-breathe {
          0%, 100% { opacity: .22; transform: scale(.96); }
          50% { opacity: .5; transform: scale(1.04); }
        }
        .tk-logo-image { animation: tk-logo-arrive 1050ms cubic-bezier(.2,.75,.25,1) both; }
        .tk-logo-ring { animation: tk-ring-open 1100ms cubic-bezier(.2,.7,.2,1) both; }
        .tk-logo-ring-turn { animation: tk-ring-turn 14s linear infinite; }
        .tk-logo-sheen { animation: tk-logo-sheen 2.2s ease-in-out 350ms both; }
        .tk-logo-halo { animation: tk-halo-breathe 2.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .tk-logo-image, .tk-logo-ring, .tk-logo-ring-turn, .tk-logo-sheen, .tk-logo-halo {
            animation: none !important;
          }
        }
      `}</style>

      {/* Deep graphite stage with a restrained titanium halo. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(125,132,137,.12)_0%,rgba(34,39,43,.055)_34%,transparent_68%)]" />
      <div className="tk-logo-halo pointer-events-none absolute h-[min(78vw,430px)] w-[min(78vw,430px)] rounded-full bg-[radial-gradient(circle,rgba(180,151,103,.16)_0%,rgba(130,140,145,.06)_42%,transparent_70%)] blur-2xl" />

      <div className="relative flex h-[min(76vw,390px)] w-[min(76vw,390px)] items-center justify-center">
        {/* Fine concentric rings, like a precision audio instrument bezel. */}
        <div className="tk-logo-ring absolute inset-[3%] rounded-full border border-[#b9a17a]/40 shadow-[0_0_28px_rgba(176,151,111,.12),inset_0_0_24px_rgba(176,151,111,.06)]" />
        <div className="tk-logo-ring-turn absolute inset-[8%] rounded-full border border-dashed border-[#9ca5a8]/25" />
        <div className="tk-logo-ring absolute inset-[13%] rounded-full border border-[#d8d1c3]/15" />
        <div className="absolute inset-[1%] rounded-full border border-white/[.035]" />

        {/* App identity only — no tagline, status, meter or loading text. */}
        <div className="relative z-10 flex h-[58%] w-[58%] items-center justify-center overflow-hidden rounded-[27%] bg-[#0b0e10] shadow-[0_18px_65px_rgba(0,0,0,.78),0_0_38px_rgba(191,161,111,.13),inset_0_1px_0_rgba(255,255,255,.16)] ring-1 ring-[#c3ad88]/45">
          <img
            src="/assets/aistudio/1797365044439_e389abaa.jpg"
            alt="TK EQ-Master logo"
            className="tk-logo-image h-full w-full object-contain"
            draggable={false}
          />
          <span className="tk-logo-sheen pointer-events-none absolute inset-y-0 left-0 w-[34%] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10" />
        </div>

        {/* Single restrained metallic highlight moving around the outer bezel. */}
        <div className="tk-logo-ring-turn pointer-events-none absolute inset-[3%] rounded-full">
          <span className="absolute left-1/2 top-[-2px] h-1 w-12 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-[#e7d2a8] to-transparent shadow-[0_0_12px_rgba(231,210,168,.8)]" />
        </div>
      </div>
    </div>
  );
};
