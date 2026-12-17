import React, { useState, useEffect, useRef } from 'react';
import { VerticalFader } from '../common/VerticalFader';
import { AnalogVuMeter } from '../common/AnalogVuMeter';
import { DigitalPeakMeter } from '../common/DigitalPeakMeter';
import { FrequencyGraph } from '../common/FrequencyGraph';
import { RotaryKnob } from '../common/RotaryKnob';
import { Rta60Overlay } from '../common/Rta60Overlay';
import { RtaSpeed } from '../../utils/rtaAnalyzer';
import { AudioLevels, AbCompareMode, AudioSourceKind, InputMeterLevels, SystemCaptureStatus } from '../../types/dsp';
import { TranslationDictionary } from '../../i18n/translations';
import { BassBoostPanel } from '../common/BassBoostPanel';
import { OutdoorProPanel } from '../common/OutdoorProPanel';
import { LineInPanel } from '../common/LineInPanel';
import { SignalRoutingBar } from '../common/SignalRoutingBar';
import { AudioDspEngine } from '../../services/audioDspEngine';
import { Play, Pause, Upload } from 'lucide-react';

interface MixerChannelData {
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

interface MixerViewProps {
  t: TranslationDictionary;
  levels: AudioLevels;
  fftData: Uint8Array<ArrayBuffer> | null;
  rtaFftData: Uint8Array<ArrayBuffer> | null;
  sampleRate: number;
  graphicGainsL: number[];
  mixerLevels: {
    lowDb: number;
    midDb: number;
    highDb: number;
    bassBoostEnabled: boolean;
    bassBoostGain: number;
    bassBoostFreq: number;
    subsonicFreq: number;
    subBassDb: number;
  };
  limiterActive: boolean;
  headroomMode: boolean;
  masterDspOn: boolean;
  ledBarEnabled: boolean;
  rtaOverlayEnabled: boolean;
  rtaExpanded: boolean;
  isMicActive: boolean;
  isAudioPlaying: boolean;
  idlePhase: number;
  onToggleLimiter: () => void;
  onToggleHeadroom: () => void;
  onToggleLedBar: () => void;
  onToggleRtaOverlay: () => void;
  onToggleRtaExpand: () => void;
  onToggleMic: () => void;
  onTogglePlayDemo: () => void;
  onUploadAudioFile: (file: File) => void;
  onChangeRtaSpeed: (speed: RtaSpeed) => void;
  onFaderChange: (channelId: string, value: number) => void;
  onToggleBassBoost: () => void;
  onUpdateBassBoost: (freq: number, gain: number, enabled?: boolean) => void;
  onUpdateSubsonic: (freq: number) => void;
  longThrowMode: 'OFF' | 'NEAR' | 'MID' | 'FAR';
  limiterReductionDb: number;
  activePresetId?: string;
  onChangeLongThrow: (mode: 'OFF' | 'NEAR' | 'MID' | 'FAR') => void;
  onSelectEnvironment: (presetId: string) => void;
  engine: AudioDspEngine;
  abCompareMode: AbCompareMode;
  dspGraphConnected: boolean;
  isLineInActive: boolean;
  systemCaptureStatus: SystemCaptureStatus;
  activeSource: AudioSourceKind;
  inputLevels: InputMeterLevels;
  outputDeviceLabel?: string;
  onOutputDeviceChanged?: (label: string) => void;
  onShowToast: (msg: string) => void;
}

export const MixerView: React.FC<MixerViewProps> = ({
  t,
  levels,
  fftData,
  rtaFftData,
  sampleRate,
  graphicGainsL,
  mixerLevels,
  limiterActive,
  headroomMode,
  masterDspOn,
  ledBarEnabled,
  rtaOverlayEnabled,
  rtaExpanded,
  isMicActive,
  isAudioPlaying,
  idlePhase,
  onToggleLimiter,
  onToggleHeadroom,
  onToggleLedBar,
  onToggleRtaOverlay,
  onToggleRtaExpand,
  onToggleMic,
  onTogglePlayDemo,
  onUploadAudioFile,
  onChangeRtaSpeed,
  onFaderChange,
  onToggleBassBoost,
  onUpdateBassBoost,
  onUpdateSubsonic,
  longThrowMode,
  limiterReductionDb,
  activePresetId,
  onChangeLongThrow,
  onSelectEnvironment,
  engine,
  abCompareMode,
  dspGraphConnected,
  isLineInActive,
  systemCaptureStatus,
  activeSource,
  inputLevels,
  outputDeviceLabel,
  onOutputDeviceChanged,
  onShowToast
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  // View mode: 'STANDARD' or 'CONSOLE_VU'
  const [viewMode, setViewMode] = useState<'CONSOLE_VU' | 'STANDARD'>('CONSOLE_VU');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('graphic');
  const [vuFastMode, setVuFastMode] = useState<boolean>(true);

  // Channels state matching the hardware console (with EQ 5, EQ 10, EQ 15, EQ 31, EQ 45, PARAM, XOVER, LOW, MID, HIGH, BASS, SUBSONIC, SUB BASS)
  const [channels, setChannels] = useState<MixerChannelData[]>([
    { id: 'graphic', label: 'GRAPHIC', subLabel: '30 BAND SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'eq5', label: 'EQ 5', subLabel: '5 BAND SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'eq10', label: 'EQ 10', subLabel: '10 BAND SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'eq15', label: 'EQ 15', subLabel: '15 BAND SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'eq31', label: 'EQ 31', subLabel: '31 BAND SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'eq45', label: 'EQ 45', subLabel: '45 BAND SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'param', label: 'PARAM', subLabel: 'FILTER SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'xover', label: 'XOVER', subLabel: 'TONE SEND', value: 100, min: 0, max: 100, step: 1, unit: '%', active: true },
    { id: 'low', label: 'LOW', subLabel: 'TONE TRIM', value: mixerLevels.lowDb, min: -12, max: 12, step: 0.5, unit: 'dB', active: true },
    { id: 'mid', label: 'MID', subLabel: 'TONE TRIM', value: mixerLevels.midDb, min: -12, max: 12, step: 0.5, unit: 'dB', active: true },
    { id: 'high', label: 'HIGH', subLabel: 'TONE TRIM', value: mixerLevels.highDb, min: -12, max: 12, step: 0.5, unit: 'dB', active: true },
    { id: 'bass', label: 'BASS', subLabel: 'LOW EQ', value: mixerLevels.bassBoostGain, min: 0, max: 12, step: 0.5, unit: 'dB', active: mixerLevels.bassBoostEnabled },
    { id: 'subsonic', label: 'SUBSONIC', subLabel: 'HPF CUT', value: mixerLevels.subsonicFreq, min: 0, max: 50, step: 1, unit: 'Hz', active: mixerLevels.subsonicFreq > 0 },
    { id: 'subbass', label: 'SUB BASS', subLabel: 'EXTREME SUB', value: mixerLevels.subBassDb, min: 0, max: 15, step: 0.2, unit: 'dB', active: true }
  ]);

  // Sync preset/undo mixer level changes into channel faders
  useEffect(() => {
    setChannels((prev) =>
      prev.map((ch) => {
        if (ch.id === 'low') return { ...ch, value: mixerLevels.lowDb };
        if (ch.id === 'mid') return { ...ch, value: mixerLevels.midDb };
        if (ch.id === 'high') return { ...ch, value: mixerLevels.highDb };
        if (ch.id === 'bass') return { ...ch, value: mixerLevels.bassBoostGain, active: mixerLevels.bassBoostEnabled };
        if (ch.id === 'subsonic') return { ...ch, value: mixerLevels.subsonicFreq, active: mixerLevels.subsonicFreq > 0 };
        if (ch.id === 'subbass') return { ...ch, value: mixerLevels.subBassDb };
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
    mixerLevels.subBassDb
  ]);

  const handleChannelValueChange = (id: string, val: number) => {
    setChannels((prev) =>
      prev.map((ch) => (ch.id === id ? { ...ch, value: val } : ch))
    );
    onFaderChange(id, val);
  };

  const handleToggleChannelMute = (id: string) => {
    setChannels((prev) =>
      prev.map((ch) => (ch.id === id ? { ...ch, active: !ch.active } : ch))
    );
  };

  const selectedChannel = channels.find((ch) => ch.id === selectedChannelId) || channels[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadAudioFile(file);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0B0D10] p-2 gap-1.5">
      {/* Sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between px-2 py-1 bg-[#181B22] border border-[#2A2F3A] rounded-md gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[10px] font-ui-i18n text-slate-300 whitespace-nowrap">
            {t.mixer.subtitle}
          </span>
          <div className="flex items-center gap-1 ml-1 bg-[#0A0C0F] p-0.5 rounded border border-[#1E232E]">
            <button
              type="button"
              onClick={() => setViewMode('CONSOLE_VU')}
              className={`px-2 py-0.5 text-[10px] font-ui-i18n font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'CONSOLE_VU'
                  ? 'bg-[#FF5722] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.mixer.consoleVuMode}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('STANDARD')}
              className={`px-2 py-0.5 text-[10px] font-ui-i18n font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'STANDARD'
                  ? 'bg-[#FF5722] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.mixer.standardMode}
            </button>
          </div>
        </div>

        {/* Console Action Switches: Audio Source, HEAD, LIMITER, VU, RTA 60, LED BAR */}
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
            className={`px-2 py-0.5 text-[9.5px] font-ui-i18n font-semibold rounded flex items-center gap-1 border whitespace-nowrap shrink-0 transition-colors ${
              isAudioPlaying
                ? 'bg-[#291711] text-amber-300 border-[#FF5722]/70'
                : 'bg-[#14231C] text-emerald-300 border-[#00E676]/60'
            }`}
          >
            {isAudioPlaying ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
            <span>{isAudioPlaying ? t.audioQuick.pauseAudio : t.audioQuick.playDemo}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-0.5 text-[9.5px] font-ui-i18n font-semibold rounded flex items-center gap-1 bg-[#141822] hover:bg-[#1E2534] text-cyan-300 border border-[#2A3447] whitespace-nowrap shrink-0 transition-colors"
          >
            <Upload className="w-2.5 h-2.5" />
            <span>{t.audioQuick.loadMp3}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHeadroom}
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border whitespace-nowrap shrink-0 ${
              headroomMode
                ? 'bg-[#15231D] text-emerald-400 border-emerald-800'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                headroomMode ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            {t.mixer.head}
          </button>

          <button
            type="button"
            onClick={onToggleLimiter}
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border whitespace-nowrap shrink-0 ${
              limiterActive
                ? 'bg-[#291818] text-red-400 border-red-800'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                limiterActive ? 'bg-red-400 led-glow-red' : 'bg-slate-700'
              }`}
            />
            LIMITER
          </button>

          <button
            type="button"
            onClick={() => setVuFastMode(!vuFastMode)}
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border whitespace-nowrap shrink-0 ${
              vuFastMode
                ? 'bg-[#15231D] text-emerald-400 border-emerald-800'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                vuFastMode ? 'bg-emerald-400 led-glow-green' : 'bg-slate-700'
              }`}
            />
            VU {vuFastMode ? 'FAST' : 'AVG'}
          </button>

          <button
            type="button"
            onClick={onToggleRtaOverlay}
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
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
            className={`px-2 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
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

      {/* Master Output Workspace with 60-Band RTA Spectrum Display Overlay */}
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

        {/* Console VU Top Rack (Visible in CONSOLE_VU mode) */}
        {viewMode === 'CONSOLE_VU' && (
          <div className="flex flex-wrap items-center gap-2 p-2 bg-[#181B22] border border-[#2A2F3A] rounded-md shrink-0 shadow-lg">
            {/* CH 1 Graphic Curve Preview */}
            <div className="flex-1 min-w-[220px] max-w-[320px]">
              <FrequencyGraph
                title={t.mixer.chCurveTitle}
                graphicGains={graphicGainsL}
                fftData={fftData}
                interactive={false}
                height={98}
              />
            </div>

            {/* Dual Analog VU Meters */}
            <div className="flex items-center gap-2">
              <AnalogVuMeter
                channel="L"
                needlePosition={levels.leftVuNeedle}
                dbValue={levels.leftRms}
                width={140}
                height={98}
              />
              <AnalogVuMeter
                channel="R"
                needlePosition={levels.rightVuNeedle}
                dbValue={levels.rightRms}
                width={140}
                height={98}
              />
            </div>

            {/* Digital Peak / RMS Meter */}
            <div className="flex-1 min-w-[180px]">
              <DigitalPeakMeter
                rmsL={levels.leftRms}
                rmsR={levels.rightRms}
                peakL={levels.leftPeak}
                peakR={levels.rightPeak}
              />
            </div>

            {/* Selected Control Rotary Knob */}
            <div className="flex flex-col items-center px-3 py-1 bg-[#090C10] border border-[#1E2533] rounded-md shadow-inner">
              <RotaryKnob
                label={selectedChannel.label}
                value={selectedChannel.value}
                min={selectedChannel.min}
                max={selectedChannel.max}
                step={selectedChannel.step}
                unit={selectedChannel.unit}
                size="md"
                accentColor="#FF5722"
                onChange={(val) => handleChannelValueChange(selectedChannel.id, val)}
              />
              <span className="text-[9px] font-ui-i18n text-slate-400 mt-1">
                {t.mixer.masterEncoder}
              </span>
            </div>
          </div>
        )}

        {/* Dedicated Bass Boost Rack Control Menu */}
        <BassBoostPanel
          t={t}
          enabled={mixerLevels.bassBoostEnabled}
          gainDb={mixerLevels.bassBoostGain}
          centerFreq={mixerLevels.bassBoostFreq}
          subsonicFreq={mixerLevels.subsonicFreq}
          limiterEnabled={limiterActive}
          compact={true}
          onToggleEnabled={onToggleBassBoost}
          onChangeGain={(g) => onUpdateBassBoost(mixerLevels.bassBoostFreq, g, g > 0 ? true : mixerLevels.bassBoostEnabled)}
          onChangeCenterFreq={(f) => onUpdateBassBoost(f, mixerLevels.bassBoostGain, mixerLevels.bassBoostEnabled)}
          onChangeSubsonic={onUpdateSubsonic}
        />

        <OutdoorProPanel
          t={t}
          longThrowMode={longThrowMode}
          subsonicHz={mixerLevels.subsonicFreq}
          limiterEnabled={limiterActive}
          limiterReductionDb={limiterReductionDb}
          activePresetId={activePresetId}
          compact={true}
          onChangeLongThrow={onChangeLongThrow}
          onChangeSubsonic={onUpdateSubsonic}
          onToggleLimiter={onToggleLimiter}
          onSelectEnvironment={onSelectEnvironment}
        />

        <SignalRoutingBar
          t={t}
          activeSource={activeSource}
          systemCaptureStatus={systemCaptureStatus}
          masterDspOn={masterDspOn}
          abCompareMode={abCompareMode}
          dspGraphConnected={dspGraphConnected}
          levels={levels}
          outputDeviceLabel={outputDeviceLabel}
        />

        <LineInPanel
          t={t}
          engine={engine}
          isLineInActive={isLineInActive}
          systemCaptureStatus={systemCaptureStatus}
          activeSource={activeSource}
          inputLevels={inputLevels}
          isAudioPlaying={isAudioPlaying}
          onTogglePlayDemo={onTogglePlayDemo}
          onUploadAudioFile={onUploadAudioFile}
          onOutputDeviceChanged={onOutputDeviceChanged}
          onShowToast={onShowToast}
        />

        {/* Multi-Channel Vertical Fader Bank */}
        <div className="flex-1 min-h-[195px] bg-[#0A0D12] border border-[#2A2F3A] rounded-md p-2 overflow-x-auto overflow-y-auto shadow-inner">
          <div className="flex items-stretch gap-1.5 h-full min-h-[185px] min-w-max">
            {channels.map((ch, idx) => {
              const baseLevel = (levels.leftVuNeedle + levels.rightVuNeedle) / 2;
              const fftBin = fftData && fftData.length > 0
                ? (fftData[Math.min(fftData.length - 1, idx * 6 + 1)] / 255) * 100
                : 0;
              const liveSignal = Math.max(baseLevel, fftBin * 0.85);
              const faderScale = ch.unit === '%' ? ch.value / 100 : Math.max(0.25, Math.pow(10, ch.value / 24));

              const rawChannelLevel = ch.active && liveSignal > 2
                ? liveSignal * faderScale
                : 0;

              const channelLevel = Math.max(0, Math.min(100, rawChannelLevel));
              const peakLevel = Math.max(0, Math.min(100, Math.max(channelLevel, ((levels.leftPeak + 60) / 66) * 100 * (liveSignal > 2 ? 1 : 0))));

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
                  fillHeight={true}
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
  );
};
