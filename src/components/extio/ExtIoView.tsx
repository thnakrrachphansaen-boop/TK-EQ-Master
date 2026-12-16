import React, { useState } from 'react';
import { Cable, Cpu, Radio, ShieldCheck, Activity, CheckCircle2 } from 'lucide-react';

interface ExtIoViewProps {
  sampleRate: number;
  bitDepth: number;
  channels: number;
}

export const ExtIoView: React.FC<ExtIoViewProps> = ({
  sampleRate,
  bitDepth,
  channels
}) => {
  const [outputRouting, setOutputRouting] = useState<'speaker' | 'headphone' | 'bluetooth' | 'usb_dac'>('speaker');
  const [bufferSize, setBufferSize] = useState<'128' | '256' | '512'>('256');

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0D0F14] p-2 gap-1.5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between px-2.5 py-1.5 bg-[#141720] border border-[#232938] rounded-md gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono-console font-bold text-slate-200">
            EXT / IO • HARDWARE AUDIO ROUTING & DIAGNOSTICS
          </span>
          <span className="text-[9px] font-mono-console text-emerald-400">
            LOW-LATENCY FAST-PATH • 24-BIT CONVERTERS
          </span>
        </div>
        <div className="flex items-center gap-2 text-[9px] font-mono-console text-slate-400 shrink-0">
          <span>DRIVER: ANDROID AAUDIO / OPENSLES</span>
        </div>
      </div>

      {/* Main Grid: Routing Matrix & Driver Telemetry */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
        {/* Panel 1: Output Destination Matrix */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-cyan-400 mb-2 shadow-inner flex items-center gap-1.5">
              <Cable className="w-3.5 h-3.5" />
              PHYSICAL OUTPUT ROUTING
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-3">
              Direct audio stream to connected hardware interface or internal DAC:
            </p>

            <div className="space-y-1.5">
              {[
                { id: 'speaker', label: 'Android Phone Speakers (Internal)', desc: 'Optimized for small stereo speakers' },
                { id: 'headphone', label: '3.5mm Analog Audio Output', desc: 'Direct headphone out (16-300 ohms)' },
                { id: 'bluetooth', label: 'Bluetooth A2DP / LDAC / aptX-HD', desc: 'Wireless stream with delay compensation' },
                { id: 'usb_dac', label: 'USB-C External Audio Interface / DAC', desc: 'Bit-perfect direct master bus' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOutputRouting(opt.id as any)}
                  className={`w-full p-2 text-left rounded border font-mono-console transition-all flex items-start justify-between ${
                    outputRouting === opt.id
                      ? 'bg-cyan-950/70 border-cyan-500/80 text-cyan-200 shadow-sm'
                      : 'bg-[#151922] border-[#222A3B] text-slate-300 hover:bg-[#1C212E]'
                  }`}
                >
                  <div>
                    <div className="text-[10px] font-bold">{opt.label}</div>
                    <div className="text-[8px] text-slate-500">{opt.desc}</div>
                  </div>
                  {outputRouting === opt.id && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E] flex justify-between">
            <span>CLOCK SOURCE</span>
            <span className="text-cyan-400 font-bold">INTERNAL MASTER 48kHz</span>
          </div>
        </div>

        {/* Panel 2: DSP Latency & Buffer Frame Settings */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-amber-400 mb-2 shadow-inner flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              DSP BUFFER SIZE & LATENCY
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-4">
              Balance DSP buffer latency against CPU load for stutter-free audio output.
            </p>

            <div className="grid grid-cols-3 gap-2 mb-4">
              {[
                { size: '128', latency: '2.6 ms', mode: 'Ultra-Low' },
                { size: '256', latency: '5.3 ms', mode: 'Studio (Safe)' },
                { size: '512', latency: '10.6 ms', mode: 'Eco CPU' }
              ].map((b) => (
                <button
                  key={b.size}
                  type="button"
                  onClick={() => setBufferSize(b.size as any)}
                  className={`p-2.5 rounded border text-center font-mono-console transition-all ${
                    bufferSize === b.size
                      ? 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-md'
                      : 'bg-[#151922] border-[#222A3B] text-slate-400 hover:bg-[#1C212E]'
                  }`}
                >
                  <div className="text-xs font-bold">{b.size}</div>
                  <div className="text-[9px] text-amber-400/90">{b.latency}</div>
                  <div className="text-[8px] text-slate-500 mt-0.5">{b.mode}</div>
                </button>
              ))}
            </div>

            <div className="p-2.5 bg-[#0A0C10] border border-[#1E2432] rounded text-[9px] font-mono-console text-slate-300 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">AUDIO HARDWARE PIPELINE:</span>
                <span className="text-emerald-400 font-bold">ZERO DROP / NO OVERRUN</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">TOTAL ROUNDTRIP:</span>
                <span className="text-amber-400 font-bold">{bufferSize === '128' ? '4.8 ms' : bufferSize === '256' ? '7.5 ms' : '12.8 ms'}</span>
              </div>
            </div>
          </div>

          <div className="text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E] flex justify-between">
            <span>THREAD PRIORITY</span>
            <span className="text-emerald-400 font-bold">REALTIME AUDIO THREAD</span>
          </div>
        </div>

        {/* Panel 3: Stream Quality & Converter Info */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#121620] border border-[#232B3B] rounded-lg shadow-lg">
          <div>
            <div className="px-3 py-1 bg-[#0A0D12] rounded border border-[#1E2535] text-[11px] font-mono-console font-bold text-emerald-400 mb-2 shadow-inner flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              HARDWARE STREAM TELEMETRY
            </div>
            <p className="text-[10px] font-mono-console text-slate-400 mb-3">
              Real-time stream resolution and native audio engine statistics:
            </p>

            <div className="space-y-2 font-mono-console text-xs">
              <div className="p-2 bg-[#0A0D12] rounded border border-[#1E2533] flex justify-between items-center">
                <span className="text-slate-400 text-[10px]">SAMPLE RATE</span>
                <span className="text-emerald-400 font-bold">{sampleRate} Hz</span>
              </div>

              <div className="p-2 bg-[#0A0D12] rounded border border-[#1E2533] flex justify-between items-center">
                <span className="text-slate-400 text-[10px]">QUANTIZATION</span>
                <span className="text-cyan-400 font-bold">{bitDepth}-BIT FIXED POINT</span>
              </div>

              <div className="p-2 bg-[#0A0D12] rounded border border-[#1E2533] flex justify-between items-center">
                <span className="text-slate-400 text-[10px]">CHANNELS</span>
                <span className="text-amber-400 font-bold">{channels} (STEREO L / R)</span>
              </div>

              <div className="p-2 bg-[#0A0D12] rounded border border-[#1E2533] flex justify-between items-center">
                <span className="text-slate-400 text-[10px]">AAUDIO FAST-TRACK</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> ENABLED
                </span>
              </div>
            </div>
          </div>

          <div className="text-[9px] font-mono-console text-slate-400 pt-2 border-t border-[#1C222E] flex justify-between">
            <span>DEVICE OS</span>
            <span className="text-slate-300">ANDROID 9+ / API 28+ NATIVE</span>
          </div>
        </div>
      </div>
    </div>
  );
};
