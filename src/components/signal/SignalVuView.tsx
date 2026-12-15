import React, { useState } from 'react';
import { AnalogVuMeter } from '../common/AnalogVuMeter';
import { DigitalPeakMeter } from '../common/DigitalPeakMeter';
import { Rta60Overlay } from '../common/Rta60Overlay';
import { RtaSpeed } from '../../utils/rtaAnalyzer';
import { AudioLevels, NowPlayingTrack } from '../../types/dsp';
import { Mic, Radio, BellRing, Music2 } from 'lucide-react';

interface SignalVuViewProps {
  levels: AudioLevels;
  rtaFftData: Uint8Array<ArrayBuffer> | null;
  sampleRate: number;
  masterDspOn: boolean;
  idlePhase: number;
  nowPlaying: NowPlayingTrack;
  isMicActive: boolean;
  onToggleMic: () => void;
  onChangeRtaSpeed: (speed: RtaSpeed) => void;
  onRequestNotificationListener: () => void;
}

export const SignalVuView: React.FC<SignalVuViewProps> = ({
  levels,
  rtaFftData,
  sampleRate,
  masterDspOn,
  idlePhase,
  nowPlaying,
  isMicActive,
  onToggleMic,
  onChangeRtaSpeed,
  onRequestNotificationListener
}) => {
  const [notificationConnected, setNotificationConnected] = useState(false);

  const handleNotificationClick = () => {
    onRequestNotificationListener();
    setNotificationConnected(true);
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#0D0F14] overflow-hidden p-2 gap-2">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between px-3 py-1.5 bg-[#141720] border border-[#232938] rounded-md gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            SIGNAL ANALYZER & HARDWARE VU METERS
          </span>
          <span className="text-[9px] font-mono-console text-amber-400">
            REAL-TIME RTA FFT • ANSI C16.5-1954 BALLISTICS
          </span>
        </div>

        {/* Optional Permission Toggles */}
        <div className="flex items-center gap-2">
          {/* Microphone Acoustic Analyzer Toggle (RECORD_AUDIO) */}
          <button
            type="button"
            onClick={onToggleMic}
            className={`px-3 py-1 text-[9px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all ${
              isMicActive
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
            title="Uses optional microphone input to measure room acoustics. Audio is strictly visualized in RAM and never stored."
          >
            <Mic className="w-3 h-3" />
            <span>MIC ACOUSTIC ANALYZER: {isMicActive ? 'ACTIVE' : 'OFF'}</span>
          </button>

          {/* Android Notification Media Listener */}
          <button
            type="button"
            onClick={handleNotificationClick}
            className={`px-3 py-1 text-[9px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all ${
              notificationConnected
                ? 'bg-[#15231D] text-emerald-300 border-emerald-600'
                : 'bg-[#181C26] text-slate-400 border-[#283142]'
            }`}
            title="Connects to Android MediaSession to read currently playing song metadata."
          >
            <BellRing className="w-3 h-3" />
            <span>MEDIA LISTENER {notificationConnected ? 'CONNECTED' : 'CONNECT'}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Upper Rack (Dual VU + Digital Meter) & Lower Rack (Full Spectrum + Now Playing) */}
      <div className="flex-1 min-h-0 flex flex-col gap-2">
        {/* Upper Rack: Dual Analog VU Meters and Digital Peak/RMS */}
        <div className="flex flex-wrap items-center justify-center gap-3 p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <AnalogVuMeter
            channel="L"
            needlePosition={levels.leftVuNeedle}
            dbValue={levels.leftRms}
            width={220}
            height={130}
          />
          <AnalogVuMeter
            channel="R"
            needlePosition={levels.rightVuNeedle}
            dbValue={levels.rightRms}
            width={220}
            height={130}
          />

          <div className="flex-1 min-w-[240px]">
            <DigitalPeakMeter
              rmsL={levels.leftRms}
              rmsR={levels.rightRms}
              peakL={levels.leftPeak}
              peakR={levels.rightPeak}
            />
            <div className="flex justify-between text-[9px] font-mono-console text-slate-400 mt-2 px-1">
              <span>HEADROOM: {Math.max(0, -levels.leftPeak).toFixed(1)} dB</span>
              <span className="text-emerald-400 font-bold">24-BIT / 48kHz FIXED POINT</span>
            </div>
          </div>
        </div>

        {/* Lower Rack: Full RTA Spectrum Visualizer + Now Playing Media Box */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2">
          {/* High-Resolution 60-Band 1/6-Octave RTA Spectrum Analyzer (2 Columns) */}
          <div className="md:col-span-2 min-h-[160px]">
            <Rta60Overlay
              fftData={rtaFftData}
              sampleRate={sampleRate}
              levels={levels}
              masterDspOn={masterDspOn}
              isMicActive={isMicActive}
              idlePhase={idlePhase}
              variant="embedded"
              expanded={true}
              onToggleMic={onToggleMic}
              onChangeSpeed={onChangeRtaSpeed}
            />
          </div>

          {/* Now-Playing Music Metadata Box */}
          <div className="bg-[#121620] border border-[#232B3B] rounded-lg p-3 flex flex-col justify-between shadow-lg">
            <div>
              <div className="px-2 py-0.5 bg-[#0A0D12] rounded border border-[#1E2535] text-[10px] font-mono-console font-bold text-amber-400 mb-2 flex items-center gap-1.5 shadow-inner">
                <Music2 className="w-3 h-3" />
                NOW PLAYING METADATA
              </div>

              <div className="space-y-1.5 font-mono-console text-xs">
                <div>
                  <span className="text-[9px] text-slate-500 block">TRACK TITLE</span>
                  <span className="text-slate-100 font-bold truncate block">{nowPlaying.title}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 block">ARTIST / SOURCE</span>
                  <span className="text-slate-300 truncate block">{nowPlaying.artist}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 block">SOURCE MEDIA APP</span>
                  <span className="text-emerald-400 font-bold truncate block flex items-center gap-1">
                    <Radio className="w-3 h-3" />
                    {nowPlaying.sourceApp}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#1C222E] flex justify-between text-[9px] font-mono-console text-slate-400">
              <span>DSP LATENCY</span>
              <span className="text-amber-400 font-bold">2.1 ms (LOW-LATENCY)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
