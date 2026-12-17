import { registerPlugin } from '@capacitor/core';

export interface SystemAudioCaptureResult {
  started: boolean;
  supported: boolean;
  permissionGranted?: boolean;
  message: string;
}

interface SystemAudioCapturePluginInterface {
  startSystemAudioCapture(): Promise<SystemAudioCaptureResult>;
  stopSystemAudioCapture(): Promise<{ stopped: boolean }>;
}

type CaptureEventListener = (event: {
  pcm16?: string;
  sampleRate?: number;
  channels?: number;
  rms?: number;
  state?: string;
  code?: number;
}) => void;

type ListenerHandle = { remove: () => Promise<void> };

const nativePlugin = registerPlugin<SystemAudioCapturePluginInterface>('SystemAudioCapturePlugin', {
  web: () => ({
    async startSystemAudioCapture() {
      return {
        started: false,
        supported: false,
        permissionGranted: false,
        message: 'Cross-app/system audio capture is not available in a standard mobile or desktop browser. Use the Android APK on Android 10 or later.'
      };
    },
    async stopSystemAudioCapture() {
      return { stopped: true };
    }
  })
});

export const SystemAudioCapture = Object.assign(nativePlugin, {
  addCaptureListener(eventName: 'systemAudioPcm' | 'systemAudioState', listener: CaptureEventListener): Promise<ListenerHandle> {
    return (nativePlugin as unknown as {
      addListener: (name: string, callback: CaptureEventListener) => Promise<ListenerHandle>
    }).addListener(eventName, listener);
  }
});
