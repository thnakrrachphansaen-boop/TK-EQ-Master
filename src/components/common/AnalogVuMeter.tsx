import React, { useEffect, useRef } from 'react';

interface AnalogVuMeterProps {
  channel: 'L' | 'R';
  needlePosition: number; // 0 to 100%
  dbValue: number; // displayed dBFS
  title?: string;
  peakDb?: number;
  width?: number;
  height?: number;
}

export const AnalogVuMeter: React.FC<AnalogVuMeterProps> = React.memo(({
  channel,
  needlePosition,
  dbValue,
  title = 'VU',
  peakDb,
  width = 170,
  height = 95
}) => {
  const clampedTarget = Math.max(0, Math.min(100, needlePosition));
  const peakDbRef = useRef<number | undefined>(peakDb);
  peakDbRef.current = peakDb;
  const targetPosRef = useRef<number>(clampedTarget);
  const currentPosRef = useRef<number>(clampedTarget);
  const velocityRef = useRef<number>(0);
  const needleGroupRef = useRef<SVGGElement | null>(null);
  const shadowLineRef = useRef<SVGLineElement | null>(null);
  const shaftLineRef = useRef<SVGLineElement | null>(null);
  const overloadLedRef = useRef<SVGCircleElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  targetPosRef.current = clampedTarget;

  // 60/120fps zero-re-render mechanical needle interpolation with spring-damper curve
  useEffect(() => {
    let active = true;

    const applyTransform = (pos: number) => {
      const angle = -43 + (pos / 100) * 86;
      if (needleGroupRef.current) {
        needleGroupRef.current.setAttribute('transform', `rotate(${angle.toFixed(2)}, 80, 84)`);
      }
      if (shadowLineRef.current) {
        // Subtle parallax shadow offset based on needle swing
        const shadowOffset = (angle / 43) * 1.1;
        shadowLineRef.current.setAttribute('x1', (81.2 + shadowOffset).toFixed(2));
        shadowLineRef.current.setAttribute('x2', (81.2 + shadowOffset).toFixed(2));
      }
      if (shaftLineRef.current) {
        shaftLineRef.current.setAttribute('stroke', pos > 79 ? '#FCA5A5' : '#E2E8F0');
      }
      if (overloadLedRef.current) {
        overloadLedRef.current.setAttribute('fill-opacity', peakDbRef.current !== undefined ? (peakDbRef.current >= 0 ? '0.98' : '0.12') : (pos > 78 ? '0.95' : '0.18'));
      }
    };

    const tick = (now: number) => {
      if (!active) return;

      const dt = lastTimeRef.current > 0 ? Math.min(0.05, Math.max(0.002, (now - lastTimeRef.current) / 1000)) : 0.016;
      lastTimeRef.current = now;

      const target = targetPosRef.current;
      let pos = currentPosRef.current;
      let vel = velocityRef.current;

      const diff = target - pos;
      if (Math.abs(diff) > 0.02 || Math.abs(vel) > 0.05) {
        const rising = diff >= 0;
        // Smooth follow-through on top of engine's ANSI C16.5 ballistics (zero step aliasing)
        const omega = rising ? 28.0 : 21.0;
        const zeta = rising ? 0.86 : 0.96;
        const accel = omega * omega * diff - 2 * zeta * omega * vel;
        vel += accel * dt;
        pos += vel * dt;

        if (pos < 0) {
          pos = 0;
          if (vel < 0) vel = 0;
        } else if (pos > 100) {
          pos = 100;
          if (vel > 0) vel = 0;
        }

        currentPosRef.current = pos;
        velocityRef.current = vel;
        applyTransform(pos);
      } else if (pos !== target) {
        currentPosRef.current = target;
        velocityRef.current = 0;
        applyTransform(target);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    applyTransform(currentPosRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      lastTimeRef.current = 0;
    };
  }, []);

  const initialAngle = -43 + (clampedTarget / 100) * 86;

  return (
    <div
      className="relative rounded-md overflow-hidden console-panel border border-[#384155] shadow-lg flex flex-col items-center justify-between p-1.5"
      style={{ width, height }}
    >
      {/* Warm Incandescent Backlight Glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FFF5DC]/15 via-[#FFE4A0]/5 to-transparent pointer-events-none" />

      {/* Meter Header: Channel indicator and VU label */}
      <div className="relative z-10 w-full flex items-center justify-between px-2 pt-0.5">
        <span className="text-[10px] font-bold font-mono-console text-amber-500 bg-[#0C0E13] px-1 rounded border border-[#252C3B]">
          {channel}
        </span>
        <span className="text-[9px] font-bold tracking-widest text-[#B39352] uppercase font-display-console">
          {title}
        </span>
        <span className="text-[9px] font-mono-console text-slate-400 tabular-nums">
          {dbValue > -55 ? `${dbValue.toFixed(1)} dB` : '-∞'}
        </span>
      </div>

      {/* Skeuomorphic Dial Face with curved scale */}
      <svg
        viewBox="0 0 160 90"
        className="w-full h-full relative z-0 overflow-visible"
      >
        <defs>
          <radialGradient id={`vuGlow-${channel}`} cx="50%" cy="100%" r="90%">
            <stop offset="0%" stopColor="#FFE082" stopOpacity="0.3" />
            <stop offset="70%" stopColor="#D4A747" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#1E232E" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Dial Face Plate */}
        <rect x="6" y="6" width="148" height="78" rx="4" fill={`url(#vuGlow-${channel})`} />

        {/* Curved Scale Arc */}
        <path
          d="M 24 55 A 70 70 0 0 1 114 26"
          fill="none"
          stroke="#C2C9D6"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Red Overload Zone Arc (+0 to +3 dB) */}
        <path
          d="M 114 26 A 70 70 0 0 1 136 38"
          fill="none"
          stroke="#EF4444"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Scale Ticks and Text */}
        <text x="24" y="66" fill="#8E99AC" fontSize="6" fontFamily="monospace">-20</text>
        <text x="44" y="47" fill="#8E99AC" fontSize="6" fontFamily="monospace">-10</text>
        <text x="68" y="36" fill="#8E99AC" fontSize="6" fontFamily="monospace">-5</text>
        <text x="92" y="30" fill="#8E99AC" fontSize="6" fontFamily="monospace">-3</text>
        <text x="112" y="22" fill="#EF4444" fontSize="7" fontWeight="bold" fontFamily="monospace">0</text>
        <text x="132" y="32" fill="#EF4444" fontSize="6" fontFamily="monospace">+3</text>

        {/* Peak Overload Jewel Indicator */}
        <circle
          ref={overloadLedRef}
          cx="142"
          cy="18"
          r="2.4"
          fill="#EF4444"
          fillOpacity={peakDb !== undefined ? (peakDb >= 0 ? '0.98' : '0.12') : (clampedTarget > 78 ? '0.95' : '0.18')}
        />

        {/* 100% Mark / 0 VU Line */}
        <line x1="114" y1="23" x2="114" y2="29" stroke="#EF4444" strokeWidth="1.5" />

        {/* Needle Assembly driven smoothly at native refresh rate via RAF */}
        <g ref={needleGroupRef} transform={`rotate(${initialAngle}, 80, 84)`}>
          {/* Shadow of needle */}
          <line
            ref={shadowLineRef}
            x1="81.2"
            y1="85"
            x2="81.2"
            y2="18"
            stroke="rgba(0,0,0,0.42)"
            strokeWidth="1.3"
          />
          {/* Needle */}
          <line
            ref={shaftLineRef}
            x1="80"
            y1="84"
            x2="80"
            y2="16"
            stroke={clampedTarget > 79 ? '#FCA5A5' : '#E2E8F0'}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          {/* Needle red tip */}
          <line x1="80" y1="16" x2="80" y2="24" stroke="#EF4444" strokeWidth="1.6" strokeLinecap="round" />
        </g>

        {/* Needle Center Pivot Cap */}
        <circle cx="80" cy="84" r="8" fill="#181C24" stroke="#3D4559" strokeWidth="1.5" />
        <circle cx="80" cy="84" r="3" fill="#D4A747" />
      </svg>

      {/* Glass Reflection Highlight */}
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/10 pointer-events-none rounded" />
    </div>
  );
});

AnalogVuMeter.displayName = 'AnalogVuMeter';
