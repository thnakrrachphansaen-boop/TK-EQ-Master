import React, { useEffect, useMemo, useState } from 'react';
import type { AudioDspEngine, SystemAudioTelemetry } from '../../services/audioDspEngine';
import { Capacitor } from '@capacitor/core';
import { AudioDspPlugin } from '../../plugins/audioDsp';

interface Props {
  engine: AudioDspEngine;
}

const emptyTelemetry = (): SystemAudioTelemetry => ({
  runningMs: 0,
  receivedChunks: 0,
  latencySamples: 0,
  clockCalibrated: false,
  clockUncertaintyMs: null,
  androidToJsMs: { median: null, p95: null, max: null },
  estimatedToWebAudioMs: { median: null, p95: null, max: null },
  decodeEnqueueMs: { median: null, p95: null, max: null },
  queueLatencyMs: 0,
  ringOverflowFrames: 0,
  ringDroppedFrames: 0,
  underrunFrames: 0,
  underrunEvents: 0,
  outputCallbackOverruns: 0,
  outputCallbackMaxMs: 0,
  sampleRate: 48000,
  androidInput: { rmsDb: null, peakDb: null, chunkCount: null, silentChunkCount: null, silentChunkRatio: null },
  webAudioInput: { rmsDb: null, peakDb: null, chunkCount: null, silentChunkCount: null, silentChunkRatio: null },
  ringBufferOutput: { rmsDb: null, peakDb: null, chunkCount: null, silentChunkCount: null, silentChunkRatio: null, measurementPoint: 'ScriptProcessor outputBuffer before DSP chain.' },
  dspOutput: { rmsDb: null, peakDb: null, measurementPoint: 'Post-DSP, pre-Analysis mute AnalyserNode tap.' },
  mediaProjection: { status: 'not_requested', requested: false, granted: false, error: null, lastReason: null, updatedAt: null },
  testStartedAt: null,
  testEndedAt: null,
  note: ''
});

const fmt = (value: number | null, suffix = ' ms') =>
  value === null ? 'ไม่มีข้อมูล' : `${value.toFixed(2)}${suffix}`;
const fmtCount = (value: number | null) => value === null ? 'ไม่มีข้อมูล' : value.toLocaleString();

