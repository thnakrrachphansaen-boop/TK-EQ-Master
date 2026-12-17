import React from 'react';
import { ConsoleTab, AbCompareMode, AudioHealthOverallStatus, SystemCaptureStatus } from '../../types/dsp';
import {
  LANGUAGE_OPTIONS,
  LanguageCode,
  TranslationDictionary
} from '../../i18n/translations';
import {
  Sparkles,
  Volume2,
  Music,
  Sliders,
  Waves,
  Activity,
  Radio,
  Cpu,
  Disc3,
  Undo2,
  Redo2,
  Lock,
  Unlock,
  Layers,
  Router,
  BarChart3,
  LayoutDashboard,
  Globe,
  QrCode
} from 'lucide-react';

interface ConsoleHeaderProps {
  activeTab: ConsoleTab;
  language: LanguageCode;
  t: TranslationDictionary;
  masterDspOn: boolean;
  superDspOn?: boolean;
  mbcActive: boolean;
  fftData: Uint8Array<ArrayBuffer> | null;
  abCompareMode: AbCompareMode;
  canUndo: boolean;
  canRedo: boolean;
  isTouchLocked: boolean;
  ledBarEnabled: boolean;
  rtaOverlayEnabled: boolean;
  audioHealthStatus: AudioHealthOverallStatus;
  isLineInActive: boolean;
  systemCaptureStatus: SystemCaptureStatus;
  onSelectTab: (tab: ConsoleTab) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleMasterDsp: () => void;
  onToggleSuperDsp?: () => void;
  onToggleAbCompare: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleTouchLock: () => void;
  onToggleLedBar: () => void;
  onToggleRtaOverlay: () => void;
  onOpenQrShare: () => void;
  onOpenDiagnostics: () => void;
}

