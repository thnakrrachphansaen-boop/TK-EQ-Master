import React, { useState, useRef, useEffect } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { TranslationDictionary } from '../../i18n/translations';

interface TouchLockOverlayProps {
  isLocked: boolean;
  t: TranslationDictionary;
  onUnlock: () => void;
}

export const TouchLockOverlay: React.FC<TouchLockOverlayProps> = ({
  isLocked,
  t,
  onUnlock
}) => {
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [isPressing, setIsPressing] = useState<boolean>(false);
  const holdStartRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const HOLD_DURATION_MS = 1400; // 1.4 seconds intentional hold

  const startHold = (e: React.PointerEvent) => {
    e.stopPropagation();
    setIsPressing(true);
    holdStartRef.current = performance.now();

    const checkHold = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setHoldProgress(pct);

      if (pct >= 100) {
        setIsPressing(false);
        holdStartRef.current = null;
        setHoldProgress(0);
        onUnlock();
        return;
      }

      animFrameRef.current = requestAnimationFrame(checkHold);
    };

    animFrameRef.current = requestAnimationFrame(checkHold);
  };

  const endHold = (e?: React.PointerEvent) => {
    e?.stopPropagation();
    setIsPressing(false);
    holdStartRef.current = null;
    setHoldProgress(0);
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  if (!isLocked) return null;

  return (
    <div
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.unlock-trigger-btn')) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[0.5px] pointer-events-auto select-none flex flex-col justify-end p-3"
    >
      {/* Top Banner Security Notice */}
      <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-[#12151D]/95 border border-red-500/70 shadow-2xl rounded-full px-3.5 py-1.5 flex items-center gap-2 pointer-events-none">
        <span className="w-2 h-2 rounded-full bg-red-500 led-glow-red animate-pulse shrink-0" />
        <span className="text-[11px] font-ui-i18n text-red-300 font-bold tracking-wide flex items-center gap-1.5 whitespace-nowrap">
          <Lock className="w-3 h-3 text-red-400 shrink-0" />
          {t.lockOverlay.banner}
        </span>
      </div>

      {/* Floating Safety Hold-to-Unlock Control (Bottom-Right) */}
      <div className="self-end flex flex-col items-end gap-1.5 mb-2 mr-2">
        <div className="text-[10px] font-ui-i18n text-slate-300 bg-[#090C10]/90 px-2.5 py-1 rounded border border-[#232938] shadow-md pointer-events-none">
          {isPressing ? t.lockOverlay.unlocking(Math.round(holdProgress)) : t.lockOverlay.pressAndHold}
        </div>

        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={endHold}
          onPointerCancel={endHold}
          onPointerLeave={endHold}
          className="unlock-trigger-btn relative px-4 py-2 bg-gradient-to-r from-red-950 via-[#1C1F2B] to-[#121620] hover:from-red-900 border-2 border-red-500 text-slate-100 font-ui-i18n font-bold text-xs rounded-lg shadow-[0_0_20px_rgba(239,68,68,0.35)] flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] overflow-hidden"
        >
          <div
            className="absolute left-0 top-0 bottom-0 bg-red-600/50 transition-all pointer-events-none"
            style={{ width: `${holdProgress}%` }}
          />

          <Lock className="w-3.5 h-3.5 text-red-400 relative z-10" />
          <span className="relative z-10 whitespace-nowrap">
            {t.lockOverlay.holdToUnlock}
          </span>
          <Unlock className="w-3.5 h-3.5 text-slate-400 relative z-10" />
        </button>
      </div>
    </div>
  );
};
