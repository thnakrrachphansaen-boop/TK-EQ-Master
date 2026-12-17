import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';
import { SystemCaptureStatus } from '../types/dsp';

export interface SystemAudioSupportStatus {
  supported: boolean;
  sdkInt: number;
  native: boolean;
}

export interface SystemAudioPermissionStatus {
  supported: boolean;
  recordAudioGranted: boolean;
  running: boolean;
  status: SystemCaptureStatus;
}

export interface SystemAudioCaptureResult {
  started: boolean;
  supported: boolean;
  permissionGranted?: boolean;
  status?: SystemCaptureStatus;
  message: string;
}

export interface SystemAudioPcmChunkEvent {
  pcm16?: string;
  pcmBase64?: string;
  sampleRate?: number;
  channels?: number;
  rms?: number;
  rmsDb?: number;
  allZero?: boolean;
}

export interface SystemAudioStateEvent {
  state?: string;
  status?: SystemCaptureStatus;
  reason?: string;
  code?: number;
}

export interface SystemAudioCaptureEvent {
  pcm16?: string;
  pcmBase64?: string;
  sampleRate?: number;
  channels?: number;
  rms?: number;
  rmsDb?: number;
  allZero?: boolean;
  state?: string;
  status?: SystemCaptureStatus;
  reason?: string;
  code?: number;
}

export interface SystemAudioCapturePluginInterface {
  isSupported(): Promise<SystemAudioSupportStatus>;
  checkCapturePermissions(): Promise<SystemAudioPermissionStatus>;
  getSystemCaptureStatus(): Promise<{ status: SystemCaptureStatus; active: boolean; supported: boolean }>;
  startSystemAudioCapture(): Promise<SystemAudioCaptureResult>;
  stopSystemAudioCapture(): Promise<{ stopped: boolean }>;
  resumeSystemCaptureIfAuthorized(): Promise<{
    resumed: boolean;
    requiresPrompt?: boolean;
    status: SystemCaptureStatus;
  }>;
  addListener(
    eventName: 'systemAudioPcm',
    listenerFunc: (event: SystemAudioPcmChunkEvent) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'systemAudioState',
    listenerFunc: (event: SystemAudioStateEvent) => void
  ): Promise<PluginListenerHandle>;
}

const nativePlugin = registerPlugin<SystemAudioCapturePluginInterface>('SystemAudioCapturePlugin', {
  web: () => ({
    async isSupported(): Promise<SystemAudioSupportStatus> {
      const hasDisplayMedia =
        typeof navigator !== 'undefined' &&
        typeof (navigator.mediaDevices as (MediaDevices & { getDisplayMedia?: unknown }) | undefined)
          ?.getDisplayMedia === 'function';
      return {
        supported: hasDisplayMedia && !Capacitor.isNativePlatform(),
        sdkInt: 0,
        native: false
      };
    },
    async checkCapturePermissions(): Promise<SystemAudioPermissionStatus> {
      return {
        supported: false,
        recordAudioGranted: false,
        running: false,
        status: 'idle'
      };
    },
    async getSystemCaptureStatus() {
      return {
        status: 'idle' as SystemCaptureStatus,
        active: false,
        supported: false
      };
    },
    async startSystemAudioCapture(): Promise<SystemAudioCaptureResult> {
      return {
        started: false,
        supported: false,
        permissionGranted: false,
        status: 'restricted_browser',
        message:
          'Cross-app/system audio capture is not available in a standard mobile or desktop browser. Use the Android APK on Android 10 or later.'
      };
    },
    async stopSystemAudioCapture() {
      return { stopped: true };
    },
    async resumeSystemCaptureIfAuthorized() {
      return {
        resumed: false,
        requiresPrompt: false,
        status: 'idle' as SystemCaptureStatus
      };
    },
    async addListener(): Promise<PluginListenerHandle> {
      return { remove: async () => {} };
    }
  })
});

export type CaptureEventListener = (event: SystemAudioCaptureEvent) => void;

export const SystemAudioCapture = Object.assign(nativePlugin, {
  addCaptureListener(
    eventName: 'systemAudioPcm' | 'systemAudioState',
    listener: CaptureEventListener
  ): Promise<PluginListenerHandle> {
    if (eventName === 'systemAudioPcm') {
      return nativePlugin.addListener('systemAudioPcm', listener);
    }
    return nativePlugin.addListener('systemAudioState', listener);
  }
});
