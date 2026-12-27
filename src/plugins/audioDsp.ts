import { registerPlugin, PluginListenerHandle } from '@capacitor/core';
import { AudioDspEngine } from '../services/audioDspEngine';
import { SystemCaptureStatus } from '../types/dsp';
import type { MbcBandConfig } from '../types/mbc';

export interface SystemAudioPcmEvent {
  sessionId: string;
  generation: number;
  sampleRate: number;
  channels: number;
  captureTimestampNanos?: number;
  pcmBase64: string;
  rmsDb?: number;
  peakLinear?: number;
  peakDb?: number;
  allZero?: boolean;
  silentChunks?: number;
  totalChunks?: number;
  chunkCount?: number;
  silentChunkCount?: number;
  silentChunkRatio?: number;
}

export interface SystemAudioStatusEvent {
  sessionId: string;
  generation: number;
  status: SystemCaptureStatus;
  reason?: string;
  timestampMs?: number;
}

export interface MediaSessionStatus {
  title: string;
  artist: string;
  album: string;
  sourceApp: string;
  isPlaying: boolean;
  sessionStatus?: string;
  packageName?: string;
  listenerEnabled?: boolean;
  listenerConnected?: boolean;
  activeSessions?: number;
  diagnostic?: string;
}

export interface NativeMbcResult {
  configured: boolean;
  active: boolean;
  mode: string;
  channelsConfigured?: number;
  bandsConfigured?: number;
  readBackVerified?: boolean;
  outputSampleRate?: number;
  appDspFallbackAvailable?: boolean;
  gainReductionAvailable: boolean;
  routingVerified: boolean;
  reason?: string;
  note?: string;
}

export interface AudioRoutingDevice {
  name: string;
  kind: string;
}

export interface AudioRoutingStatus {
  bluetoothConnected: boolean;
  wiredUsbConnected: boolean;
  inputDevices: AudioRoutingDevice[];
  outputDevices: AudioRoutingDevice[];
  outputRoute: string;
  native: boolean;
}

export interface GlobalDspStatus {
  sessionId: number;
  global: boolean;
  controlOk: boolean;
  equalizerControl: boolean;
  bassBoostControl: boolean;
  virtualizerControl: boolean;
  dynamicsControl: boolean;
  equalizerEnabled: boolean;
  dspEnabled: boolean;
  nativeBandCount: number;
  note: string;
}

export interface AudioDspPluginInterface {
  getMonotonicClock(): Promise<{ elapsedRealtimeNanos: number }>;
  exportDiagnosticsFile(options: { json: string }): Promise<{ shared: boolean; filename?: string }>;
  setMasterDsp(options: { enabled: boolean }): Promise<{ success: boolean }>;
  setBandGain(options: { channel: string; bandIndex: number; gainDb: number }): Promise<{ success: boolean }>;
  setAllBands(options: { channel: string; gains: number[] }): Promise<{ success: boolean }>;
  setVolume(options: { channel: string; gainDb: number }): Promise<{ success: boolean }>;
  setNativeMbc(options: { enabled: boolean; bands: MbcBandConfig[] }): Promise<NativeMbcResult>;
  setCompressor(options: {
    enabled: boolean;
    threshold: number;
    ratio: number;
    knee: number;
    attack: number;
    release: number;
  }): Promise<{ success: boolean }>;
  setLimiter(options: { enabled: boolean }): Promise<{ success: boolean }>;
  setBassBoost(options: { enabled: boolean; strength: number }): Promise<{ success: boolean }>;
  setVirtualizer(options: { enabled: boolean; strength: number }): Promise<{ success: boolean }>;
  requestAudioPermission(): Promise<{ granted: boolean }>;
  requestNotificationListener(): Promise<{ enabled: boolean }>;
  getAudioRoutingStatus(): Promise<AudioRoutingStatus>;
  getGlobalDspStatus(): Promise<GlobalDspStatus>;
  openPermissionSettings(): Promise<{ opened: boolean }>;
  getMediaSessionStatus(): Promise<MediaSessionStatus>;
  getNowPlayingMetadata(): Promise<MediaSessionStatus>;
  startSystemCapture(): Promise<{
    started: boolean;
    status: SystemCaptureStatus;
    reason?: string;
    sessionId?: string;
    generation?: number;
  }>;
  stopSystemCapture(options?: { sessionId: string; generation: number }): Promise<{ stopped: boolean; status?: string }>;
  getSystemCaptureStatus(): Promise<{ status: SystemCaptureStatus; active: boolean }>;
  resumeSystemCaptureIfAuthorized(): Promise<{
    resumed: boolean;
    requiresPrompt?: boolean;
    status: SystemCaptureStatus;
  }>;
  addListener(
    eventName: 'systemAudioPcm',
    listenerFunc: (event: SystemAudioPcmEvent) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'systemAudioStatus',
    listenerFunc: (event: SystemAudioStatusEvent) => void
  ): Promise<PluginListenerHandle>;
}

// Web fallback implementation that routes to Web Audio DSP engine
class AudioDspWebFallback implements AudioDspPluginInterface {
  private engine = AudioDspEngine.getInstance();

  async getMonotonicClock(): Promise<{ elapsedRealtimeNanos: number }> {
    return { elapsedRealtimeNanos: performance.now() * 1e6 };
  }

  async exportDiagnosticsFile(_options: { json: string }): Promise<{ shared: boolean }> {
    return { shared: false };
  }

  async setMasterDsp(options: { enabled: boolean }): Promise<{ success: boolean }> {
    this.engine.setMasterDsp(options.enabled);
    return { success: true };
  }