export function SystemAudioDiagnosticsPanel({ engine }: Props) {
  const [metrics, setMetrics] = useState<SystemAudioTelemetry>(() => engine.getSystemCaptureTelemetry() || emptyTelemetry());
  const [visibility, setVisibility] = useState(document.visibilityState);

  useEffect(() => {
    const update = () => setMetrics(engine.getSystemCaptureTelemetry());
    const timer = window.setInterval(update, 1000);
    const onVisibility = () => {
      setVisibility(document.visibilityState);
      update();
    };
    document.addEventListener('visibilitychange', onVisibility);
    update();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [engine]);

  const exportReport = async () => {
    const report = {
      app: 'TK EQ-Master',
      buildNumber: import.meta.env.VITE_BUILD_NUMBER || null,
      exportedAt: new Date().toISOString(),
      test: { startedAt: metrics.testStartedAt, endedAt: metrics.testEndedAt, status: metrics.testStartedAt ? (metrics.testEndedAt ? 'completed' : 'in_progress') : 'not_started' },
      documentVisibilityAtExport: document.visibilityState,
      telemetry: engine.getSystemCaptureTelemetry(),
      measurementDefinitions: {
        androidToJs: 'AudioRecord read completion timestamp to Capacitor PCM event callback in JavaScript; Android elapsedRealtimeNanos is mapped to performance.now using 7 bridge clock probes and the lowest-RTT midpoint offset.',
        estimatedToWebAudio: 'Android-to-JS measured latency + ring queue duration at enqueue + one 1024-frame ScriptProcessor quantum. Estimate only; not a direct hardware loopback measurement.',
        notMeasured: ['YouTube/source-app internal buffering', 'actual speaker/DAC acoustic output latency', 'Bluetooth codec and wireless transport latency', 'physical sound arrival at the listener']
      },
      clockCalibration: {
        method: '7 native monotonic-clock round trips; select lowest RTT; offset = JS midpoint - Android elapsedRealtimeNanos; uncertainty estimate = half selected RTT.',
        uncertaintyMs: metrics.clockUncertaintyMs,
        caveat: 'Half-RTT is a lower-bound estimate of bridge timing uncertainty, not a formal hard bound. Scheduling asymmetry and WebView pauses can add error.'
      },
      audioLevels: {
        androidInput: metrics.androidInput,
        webAudioInput: metrics.webAudioInput,
        ringBufferOutput: metrics.ringBufferOutput,
        dspOutput: metrics.dspOutput
      },
      ringBufferOutputMeasurementPoint: metrics.ringBufferOutput.measurementPoint,
      dspOutputMeasurementPoint: metrics.dspOutput.measurementPoint,
      mediaProjection: metrics.mediaProjection
    };
    const json = JSON.stringify(report, null, 2);
    if (Capacitor.isNativePlatform()) {
      await AudioDspPlugin.exportDiagnosticsFile({ json });
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `TK-EQ-Master-audio-diagnostics-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const latencyRows = useMemo(() => [
    { label: 'Android อ่าน PCM → JavaScript รับ', stats: metrics.androidToJsMs },
    { label: 'ประมาณถึง Web Audio callback', stats: metrics.estimatedToWebAudioMs },
    { label: 'ถอดรหัส + ใส่ Ring Buffer', stats: metrics.decodeEnqueueMs }
  ], [metrics]);

  return (
    <section className="mx-3 my-4 rounded-xl border border-cyan-900/60 bg-slate-950/90 p-4 text-slate-100 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold tracking-wide text-cyan-300">REAL AUDIO PIPELINE DIAGNOSTICS</div>
          <div className="mt-1 text-xs text-slate-400">สรุปการรับ PCM และสุขภาพ Buffer แบบไม่ log ทุก sample</div>
        </div>
        <button type="button" onClick={exportReport} className="rounded-lg border border-cyan-700 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-950">
          Export JSON
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-400">PCM CHUNKS</div><div className="text-lg font-bold tabular-nums">{metrics.receivedChunks}</div></div>
        <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-400">เก็บข้อมูล</div><div className="text-lg font-bold tabular-nums">{(metrics.runningMs / 1000).toFixed(0)} s</div></div>
        <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-400">CLOCK OFFSET</div><div className="text-lg font-bold">{metrics.clockCalibrated ? 'พร้อม' : 'รอ'}</div><div className="text-[10px] text-slate-500">±{fmt(metrics.clockUncertaintyMs)}</div></div>
        <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-400">WEBVIEW</div><div className="text-sm font-bold">{visibility === 'visible' ? 'เปิดจอ' : 'เบื้องหลัง'}</div></div>
        <div className="rounded-lg bg-slate-900 p-3"><div className="text-[10px] text-slate-400">BUILD</div><div className="text-lg font-bold tabular-nums">#{import.meta.env.VITE_BUILD_NUMBER || '—'}</div></div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs">
          <thead className="text-[10px] uppercase text-slate-400"><tr><th className="py-2">Latency</th><th className="py-2">Median</th><th className="py-2">P95</th><th className="py-2">สูงสุด</th></tr></thead>
          <tbody>
            {latencyRows.map(row => <tr key={row.label} className="border-t border-slate-800"><td className="py-2 pr-2 text-slate-300">{row.label}</td><td className="py-2 tabular-nums">{fmt(row.stats.median)}</td><td className="py-2 tabular-nums">{fmt(row.stats.p95)}</td><td className="py-2 tabular-nums">{fmt(row.stats.max)}</td></tr>)}
          </tbody>
        </table>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
        <div><span className="text-slate-400">Ring queue:</span> <b className="tabular-nums">{fmt(metrics.queueLatencyMs)}</b></div>
        <div><span className="text-slate-400">Ring overflow:</span> <b className="tabular-nums">{metrics.ringOverflowFrames} frames</b></div>
        <div><span className="text-slate-400">Ring dropped:</span> <b className="tabular-nums">{metrics.ringDroppedFrames} frames</b></div>
        <div><span className="text-slate-400">Underrun:</span> <b className="tabular-nums">{metrics.underrunFrames} frames / {metrics.underrunEvents} events</b></div>
        <div><span className="text-slate-400">Callback overrun:</span> <b className="tabular-nums">{metrics.outputCallbackOverruns}</b></div>
        <div><span className="text-slate-400">Callback สูงสุด:</span> <b className="tabular-nums">{fmt(metrics.outputCallbackMaxMs)}</b></div>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        {([
          ['Android Input', metrics.androidInput],
          ['Web Audio Input', metrics.webAudioInput],
          ['Ring Buffer Output', metrics.ringBufferOutput]
        ] as const).map(([label, level]) => <div key={label} className="rounded-lg bg-slate-900 p-3">
          <div className="mb-2 font-semibold text-cyan-300">{label}</div>
          <div>RMS: <b>{fmt(level.rmsDb, ' dBFS')}</b></div>
          <div>Peak: <b>{fmt(level.peakDb, ' dBFS')}</b></div>
          <div>Chunk count: <b>{fmtCount(level.chunkCount)}</b></div>
          <div>All-zero chunks: <b>{fmtCount(level.silentChunkCount)}</b></div>
          <div>All-zero ratio: <b>{level.silentChunkRatio === null ? 'ไม่มีข้อมูล' : `${(level.silentChunkRatio * 100).toFixed(1)}%`}</b></div>
          {'measurementPoint' in level && <div className="mt-2 text-[10px] leading-relaxed text-slate-400">วัดที่: {level.measurementPoint}</div>}
        </div>)}
        <div className="rounded-lg bg-slate-900 p-3">
          <div className="mb-2 font-semibold text-cyan-300">DSP Output</div>
          <div>RMS: <b>{fmt(metrics.dspOutput.rmsDb, ' dBFS')}</b></div>
          <div>Peak: <b>{fmt(metrics.dspOutput.peakDb, ' dBFS')}</b></div>
          <div className="mt-2 text-[10px] leading-relaxed text-slate-400">วัดที่: {metrics.dspOutput.measurementPoint}</div>
        </div>
      </div>
      <div className="mt-3 rounded-lg bg-slate-900 p-3 text-xs">
        <div className="font-semibold text-cyan-300">MediaProjection</div>
        <div>Status: <b>{metrics.mediaProjection.status}</b> · Requested: <b>{metrics.mediaProjection.requested ? 'Yes' : 'No'}</b> · Granted: <b>{metrics.mediaProjection.granted ? 'Yes' : 'No'}</b></div>
        <div>Error: <b>{metrics.mediaProjection.error || 'None'}</b></div>
        <div>Reason: <span className="text-slate-400">{metrics.mediaProjection.lastReason || '—'}</span></div>
        <div>Updated: <b>{metrics.mediaProjection.updatedAt || 'ไม่มีข้อมูล'}</b></div>
        <div>Test started: <b>{metrics.testStartedAt || 'ไม่มีข้อมูล'}</b></div>
        <div>Test ended: <b>{metrics.testEndedAt || 'ยังไม่จบ / ไม่มีข้อมูล'}</b></div>
      </div>
      <p className="mt-3 border-t border-slate-800 pt-3 text-[10px] leading-relaxed text-slate-400">{metrics.note}</p>
    </section>
  );
}
