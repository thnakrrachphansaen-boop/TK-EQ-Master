import React, { useEffect } from 'react';

interface StudioSplashIntroProps {
  t?: unknown;
  onComplete: () => void;
}

/**
 * One branded launch signature for the web surface.
 * Android's native launch screen remains a static hand-off; this is the
 * only animated intro, and it never touches the audio engine or playback.
 */
export const StudioSplashIntro: React.FC<StudioSplashIntroProps> = ({ onComplete }) => {
  useEffect(() => {
    const finish = window.setTimeout(onComplete, 2550);
    return () => window.clearTimeout(finish);
  }, [onComplete]);

  return (
    <div
      className="tk-signature-splash fixed inset-0 z-[100] isolate flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#050608] select-none"
      role="presentation"
      aria-label="TK EQ-Master"
    >
      <style>{`
        @keyframes tk-signature-in {
          0% { opacity: 1; }
          78% { opacity: 1; }
          100% { opacity: 0; visibility: hidden; }
        }
        @keyframes tk-ring-form {
          0% { opacity: 0; transform: scale(.72) rotate(-32deg); }
          22% { opacity: .28; }
          68% { opacity: .92; transform: scale(1) rotate(0deg); }
          100% { opacity: .72; transform: scale(1.025) rotate(8deg); }
        }
        @keyframes tk-ring-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes tk-logo-reveal {
          0% { opacity: 0; transform: scale(.92); filter: brightness(.55) blur(5px); }
          36% { opacity: 1; transform: scale(1); filter: brightness(1.12) blur(0); }
          70% { filter: brightness(1.22) drop-shadow(0 0 22px rgba(205,171,116,.22)); }
          100% { opacity: 1; transform: scale(1.015); filter: brightness(1.04); }
        }
        @keyframes tk-metal-sweep {
          0%, 22% { transform: translateX(-180%) skewX(-18deg); opacity: 0; }
          34% { opacity: .0; }
          52% { opacity: .82; }
          74% { opacity: .12; }
          100% { transform: translateX(180%) skewX(-18deg); opacity: 0; }
        }
        @keyframes tk-core-glow {
          0%, 100% { opacity: .28; transform: scale(.82); }
          55% { opacity: .82; transform: scale(1.08); }
        }
        .tk-signature-splash { animation: tk-signature-in 2.55s cubic-bezier(.4,0,.2,1) both; }
        .tk-signature-ring { animation: tk-ring-form 1.8s cubic-bezier(.16,.75,.25,1) both; }
        .tk-signature-orbit { animation: tk-ring-orbit 18s linear infinite; }
        .tk-signature-logo { animation: tk-logo-reveal 1.55s cubic-bezier(.16,.75,.25,1) .18s both; }
        .tk-signature-shine { animation: tk-metal-sweep 1.65s ease-in-out .42s both; }
        .tk-signature-glow { animation: tk-core-glow 1.9s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .tk-signature-splash, .tk-signature-ring, .tk-signature-orbit,
          .tk-signature-logo, .tk-signature-shine, .tk-signature-glow {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
          }
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(111,100,79,.13)_0%,rgba(20,22,24,.07)_34%,transparent_68%)]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[min(78vw,520px)] w-[min(78vw,520px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#b69a6d]/10" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[min(66vw,440px)] w-[min(66vw,440px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#b69a6d]/[.12] tk-signature-orbit" />

      <div className="relative flex aspect-square w-[min(72vw,390px)] items-center justify-center">
        <div className="tk-signature-glow pointer-events-none absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgba(197,159,99,.24)_0%,rgba(125,113,89,.08)_42%,transparent_72%)] blur-2xl" />
        <div className="tk-signature-ring absolute inset-0 rounded-full p-[1.5px]" style={{ background: 'conic-gradient(from 10deg, transparent 0deg, rgba(177,145,95,.12) 48deg, rgba(235,211,165,.95) 112deg, rgba(125,105,75,.18) 178deg, transparent 236deg, rgba(202,174,126,.72) 306deg, transparent 360deg)', maskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 0.5px))', WebkitMaskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 0.5px))' }} />
        <div className="tk-signature-ring absolute inset-[7%] rounded-full border border-[#c4a777]/25" />
        <div className="tk-signature-ring absolute inset-[14%] rounded-full border border-[#e4d0a8]/[.13]" />

        <div className="tk-signature-logo relative z-10 flex h-[58%] w-[58%] items-center justify-center overflow-hidden rounded-[24%] border border-[#b69b70]/35 bg-[linear-gradient(145deg,#25282a,#090b0d_68%)] p-[5%] shadow-[0_18px_70px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,255,255,.16)]">
          <img
            src="/assets/aistudio/1797365044439_e389abaa.jpg"
            alt="TK EQ-Master"
            className="h-full w-full object-contain"
            draggable={false}
          />
          <div className="tk-signature-shine pointer-events-none absolute inset-y-[-25%] left-0 w-[42%] bg-[linear-gradient(90deg,transparent,rgba(255,245,220,.72),transparent)] blur-[2px]" />
          <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10" />
        </div>
      </div>
    </div>
  );
};
