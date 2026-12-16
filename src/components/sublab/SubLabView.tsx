import React, { useState, useRef } from 'react';
import { AudioDspEngine } from '../../services/audioDspEngine';
import { TranslationDictionary } from '../../i18n/translations';
import { BassBoostPanel } from '../common/BassBoostPanel';
import { Play, Pause, Square, Upload, Disc, Volume2 } from 'lucide-react';

interface SubLabViewProps {
  t: TranslationDictionary;
  crossoverFreq: number;
  crossoverActive: boolean;
  subsonicFreq: number;
  bassBoostEnabled: boolean;
  bassBoostGain: number;
  bassBoostFreq: number;
  limiterEnabled: boolean;
  onToggleBassBoost: () => void;
  onUpdateBassBoost: (freq: number, gain: number, enabled?: boolean) => void;
  onUpdateSubsonic: (freq: number) => void;
}

export const SubLabView: React.FC<SubLabViewProps> = ({
  t,
  crossoverFreq,
  crossoverActive,
  subsonicFreq,
  bassBoostEnabled,
  bassBoostGain,
  bassBoostFreq,
  limiterEnabled,
  onToggleBassBoost,
  onUpdateBassBoost,
  onUpdateSubsonic
}) => {
  const engine = AudioDspEngine.getInstance();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTestSignal, setActiveTestSignal] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null);
  const [subBypassAtoB, setSubBypassAtoB] = useState<boolean>(false);

  // Play test tone pattern
  const handlePlaySignal = async (type: 'sub_40hz' | 'sub_sweep' | 'kick_808' | 'groove' | 'edm') => {
    setActiveTestSignal(type);
    setIsPlaying(true);
    await engine.playTestTone(type);
  };

  const handleStopAudio = () => {
    engine.stopAudio();
    setIsPlaying(false);
    setActiveTestSignal(null);
  };

  const handleTogglePlayPause = () => {
    const playing = engine.togglePlayPause();
    setIsPlaying(playing);
    if (!playing) {
      setActiveTestSignal(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLoadedFileName(file.name);
      setActiveTestSignal('user_file');
      setIsPlaying(true);
      await engine.playAudioFile(file);
    }
  };

  const handleToggleSubBypass = () => {
    const nextBypass = !subBypassAtoB;
    setSubBypassAtoB(nextBypass);
    // A/B test: bypass subsonic and crossover
    if (nextBypass) {
      engine.setSubsonic(10);
      engine.setCrossover(20000, 'BYPASS');
    } else {
      engine.setSubsonic(subsonicFreq);
      engine.setCrossover(crossoverFreq, crossoverActive ? 'LOWPASS' : 'BYPASS');
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0D0F14] p-2 gap-1.5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1.5 bg-[#141720] border border-[#232938] rounded-md gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            SUB LAB • REAL-TIME MP3 & CROSSOVER SUB TESTER
          </span>
          <span className="text-[9px] font-mono-console text-amber-400">
            LIVE WEB AUDIO DSP ENGINE
          </span>
        </div>

        {/* Instant A/B Bypass Switch */}
        <button
          type="button"
          onClick={handleToggleSubBypass}
          className={`px-3 py-0.5 text-[9px] font-mono-console font-bold rounded flex items-center gap-1.5 border transition-all shrink-0 ${
            subBypassAtoB
              ? 'bg-[#291717] text-amber-300 border-amber-600'
              : 'bg-[#15231D] text-emerald-400 border-emerald-700'
          }`}
          title="Instant A/B listening comparison between raw source audio and DSP-processed audio"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              subBypassAtoB ? 'bg-amber-400 led-glow-amber' : 'bg-emerald-400 led-glow-green'
            }`}
          />
          {subBypassAtoB ? 'A/B: RAW DIRECT BYPASS' : 'A/B: TK EQ MASTER DSP ACTIVE'}
        </button>
      </div>

      {/* Main Grid: Local MP3 File Loader & Test Generator */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-2.5 items-stretch">
        {/* Panel 1: Local MP3 / WAV Audio File Loader */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-cyan-400 mb-1.5 flex items-center gap-1.5 shadow-inner">
              <Disc className="w-3.5 h-3.5" />
              LOAD LOCAL AUDIO FILE (MP3, WAV, FLAC)
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-2.5">
              Select any audio file from your device to audition with 30-band graphic EQ, crossover cutoff, and bass boost.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleFileUpload}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 bg-[#181E2B] hover:bg-[#20293C] text-slate-200 border-2 border-dashed border-[#344057] rounded-lg font-mono-console text-xs flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-5 h-5 text-cyan-400" />
              <span className="font-bold">
                {loadedFileName ? loadedFileName : 'Tap to Browse & Load Audio Track'}
              </span>
              <span className="text-[9px] text-slate-500">
                Processed locally with zero cloud upload
              </span>
            </button>
          </div>

          {/* Audio Transport Controls */}
          <div className="flex items-center gap-2 pt-3 border-t border-[#1C222E]">
            <button
              type="button"
              onClick={handleTogglePlayPause}
              className={`flex-1 py-2 font-mono-console text-xs font-bold rounded flex items-center justify-center gap-1.5 shadow transition-all ${
                isPlaying
                  ? 'bg-amber-500 text-black'
                  : 'bg-[#1C222F] text-slate-200 hover:bg-[#252E40]'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'PAUSE' : 'PLAY'}
            </button>

            <button
              type="button"
              onClick={handleStopAudio}
              className="px-4 py-2 bg-[#251717] hover:bg-[#331C1C] text-red-300 font-mono-console text-xs font-bold rounded flex items-center justify-center gap-1 border border-[#4A2525] transition-colors"
            >
              <Square className="w-3.5 h-3.5" />
              STOP
            </button>
          </div>
        </div>

        {/* Panel 2: Built-in Sub-Bass Synthesizer Test Tones */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-amber-400 mb-1.5 flex items-center gap-1.5 shadow-inner">
              <Volume2 className="w-3.5 h-3.5" />
              BUILT-IN SUB TEST SIGNALS
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-2">
              Calibrated test tones to inspect subwoofer excursion, cabinet rattle, and crossover frequency blending.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handlePlaySignal('sub_40hz')}
                className={`p-2 rounded border text-left font-mono-console transition-all ${
                  activeTestSignal === 'sub_40hz'
                    ? 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-md'
                    : 'bg-[#161B26] border-[#222A3B] text-slate-300 hover:bg-[#1E2535]'
                }`}
              >
                <div className="text-[10px] font-bold">40 Hz Pure Sine Tone</div>
                <div className="text-[8px] text-slate-500">Continuous deep sub reference</div>
              </button>

              <button
                type="button"
                onClick={() => handlePlaySignal('sub_sweep')}
                className={`p-2 rounded border text-left font-mono-console transition-all ${
                  activeTestSignal === 'sub_sweep'
                    ? 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-md'
                    : 'bg-[#161B26] border-[#222A3B] text-slate-300 hover:bg-[#1E2535]'
                }`}
              >
                <div className="text-[10px] font-bold">20Hz - 120Hz Sub Sweep</div>
                <div className="text-[8px] text-slate-500">Logarithmic frequency sweep</div>
              </button>

              <button
                type="button"
                onClick={() => handlePlaySignal('kick_808')}
                className={`p-2 rounded border text-left font-mono-console transition-all ${
                  activeTestSignal === 'kick_808'
                    ? 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-md'
                    : 'bg-[#161B26] border-[#222A3B] text-slate-300 hover:bg-[#1E2535]'
                }`}
              >
                <div className="text-[10px] font-bold">808 Sub-Bass Beat</div>
                <div className="text-[8px] text-slate-500">Trap / Hip-Hop transient test</div>
              </button>

              <button
                type="button"
                onClick={() => handlePlaySignal('edm')}
                className={`p-2 rounded border text-left font-mono-console transition-all ${
                  activeTestSignal === 'edm'
                    ? 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-md'
                    : 'bg-[#161B26] border-[#222A3B] text-slate-300 hover:bg-[#1E2535]'
                }`}
              >
                <div className="text-[10px] font-bold">EDM Drop & Bassline</div>
                <div className="text-[8px] text-slate-500">128 BPM electronic dynamic test</div>
              </button>
            </div>
          </div>

          {/* Dedicated Bass Boost & Subsonic Protection Control */}
          <div className="mt-3 pt-2 border-t border-[#1C222E]">
            <BassBoostPanel
              t={t}
              enabled={bassBoostEnabled}
              gainDb={bassBoostGain}
              centerFreq={bassBoostFreq}
              subsonicFreq={subsonicFreq}
              limiterEnabled={limiterEnabled}
              compact={true}
              onToggleEnabled={onToggleBassBoost}
              onChangeGain={(g) => onUpdateBassBoost(bassBoostFreq, g, g > 0 ? true : bassBoostEnabled)}
              onChangeCenterFreq={(f) => onUpdateBassBoost(f, bassBoostGain, bassBoostEnabled)}
              onChangeSubsonic={onUpdateSubsonic}
            />
          </div>

          {/* Current DSP Settings Readout */}
          <div className="pt-2 mt-2 border-t border-[#1C222E] flex justify-between text-[9px] font-mono-console text-slate-400">
            <span>SUBSONIC: {subsonicFreq === 0 ? 'OFF' : `${subsonicFreq} Hz`}</span>
            <span>XOVER: {crossoverFreq} Hz</span>
            <span className="text-emerald-400 font-bold">
              BOOST: {bassBoostEnabled ? `+${bassBoostGain.toFixed(1)} dB @ ${bassBoostFreq}Hz` : 'OFF'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
