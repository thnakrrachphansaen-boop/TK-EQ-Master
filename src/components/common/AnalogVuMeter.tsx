import React from 'react';

interface AnalogVuMeterProps {
  channel: 'L' | 'R';
  needlePosition: number; // 0 to 100%
  dbValue: number; // -60 to +6 dB
  width?: number;
  height?: number;
}

export const AnalogVuMeter: React.FC<AnalogVuMeterProps> = React.memo(({
  channel,
  needlePosition,
  dbValue,
  width = 170,
  height = 95
}) => {
  // Convert 0..100% position to needle angle (-45deg to +45deg)
  const clamped = Math.max(0, Math.min(100, needlePosition));
  const angle = -42 + (clamped / 100) * 84;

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
          VU
        </span>
        <span className="text-[9px] font-mono-console text-slate-400">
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

        {/* 100% Mark / 0 VU Line */}
        <line x1="114" y1="23" x2="114" y2="29" stroke="#EF4444" strokeWidth="1.5" />

        {/* Needle Line with dynamic pivot rotation */}
        <g transform={`rotate(${angle}, 80, 84)`} style={{ transition: 'transform 80ms ease-out' }}>
          {/* Shadow of needle */}
          <line x1="81" y1="85" x2="81" y2="18" stroke="rgba(0,0,0,0.4)" strokeWidth="1.2" />
          {/* Needle */}
          <line
            x1="80"
            y1="84"
            x2="80"
            y2="16"
            stroke={clamped > 80 ? '#EF4444' : '#E2E8F0'}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Needle red tip */}
          <line x1="80" y1="16" x2="80" y2="24" stroke="#EF4444" strokeWidth="1.5" />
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
