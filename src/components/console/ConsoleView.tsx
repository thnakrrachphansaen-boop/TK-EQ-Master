import React, { useState, useEffect, useRef } from 'react';
import { VerticalFader } from '../common/VerticalFader';
import { AnalogVuMeter } from '../common/AnalogVuMeter';
import { DigitalPeakMeter } from '../common/DigitalPeakMeter';
import { FrequencyGraph } from '../common/FrequencyGraph';
import { RotaryKnob } from '../common/RotaryKnob';
import { Rta60Overlay } from '../common/Rta60Overlay';
import { RtaSpeed } from '../../utils/rtaAnalyzer';
import { AudioLevels, SubBassLevels, BandMode } from '../../types/dsp';
import { TranslationDictionary } from '../../i18n/translations';
import { Play, Pause, Upload } from 'lucide-react';

interface ConsoleChannelItem {
  id: string;
  label: string;
  subLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  active: boolean;
}

interface ConsoleViewProps {
  t: TranslationDictionary;
  levels: AudioLevels;
  subBassLevels: SubBassLevels;
  fftData: Uint8Array<ArrayBuffer> | null;
  rtaFftData: Uint8Array<ArrayBuffer> | null;
  sampleRate: number;
  graphicGainsL: number[];
  mixerLevels: {
    lowDb: number;
    midDb: number;
    highDb: number;
    bassBoostEnabled?: boolean;
    bassBoostGain: number;
    subsonicFreq: number;
    subBassDb: number;
    crossoverActive?: boolean;
    crossoverFreq?: number;
    inputTrimDb?: number;
    inputTrimEnabled?: boolean;
    parametricMixPct?: number;
    parametricEnabled?: boolean;
    toneEnabled?: { low: boolean; mid: boolean; high: boolean; subbass: boolean };
  };
  masterDspOn: boolean;
  bandMode: BandMode;
  onChangeBandMode: (mode: BandMode) => void;
  ledBarEnabled: boolean;
  rtaOverlayEnabled: boolean;
  rtaExpanded: boolean;
  isMicActive: boolean;
  isAudioPlaying: boolean;
  idlePhase: number;
  onToggleLedBar: () => void;
  onToggleRtaOverlay: () => void;
  onToggleRtaExpand: () => void;
  onToggleMic: () => void;
  onTogglePlayDemo: () => void;
  onUploadAudioFile: (file: File) => void;
  onChangeRtaSpeed: (speed: RtaSpeed) => void;
  onFaderChange: (channelId: string, value: number) => void;
  onToggleChannelActive: (channelId: string, enabled: boolean) => void;
}