export const ConsoleHeader: React.FC<ConsoleHeaderProps> = React.memo(({
  activeTab,
  language,
  t,
  masterDspOn,
  superDspOn = false,
  mbcActive,
  fftData,
  abCompareMode,
  canUndo,
  canRedo,
  isTouchLocked,
  ledBarEnabled,
  rtaOverlayEnabled,
  audioHealthStatus,
  isLineInActive,
  systemCaptureStatus,
  onSelectTab,
  onChangeLanguage,
  onToggleMasterDsp,
  onToggleSuperDsp,
  onToggleAbCompare,
  onUndo,
  onRedo,
  onToggleTouchLock,
  onToggleLedBar,
  onToggleRtaOverlay,
  onOpenQrShare,
  onOpenDiagnostics
}) => {
  // Navigation tabs with icons (all directly accessible)
  const tabs: { id: ConsoleTab; label: string; icon: React.ReactNode }[] = [
    { id: 'MIXER', label: t.tabs.MIXER, icon: <Sliders className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'EQ 30', label: t.tabs['EQ 30'], icon: <Activity className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'PARAM', label: t.tabs.PARAM, icon: <Waves className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'CONSOLE', label: t.tabs.CONSOLE, icon: <LayoutDashboard className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'PRESETS', label: t.tabs.PRESETS, icon: <Disc3 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'FX / DSP', label: t.tabs['FX / DSP'], icon: <Layers className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'DYNAMICS', label: t.tabs.DYNAMICS, icon: <Cpu className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'SPATIAL', label: t.tabs.SPATIAL, icon: <Radio className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'VU / SIGNAL', label: t.tabs['VU / SIGNAL'], icon: <Volume2 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'XOVER', label: t.tabs.XOVER, icon: <Waves className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'SUB LAB', label: t.tabs['SUB LAB'], icon: <Music className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'ROUTING', label: t.tabs.ROUTING, icon: <Router className="w-3.5 h-3.5 shrink-0" /> }
  ];

  // Calculate mini visualizer bars strictly from live FFT (zero fake idle motion)
  const numMiniBars = 7;
  const miniBarHeights: number[] = [];
  let maxMini = 0;
  if (fftData && fftData.length > 0) {
    const step = Math.floor(fftData.length / (numMiniBars * 2));
    for (let i = 0; i < numMiniBars; i++) {
      const val = fftData[i * step] || 0;
      if (val > maxMini) maxMini = val;
      miniBarHeights.push(val > 1 ? Math.max(12, (val / 255) * 100) : 6);
    }
  } else {
    for (let i = 0; i < numMiniBars; i++) {
      miniBarHeights.push(6);
    }
  }

  return (
    <header className="console-header-hardware w-full bg-[#12151B] border-b border-[#2A2F3A] shadow-lg flex flex-col select-none shrink-0 z-30">
      {/* Top persistent rack bar */}
      <div className="flex items-center justify-between px-2 sm:px-3 py-1.5 landscape:py-1 landscape:px-2 gap-1.5 sm:gap-2 min-w-0">
        {/* Left: App Icon, Title and Mini Spectrum */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('MIXER')}
            className="w-7 h-7 sm:w-8 sm:h-8 landscape:w-7 landscape:h-7 rounded-[7px] overflow-hidden shrink-0 cursor-pointer focus:outline-none hover:brightness-110 transition-all"
            title="TK EQ Master"
          >
            <img
              src="/assets/aistudio/1797365044439_e389abaa.jpg"
              alt="TK EQ Master"
              className="w-full h-full object-cover scale-[1.58]"
            />
          </button>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-[11.5px] sm:text-[13px] landscape:text-[12px] font-display-console font-bold tracking-wider text-slate-100 uppercase whitespace-nowrap">
                TK EQ Master
              </span>
            </div>
            <span className="hidden sm:block text-[8.5px] font-ui-i18n text-slate-400 tracking-tight whitespace-nowrap truncate max-w-[150px]">
              {t.appSubtitle}
            </span>
          </div>

          {/* Mini Spectrum Visualizer Bars */}
          <div className="hidden md:flex landscape:hidden lg:landscape:flex items-end gap-[2px] h-3.5 px-1.5 py-0.5 bg-[#090A0D] rounded border border-[#1E2430] shrink-0">
            {miniBarHeights.map((h, i) => (
              <div
                key={i}
                className="w-1 rounded-[1px] transition-all duration-75"
                style={{
                  height: `${h}%`,
                  backgroundColor:
                    maxMini <= 1
                      ? '#1E293B'
                      : h > 75
                      ? '#EF4444'
                      : h > 50
                      ? '#FF9800'
                      : '#00E676',
                  boxShadow:
                    maxMini <= 1
                      ? 'none'
                      : h > 75
                      ? '0 0 3px #EF4444'
                      : h > 50
                      ? '0 0 3px #FF9800'
                      : '0 0 3px #00E676'
                }}
              />
            ))}
          </div>

          {isLineInActive && (
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#15231D] border border-emerald-600/80 text-[8.5px] font-mono-console font-bold text-emerald-300 shadow-[0_0_8px_rgba(0,230,118,0.28)] whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 led-glow-green animate-pulse" />
              {t.lineIn.liveBadge}
            </span>
          )}

          {systemCaptureStatus === 'active' && (
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#102029] border border-cyan-500/80 text-[8.5px] font-mono-console font-bold text-cyan-200 shadow-[0_0_8px_rgba(56,189,248,0.28)] whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              {t.lineIn.systemBadge}
            </span>
          )}
        </div>

        {/* Center: Live DSP & Audio Health Status Ticker LCD */}
        <button
          type="button"
          onClick={onOpenDiagnostics}
          className="hidden xl:flex items-center px-3 py-1 landscape:py-0.5 bg-[#0B0D10] hover:bg-[#10141C] rounded border border-[#242B38] shadow-inner max-w-md overflow-hidden cursor-pointer transition-colors"
          title={t.diagnostics.panelTitle}
        >
          <div className="flex items-center gap-2 text-[10px] font-mono-console text-[#E58C28] tracking-tight whitespace-nowrap">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                audioHealthStatus === 'optimal'
                  ? 'bg-emerald-400 led-glow-green'
                  : audioHealthStatus === 'attention'
                  ? 'bg-red-500 led-glow-red animate-pulse'
                  : 'bg-amber-500 led-glow-amber animate-pulse'
              }`}
            />
            <span className="font-ui-i18n">
              {masterDspOn
                ? abCompareMode === 'A'
                  ? `${t.headerStatus.dspPrePost} • ${t.headerStatus.mbcLabel} ${mbcActive ? t.headerStatus.on : t.headerStatus.off}`
                  : t.headerStatus.bypassActive
                : t.headerStatus.dspOffBypass}
            </span>
          </div>
        </button>

        {/* Right Hardware Control Rack: Scrollable controls + Pinned Master DSP ON */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 justify-end">
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-none min-w-0">
            {/* Single Top-Bar Language Selector Dropdown */}
            <div className="relative flex items-center bg-[#090C10] border border-[#2A3242] rounded px-1.5 py-0.5 shrink-0">
              <Globe className="w-3 h-3 text-cyan-400 mr-1 shrink-0" />
              <select
                aria-label={t.headerStatus.languageLabel}
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                className="bg-transparent text-slate-100 text-[10px] font-ui-i18n font-medium focus:outline-none cursor-pointer pr-1 py-0.5"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="bg-[#12151B] text-slate-100">
                    {opt.flag} {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 1. A/B Bypass Compare Rocker */}
            <button
              type="button"
              onClick={onToggleAbCompare}
              className={`px-2 py-0.5 sm:py-1 landscape:py-0.5 rounded border text-[9px] font-mono-console font-bold uppercase flex items-center gap-1 transition-all shadow-md whitespace-nowrap shrink-0 ${
                abCompareMode === 'A'
                  ? 'bg-[#13241C] border-[#00E676]/80 text-emerald-300 shadow-[0_0_8px_rgba(0,230,118,0.22)]'
                  : 'bg-[#291F11] border-[#FF9800]/80 text-amber-300 shadow-[0_0_8px_rgba(255,152,0,0.22)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  abCompareMode === 'A'
                    ? 'bg-emerald-400 led-glow-green'
                    : 'bg-amber-400 led-glow-amber'
                }`}
              />
              <span>A/B:</span>
              <span className={abCompareMode === 'A' ? 'text-emerald-300' : 'text-amber-300'}>
                {abCompareMode === 'A' ? t.headerStatus.tunedA : t.headerStatus.bypassB}
              </span>
            </button>


            {/* 2. Undo / Redo History Buttons */}
            <div className="flex items-center bg-[#090C10] p-0.5 rounded border border-[#1E2533] shrink-0">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className={`p-1 rounded text-slate-300 transition-colors ${
                  canUndo
                    ? 'hover:bg-[#1E2536] hover:text-white cursor-pointer'
                    : 'opacity-35 cursor-not-allowed'
                }`}
                title="Undo"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <div className="w-[1px] h-3 bg-[#1E2533] mx-0.5" />
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                className={`p-1 rounded text-slate-300 transition-colors ${
                  canRedo
                    ? 'hover:bg-[#1E2536] hover:text-white cursor-pointer'
                    : 'opacity-35 cursor-not-allowed'
                }`}
                title="Redo"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3. RTA 60 Master Overlay Toggle */}
            <button
              type="button"
              onClick={onToggleRtaOverlay}
              className={`px-2 py-0.5 sm:py-1 landscape:py-0.5 rounded border text-[9px] font-mono-console font-bold uppercase flex items-center gap-1 transition-all shadow-md whitespace-nowrap shrink-0 ${
                rtaOverlayEnabled
                  ? 'bg-[#102029] border-cyan-500/70 text-cyan-300 shadow-[0_0_6px_rgba(56,189,248,0.22)]'
                  : 'bg-[#141822] border-[#2A3447] text-slate-400 hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  rtaOverlayEnabled ? 'bg-cyan-400 shadow-[0_0_6px_#38BDF8]' : 'bg-slate-600'
                }`}
              />
              <span className="hidden sm:inline">RTA 60</span>
            </button>

            {/* 4. LED BAR Toggle Button */}
            <button
              type="button"
              onClick={onToggleLedBar}
              className={`px-2 py-0.5 sm:py-1 landscape:py-0.5 rounded border text-[9px] font-mono-console font-bold uppercase flex items-center gap-1 transition-all shadow-md whitespace-nowrap shrink-0 ${
                ledBarEnabled
                  ? 'bg-[#15231D] border-[#00E676]/70 text-emerald-300 shadow-[0_0_6px_rgba(0,230,118,0.2)]'
                  : 'bg-[#141822] border-[#2A3447] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="w-3 h-3" />
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  ledBarEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-600'
                }`}
              />
              <span className="hidden sm:inline">LED BAR</span>
            </button>

            {/* 4.5 Quick QR Share Modal Trigger */}
            <button
              type="button"
              onClick={onOpenQrShare}
              className="px-2 py-0.5 sm:py-1 landscape:py-0.5 rounded border bg-[#102029] hover:bg-[#162C38] border-cyan-500/70 text-cyan-200 text-[9px] font-ui-i18n font-bold flex items-center gap-1 transition-all shadow-md whitespace-nowrap shrink-0 cursor-pointer"
              title={t.presets.qrShareBtn}
            >
              <QrCode className="w-3 h-3 text-cyan-400 shrink-0" />
              <span className="hidden sm:inline">{t.headerStatus.qrShareShort}</span>
            </button>

            {/* 5. Quick Lock Touch Toggle Button */}
            <button
              type="button"
              onClick={onToggleTouchLock}
              className={`px-2 py-0.5 sm:py-1 landscape:py-0.5 rounded border text-[9px] font-ui-i18n font-bold flex items-center gap-1 transition-all shadow-md whitespace-nowrap shrink-0 ${
                isTouchLocked
                  ? 'bg-[#2B1414] border-red-500 text-red-300 shadow-[0_0_8px_rgba(239,68,68,0.3)]'
                  : 'bg-[#141822] border-[#2A3447] text-slate-300 hover:text-white'
              }`}
            >
              {isTouchLocked ? (
                <Lock className="w-3 h-3 text-red-400" />
              ) : (
                <Unlock className="w-3 h-3 text-slate-400" />
              )}
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isTouchLocked ? 'bg-red-400 led-glow-red animate-pulse' : 'bg-slate-600'
                }`}
              />
              <span className="hidden sm:inline">{isTouchLocked ? t.headerStatus.locked : t.headerStatus.lock}</span>
            </button>
          </div>

          {/* 6. Master DSP ON & SUPER DSP Switches - Always pinned visibly at far right */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMasterDsp}
              className={`px-2 sm:px-2.5 py-0.5 sm:py-1 landscape:py-0.5 rounded border text-[9px] font-mono-console font-bold uppercase flex items-center gap-1 sm:gap-1.5 transition-all shadow-md whitespace-nowrap shrink-0 cursor-pointer ${
                masterDspOn
                  ? 'bg-[#15231D] border-[#00E676] text-emerald-300 shadow-[0_0_8px_rgba(0,230,118,0.3)]'
                  : 'bg-[#1C1818] border-[#3D2525] text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  masterDspOn ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
                }`}
              />
              <span>{masterDspOn ? 'DSP ON' : t.headerStatus.offBtn}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSuperDsp}
              className={`px-2 sm:px-2.5 py-0.5 sm:py-1 landscape:py-0.5 rounded border text-[9px] font-mono-console font-bold uppercase flex items-center gap-1 transition-all shadow-md whitespace-nowrap shrink-0 cursor-pointer ${
                superDspOn
                  ? 'bg-[#10242B] border-cyan-400 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.38)]'
                  : 'bg-[#141822] border-[#2A3447] text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  superDspOn ? 'bg-cyan-400 shadow-[0_0_6px_#22D3EE]' : 'bg-slate-700'
                }`}
              />
              <Sparkles className={`w-3 h-3 shrink-0 ${superDspOn ? 'text-cyan-300' : 'text-slate-500'}`} />
              <span>{superDspOn ? `${t.headerStatus.superDsp} ON` : t.headerStatus.superDsp}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tab Strip */}
      <nav className="flex items-center gap-1 px-2 py-1 landscape:py-0.5 bg-[#0E1015] border-t border-[#1C212D] overflow-x-auto scrollbar-none shrink-0">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative px-2.5 sm:px-3 py-0.5 sm:py-1 landscape:py-0.5 rounded text-[10.5px] sm:text-[11px] landscape:text-[10px] font-ui-i18n font-semibold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-1 sm:gap-1.5 transition-all ${
                isActive
                  ? 'bg-gradient-to-b from-[#3D2216] to-[#24130C] border border-[#FF5722] text-amber-300 shadow-md'
                  : 'bg-[#181B22] border border-[#2A2F3A] text-slate-300 hover:text-white hover:bg-[#1E232E]'
              }`}
            >
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 led-glow-amber shrink-0" />
              )}
              {!isActive && tab.id === 'VU / SIGNAL' && audioHealthStatus === 'attention' && (
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 led-glow-red animate-pulse shrink-0" />
              )}
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
});

ConsoleHeader.displayName = 'ConsoleHeader';