  async setBandGain(options: { channel: string; bandIndex: number; gainDb: number }): Promise<{ success: boolean }> {
    const ch = options.channel === 'L' ? 'L' : options.channel === 'R' ? 'R' : 'BOTH';
    this.engine.setBandGain(ch, options.bandIndex, options.gainDb);
    return { success: true };
  }

  async setAllBands(options: { channel: string; gains: number[] }): Promise<{ success: boolean }> {
    const ch = options.channel === 'L' ? 'L' : options.channel === 'R' ? 'R' : 'BOTH';
    options.gains.forEach((g, idx) => {
      this.engine.setBandGain(ch, idx, g);
    });
    return { success: true };
  }

  async setVolume(options: { channel: string; gainDb: number }): Promise<{ success: boolean }> {
    if (options.channel === 'L' || options.channel === 'R') {
      this.engine.setChannelVolume(options.channel, options.gainDb);
    }
    return { success: true };
  }

  async setNativeMbc(): Promise<NativeMbcResult> {
    return {
      configured: false,
      active: false,
      mode: 'native_api_unavailable',
      appDspFallbackAvailable: true,
      gainReductionAvailable: false,
      routingVerified: false,
      note: 'Native DynamicsProcessing is Android API 28+ only. App DSP LR4 MBC is available separately.'
    };
  }

  async setCompressor(): Promise<{ success: boolean }> {
    // Legacy broadband endpoint is intentionally inert. Use setNativeMbc or
    // AudioDspEngine.setMbcBands for the real ten-independent-band processors.
    return { success: false };
  }

  async setLimiter(options: { enabled: boolean }): Promise<{ success: boolean }> {
    this.engine.setLimiterEnabled(options.enabled);
    return { success: true };
  }

  async setBassBoost(options: { enabled: boolean; strength: number }): Promise<{ success: boolean }> {
    const gainDb = options.enabled ? (options.strength / 1000) * 12 : 0;
    this.engine.setBassBoost(60, gainDb);
    return { success: true };
  }

  async setVirtualizer(options: { enabled: boolean; strength: number }): Promise<{ success: boolean }> {
    const width = options.enabled ? 100 + (options.strength / 1000) * 100 : 100;
    this.engine.setStereoWidth(width);
    return { success: true };
  }

  async requestAudioPermission(): Promise<{ granted: boolean }> {
    try {
      const active = await this.engine.toggleMicrophone();
      return { granted: active };
    } catch {
      return { granted: false };
    }
  }

  async requestNotificationListener(): Promise<{ enabled: boolean }> {
    return { enabled: true };
  }

  async getGlobalDspStatus(): Promise<GlobalDspStatus> {
    return {
      sessionId: -1,
      global: false,
      controlOk: false,
      equalizerControl: false,
      bassBoostControl: false,
      virtualizerControl: false,
      dynamicsControl: false,
      equalizerEnabled: false,
      dspEnabled: false,
      nativeBandCount: 0,
      note: 'Global session-0 AudioEffect is available only in the Android native app'
    };
  }

  async getAudioRoutingStatus(): Promise<AudioRoutingStatus> {
    try {
      const devices = navigator.mediaDevices?.enumerateDevices
        ? await navigator.mediaDevices.enumerateDevices()
        : [];
      return {
        bluetoothConnected: false,
        wiredUsbConnected: false,
        inputDevices: devices.filter((d) => d.kind === 'audioinput').map((d) => ({
          name: d.label || '',
          kind: 'Audio input'
        })),
        outputDevices: devices.filter((d) => d.kind === 'audiooutput').map((d) => ({
          name: d.label || '',
          kind: 'Audio output'
        })),
        outputRoute: 'Browser-managed audio output (exact route unavailable)',
        native: false
      };
    } catch {
      return {
        bluetoothConnected: false,
        wiredUsbConnected: false,
        inputDevices: [],
        outputDevices: [],
        outputRoute: 'Browser-managed audio output (exact route unavailable)',
        native: false
      };
    }
  }

  async openPermissionSettings(): Promise<{ opened: boolean }> {
    return { opened: false };
  }

  async getMediaSessionStatus(): Promise<MediaSessionStatus> {
    return {
      title: '',
      artist: '',
      album: '',
      sourceApp: 'Media Session ใช้ได้เฉพาะบน Android',
      isPlaying: false,
      sessionStatus: 'unsupported',
      listenerEnabled: false,
      listenerConnected: false,
      activeSessions: 0,
      diagnostic: 'Web fallback ไม่สามารถอ่าน Android MediaSession ได้'
    };
  }

  async getNowPlayingMetadata(): Promise<MediaSessionStatus> {
    return this.getMediaSessionStatus();
  }

  async startSystemCapture(): Promise<{ started: boolean; status: SystemCaptureStatus; reason?: string }> {
    const started = await this.engine.startSystemCapture();
    return {
      started,
      status: this.engine.getSystemCaptureStatus()
    };
  }

  async stopSystemCapture(): Promise<{ stopped: boolean; status?: string }> {
    await this.engine.stopSystemCapture();
    return { stopped: true };
  }

  async getSystemCaptureStatus(): Promise<{ status: SystemCaptureStatus; active: boolean }> {
    const status = this.engine.getSystemCaptureStatus();
    return { status, active: status === 'active' };
  }

  async resumeSystemCaptureIfAuthorized(): Promise<{
    resumed: boolean;
    requiresPrompt?: boolean;
    status: SystemCaptureStatus;
  }> {
    return { resumed: false, requiresPrompt: false, status: 'idle' };
  }

  async addListener(): Promise<PluginListenerHandle> {
    return { remove: async () => {} };
  }
}

export const AudioDspPlugin = registerPlugin<AudioDspPluginInterface>('AudioDspPlugin', {
  web: () => new AudioDspWebFallback()
});