export const ConsoleView: React.FC<ConsoleViewProps> = ({
  t,
  levels,
  subBassLevels,
  fftData,
  rtaFftData,
  sampleRate,
  graphicGainsL,
  mixerLevels,
  masterDspOn,
  bandMode,
  onChangeBandMode,
  ledBarEnabled,
  rtaOverlayEnabled,
  rtaExpanded,
  isMicActive,
  isAudioPlaying,
  idlePhase,
  onToggleLedBar,
  onToggleRtaOverlay,
  onToggleRtaExpand,
  onToggleMic,
  onTogglePlayDemo,
  onUploadAudioFile,
  onChangeRtaSpeed,
  onFaderChange,
  onToggleChannelActive
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedChannelId, setSelectedChannelId] = useState<string>('low');

  const [channels, setChannels] = useState<ConsoleChannelItem[]>([
    { id: 'input', label: 'INPUT', subLabel: 'INPUT TRIM', value: mixerLevels.inputTrimDb ?? 0, min: -24, max: 12, step: 0.5, unit: 'dB', active: mixerLevels.inputTrimEnabled ?? true },
    { id: 'param', label: 'PARAM', subLabel: 'FILTER MIX', value: mixerLevels.parametricMixPct ?? 100, min: 0, max: 100, step: 1, unit: '%', active: mixerLevels.parametricEnabled ?? true },
    { id: 'xover', label: 'XOVER', subLabel: 'CROSSOVER', value: mixerLevels.crossoverFreq ?? 120, min: 40, max: 250, step: 1, unit: 'Hz', active: mixerLevels.crossoverActive ?? false },
    { id: 'low', label: 'LOW', subLabel: 'TONE TRIM', value: mixerLevels.lowDb, min: -12, max: 12, step: 0.5, unit: 'dB', active: mixerLevels.toneEnabled?.low ?? true },
    { id: 'mid', label: 'MID', subLabel: 'TONE TRIM', value: mixerLevels.midDb, min: -12, max: 12, step: 0.5, unit: 'dB', active: mixerLevels.toneEnabled?.mid ?? true },
    { id: 'high', label: 'HIGH', subLabel: 'TONE TRIM', value: mixerLevels.highDb, min: -12, max: 12, step: 0.5, unit: 'dB', active: mixerLevels.toneEnabled?.high ?? true },
    { id: 'bass', label: 'BASS', subLabel: 'LOW BOOST', value: mixerLevels.bassBoostGain, min: 0, max: 12, step: 0.5, unit: 'dB', active: mixerLevels.bassBoostEnabled ?? mixerLevels.bassBoostGain > 0 },
    { id: 'subsonic', label: 'SUBSONIC', subLabel: 'HPF CUT', value: mixerLevels.subsonicFreq, min: 0, max: 50, step: 1, unit: 'Hz', active: mixerLevels.subsonicFreq > 0 },
    { id: 'subbass', label: 'SUB BASS', subLabel: 'SUB GAIN', value: mixerLevels.subBassDb, min: 0, max: 15, step: 0.2, unit: 'dB', active: mixerLevels.toneEnabled?.subbass ?? true }
  ]);

  useEffect(() => {
    setChannels((prev) =>
      prev.map((ch) => {
        if (ch.id === 'low') return { ...ch, value: mixerLevels.lowDb, active: mixerLevels.toneEnabled?.low ?? true };
        if (ch.id === 'mid') return { ...ch, value: mixerLevels.midDb, active: mixerLevels.toneEnabled?.mid ?? true };
        if (ch.id === 'high') return { ...ch, value: mixerLevels.highDb, active: mixerLevels.toneEnabled?.high ?? true };
        if (ch.id === 'bass') return { ...ch, value: mixerLevels.bassBoostGain, active: mixerLevels.bassBoostEnabled ?? mixerLevels.bassBoostGain > 0 };
        if (ch.id === 'subsonic') return { ...ch, value: mixerLevels.subsonicFreq, active: mixerLevels.subsonicFreq > 0 };
        if (ch.id === 'subbass') return { ...ch, value: mixerLevels.subBassDb, active: mixerLevels.toneEnabled?.subbass ?? true };
        if (ch.id === 'input') return { ...ch, value: mixerLevels.inputTrimDb ?? 0, active: mixerLevels.inputTrimEnabled ?? true };
        if (ch.id === 'param') return { ...ch, value: mixerLevels.parametricMixPct ?? 100, active: mixerLevels.parametricEnabled ?? true };
        if (ch.id === 'xover') return { ...ch, value: mixerLevels.crossoverFreq ?? 120, active: mixerLevels.crossoverActive ?? false };
        return ch;
      })
    );
  }, [
    mixerLevels.lowDb,
    mixerLevels.midDb,
    mixerLevels.highDb,
    mixerLevels.bassBoostEnabled,
    mixerLevels.bassBoostGain,
    mixerLevels.subsonicFreq,
    mixerLevels.subBassDb,
    mixerLevels.parametricEnabled,
    mixerLevels.inputTrimDb,
    mixerLevels.inputTrimEnabled,
    mixerLevels.parametricMixPct,
    mixerLevels.toneEnabled?.low,
    mixerLevels.toneEnabled?.mid,
    mixerLevels.toneEnabled?.high,
    mixerLevels.toneEnabled?.subbass,
    mixerLevels.crossoverActive,
    mixerLevels.crossoverFreq
  ]);

  const handleChannelValueChange = (id: string, val: number) => {
    setChannels((prev) => prev.map((ch) => (ch.id === id ? { ...ch, value: val } : ch)));
    onFaderChange(id, val);
  };

  const handleToggleChannelMute = (id: string) => {
    const channel = channels.find((ch) => ch.id === id);
    if (!channel) return;
    const nextActive = !channel.active;
    setChannels((prev) => prev.map((ch) => (ch.id === id ? { ...ch, active: nextActive } : ch)));
    onToggleChannelActive(id, nextActive);
  };

  const selectedChannel = channels.find((ch) => ch.id === selectedChannelId) || channels[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadAudioFile(file);
    }
  };

  return (
    <div className="console-deck flex flex-col flex-1 min-h-0 h-full w-full bg-[#0B0D10] p-2 gap-1.5">
      {/* Console Monitor Deck Sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1.5 bg-[#181B22] border border-[#2A2F3A] rounded-md gap-1.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-ui-i18n font-semibold text-amber-300 truncate">
            {t.consoleView.subtitle}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={handleFileChange}
          />

          <button
            type="button"
            onClick={onTogglePlayDemo}
            className={`px-2.5 py-1 text-[10px] font-ui-i18n font-semibold rounded flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
              isAudioPlaying
                ? 'bg-[#291711] text-amber-300 border-[#FF5722]/70'
                : 'bg-[#14231C] text-emerald-300 border-[#00E676]/60 hover:bg-[#192D23]'
            }`}
          >
            {isAudioPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isAudioPlaying ? t.audioQuick.pauseAudio : t.audioQuick.playDemo}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 text-[10px] font-ui-i18n font-semibold rounded flex items-center gap-1 bg-[#141822] hover:bg-[#1E2534] text-cyan-300 border border-[#2A3447] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3 h-3" />
            <span>{t.audioQuick.loadMp3}</span>
          </button>

          <button
            type="button"
            onClick={onToggleRtaOverlay}
            className={`px-2 py-1 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
              rtaOverlayEnabled
                ? 'bg-[#102029] text-cyan-300 border-cyan-600/80'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                rtaOverlayEnabled ? 'bg-cyan-400 shadow-[0_0_6px_#38BDF8]' : 'bg-slate-700'
              }`}
            />
            RTA 60
          </button>

          <button
            type="button"
            onClick={onToggleLedBar}
            className={`px-2 py-1 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
              ledBarEnabled
                ? 'bg-[#15231D] text-emerald-400 border-emerald-800'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                ledBarEnabled ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            LED BAR
          </button>
        </div>
      </div>

      {/* Main Console Deck Workspace */}
      <div className="relative flex-1 min-h-0 flex flex-col gap-2">
        {rtaOverlayEnabled && (
          <Rta60Overlay
            fftData={rtaFftData}
            sampleRate={sampleRate}
            levels={levels}
            masterDspOn={masterDspOn}
            isMicActive={isMicActive}
            idlePhase={idlePhase}
            variant="overlay"
            expanded={rtaExpanded}
            onToggleExpand={onToggleRtaExpand}
            onClose={onToggleRtaOverlay}
            onToggleMic={onToggleMic}
            onChangeSpeed={onChangeRtaSpeed}
          />
        )}

        {/* Top Monitor Deck: Mini EQ Curve Preview + Dual Analog VU + LED Level Bar + SELECTED CONTROL Knob */}
        <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#181B22] border border-[#2A2F3A] rounded-md shrink-0 shadow-lg">
          {/* Mini EQ Curve Preview */}
          <div className="flex-1 min-w-[210px] max-w-[320px]">
            <FrequencyGraph
              title={t.consoleView.chCurveTitle}
              graphicGains={graphicGainsL}
              fftData={fftData}
              interactive={false}
              height={102}
            />
          </div>

          {/* Dual Animated Analog VU Meters */}
          <div className="flex items-center gap-2">
            <AnalogVuMeter
              channel="L"
              needlePosition={levels.leftVuNeedle}
              dbValue={levels.leftRms}
              width={142}
              height={102}
            />
            <AnalogVuMeter
              channel="R"
              needlePosition={levels.rightVuNeedle}
              dbValue={levels.rightRms}
              width={142}
              height={102}
            />
          </div>

          {/* Real post-DSP 25–80 Hz stereo SUB VU pair */}
          <div className="flex flex-col items-center gap-0.5 rounded-md border border-[#5A4528] bg-[#0B0D11] px-1.5 py-1 shadow-inner">
            <span className="text-[8px] font-mono-console font-bold tracking-[0.16em] text-amber-400">SUB VU • 25–80 Hz</span>
            <div className="flex items-center gap-1.5">
            <div className="flex flex-col items-center">
              <span className="mb-0.5 text-[8px] font-mono-console font-bold tracking-wider text-amber-400">SUB L</span>
              <AnalogVuMeter channel="L" title="SUB VU" needlePosition={subBassLevels.leftNeedle} dbValue={subBassLevels.leftRmsDb} peakDb={subBassLevels.leftPeakDb} width={104} height={78} />
              <span className={subBassLevels.leftPeakLed ? 'text-[8px] font-mono-console font-bold text-red-400 led-glow-red' : 'text-[8px] font-mono-console text-slate-600'}>PEAK</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="mb-0.5 text-[8px] font-mono-console font-bold tracking-wider text-amber-400">SUB R</span>
              <AnalogVuMeter channel="R" title="SUB VU" needlePosition={subBassLevels.rightNeedle} dbValue={subBassLevels.rightRmsDb} peakDb={subBassLevels.rightPeakDb} width={104} height={78} />
              <span className={subBassLevels.rightPeakLed ? 'text-[8px] font-mono-console font-bold text-red-400 led-glow-red' : 'text-[8px] font-mono-console text-slate-600'}>PEAK</span>
            </div>
            </div>
          </div>

          {/* LED Level Bar */}
          <div className="flex-1 min-w-[180px]">
            <DigitalPeakMeter
              rmsL={levels.leftRms}
              rmsR={levels.rightRms}
              peakL={levels.leftPeak}
              peakR={levels.rightPeak}
            />
          </div>

          {/* SELECTED CONTROL Rotary Knob + Readout Linked to Active SEL Channel */}
          <div className="flex flex-col items-center px-3.5 py-1.5 bg-[#090B0E] border border-[#2A2F3A] rounded-md shadow-inner min-w-[132px]">
            <span className="text-[8px] font-mono-console font-bold text-amber-400 tracking-wider mb-0.5">
              {t.consoleView.selectedControl}
            </span>
            <RotaryKnob
              label={selectedChannel.label}
              value={selectedChannel.value}
              min={selectedChannel.min}
              max={selectedChannel.max}
              step={selectedChannel.step}
              unit={selectedChannel.unit}
              size="md"
              showSteppers={true}
              accentColor="#FF5722"
              onChange={(val) => handleChannelValueChange(selectedChannel.id, val)}
            />
          </div>
        </div>

        {/* Bottom Fader Bank with Illuminated SEL Buttons */}
        <div className="flex-1 min-h-0 flex flex-col bg-[#090B0E] border border-[#2A2F3A] rounded-md p-2 shadow-inner">
          <div className="flex items-center justify-between px-1 pb-1.5 mb-1 border-b border-[#1A1F29] shrink-0">
            <span className="text-[9px] font-mono-console font-bold text-slate-300">
              {t.consoleView.faderBank}
            </span>
            <div className="flex items-center gap-1">
              <span className="text-[8px] font-mono-console text-slate-500 mr-1">EQ MODE</span>
              {(['EQ 5', 'EQ 10', 'EQ 15', 'EQ 30', 'EQ 31', 'EQ 45'] as BandMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeBandMode(mode)}
                  aria-pressed={bandMode === mode}
                  className={`px-1.5 py-1 text-[8px] font-mono-console font-bold rounded border transition-colors ${bandMode === mode ? 'bg-[#FF5722] text-white border-[#FF5722]' : 'bg-[#11151C] text-slate-400 border-[#2A2F3A] hover:text-white'}`}
                >
                  {mode.replace('EQ ', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-[205px] overflow-x-auto overflow-y-hidden">
            <div className="flex items-stretch gap-1.5 h-full min-w-max pb-1">
              {channels.map((ch, idx) => {
                const baseLevel = (levels.leftVuNeedle + levels.rightVuNeedle) / 2;
                const fftBin =
                  fftData && fftData.length > 0
                    ? (fftData[Math.min(fftData.length - 1, idx * 6 + 1)] / 255) * 100
                    : 0;
                const liveSignal = Math.max(baseLevel, fftBin * 0.85);
                const faderScale =
                  ch.unit === '%' ? ch.value / 100 : Math.max(0.25, Math.pow(10, ch.value / 24));

                const idleSignal = masterDspOn
                  ? (10 + 7 * Math.sin(idlePhase * 0.08 + idx * 0.65)) * Math.min(1, faderScale)
                  : 0;

                const rawChannelLevel = ch.active
                  ? liveSignal > 4
                    ? liveSignal * faderScale
                    : idleSignal
                  : 0;

                const channelLevel = Math.max(0, Math.min(100, rawChannelLevel));
                const peakLevel = Math.max(
                  0,
                  Math.min(
                    100,
                    Math.max(
                      channelLevel,
                      ((levels.leftPeak + 60) / 66) * 100 * (liveSignal > 4 ? 1 : 0)
                    )
                  )
                );

                return (
                  <VerticalFader
                    key={ch.id}
                    id={ch.id}
                    label={ch.label}
                    subLabel={ch.subLabel}
                    value={ch.value}
                    min={ch.min}
                    max={ch.max}
                    step={ch.step}
                    unit={ch.unit}
                    meterLevel={channelLevel}
                    peakLevel={peakLevel}
                    ledEnabled={ledBarEnabled}
                    selected={ch.id === selectedChannelId}
                    active={ch.active}
                    height={138}
                    onSelect={() => setSelectedChannelId(ch.id)}
                    onToggleActive={() => handleToggleChannelMute(ch.id)}
                    onChange={(val) => handleChannelValueChange(ch.id, val)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
