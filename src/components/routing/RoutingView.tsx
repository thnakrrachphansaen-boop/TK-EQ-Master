import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bluetooth, CircleHelp, LockKeyhole, RefreshCw, Router, ShieldCheck, Usb, X } from 'lucide-react';
import { AudioHealthDiagnostics, AudioSourceKind, AbCompareMode } from '../../types/dsp';
import { AudioDspPlugin, AudioRoutingStatus } from '../../plugins/audioDsp';
import { SystemAudioCapture } from '../../plugins/systemAudioCapture';
import { AudioDspEngine } from '../../services/audioDspEngine';
import { LineInPanel } from '../common/LineInPanel';
import { getTranslation } from '../../i18n/translations';

type Language = 'th' | 'en' | 'lo';
type Panel = 'guide' | 'privacy' | null;
type SystemCaptureStatus = 'idle' | 'requesting' | 'waiting' | 'capturing' | 'unsupported' | 'error';

interface RoutingViewProps {
  language: Language;
  diagnostics: AudioHealthDiagnostics;
  masterDspOn: boolean;
  abCompareMode: AbCompareMode;
  isLineInActive: boolean;
  engine: AudioDspEngine;
  isAudioPlaying: boolean;
  onTogglePlayDemo: () => void;
  onUploadAudioFile: (file: File) => void;
  onShowToast: (message: string) => void;
}

const copy = {
  th: {
    title: 'เส้นทางเสียง', subtitle: 'สถานะสัญญาณและอุปกรณ์เสียงจากระบบจริง',
    input: 'ต้นทางเสียง', dsp: 'ประมวลผล DSP', output: 'ทางออกเสียง',
    internal: 'Internal Player / Audio File', external: 'External Live Line-In / USB Audio',
    microphone: 'ไมโครโฟน / อินพุตเสียงสด', idle: 'ไม่มีแหล่งสัญญาณที่กำลังทำงาน',
    dspOn: 'DSP ทำงาน', dspOff: 'DSP ปิด / BYPASS', dspWaiting: 'DSP เปิด • รอสัญญาณเสียง',
    bluetooth: 'บลูทูธ (Bluetooth)', wired: 'สาย / AUX / USB', activeOutput: 'ทางออกเสียง (Active Output)',
    connected: 'ตรวจพบอุปกรณ์', notConnected: 'ไม่พบอุปกรณ์ที่เชื่อมต่อ',
    available: 'อุปกรณ์ที่ระบบตรวจพบ', noDeviceName: 'ระบบไม่ได้เปิดเผยชื่ออุปกรณ์',
    systemRoute: 'ระบบ Android เป็นผู้จัดการทางออกเสียง', routeNote: 'Android ไม่เปิดเผยปลายทาง Media ที่เลือกจริงผ่าน API สาธารณะในทุกอุปกรณ์',
    refresh: 'รีเฟรชสถานะ', permissions: 'จัดการสิทธิ์', guide: 'วิธีต่ออุปกรณ์', privacy: 'ข้อมูล / Privacy',
    guideTitle: 'วิธีเชื่อมต่ออุปกรณ์', guideText: 'เลือกโหมดรับเสียงภายนอกในแผงต้นทางบนหน้ามิกเซอร์ จากนั้นเลือกอินพุตที่ระบบตรวจพบและอนุญาตไมโครโฟนเมื่อ Android ขอสิทธิ์ สำหรับ USB ให้ใช้สาย OTG/USB ที่รองรับเสียง ส่วน Bluetooth ให้เชื่อมต่อผ่านการตั้งค่า Android ก่อนใช้งานเอาต์พุต',
    guideWarning: 'การแสดงว่าพบอุปกรณ์ไม่ได้รับประกันว่าแอปหรือ Android กำลังส่งเสียงไปยังอุปกรณ์นั้น ระบบนี้ไม่เปลี่ยนเส้นทางเสียงของ Android ให้อัตโนมัติ',
    privacyTitle: 'ข้อมูลและความเป็นส่วนตัว', privacyText: 'หน้านี้อ่านสถานะอุปกรณ์เสียงที่ Android เปิดเผย และสถานะ DSP ภายในแอปเท่านั้น การตั้งค่าแอปเก็บใน localStorage ตามระบบเดิม การรับเสียงจากแอปอื่นต้องยืนยัน MediaProjection ผ่านหน้าต่าง Android ทุกครั้ง เสียง PCM จะส่งเข้า DSP ในหน่วยความจำระหว่างเซสชันและไม่ถูกบันทึกเป็นไฟล์โดยฟีเจอร์นี้ แอปต้นทางยังสามารถปิดกั้นการจับเสียงได้',
    close: 'ปิด', native: 'Android Native', browser: 'Browser', checking: 'กำลังตรวจสอบ…', routeUnknown: 'ไม่สามารถยืนยันอุปกรณ์ปลายทางที่กำลังใช้งานได้',
    graphConnected: 'DSP Graph เชื่อมต่อ', graphWaiting: 'DSP Graph ยังไม่พร้อม', status: 'สถานะ', inputDetected: 'อินพุตที่ตรวจพบ', outputDetected: 'เอาต์พุตที่ตรวจพบ',
    systemAudio: 'เสียงจากแอปอื่น / ระบบ', systemStart: 'ขออนุญาตรับเสียงระบบ', systemStop: 'หยุดรับเสียงระบบ',
    systemIdle: 'ยังไม่ได้เริ่มจับเสียง', systemRequesting: 'กำลังขออนุญาตจาก Android…',
    systemWaiting: 'อนุญาตแล้ว • กำลังรอสัญญาณเสียงที่ระบบอนุญาตให้จับ', systemCapturing: 'รับสัญญาณเสียงจากระบบจริง',
    systemUnsupported: 'ใช้ได้เฉพาะ APK บน Android 10 ขึ้นไป ไม่รองรับ Browser',
    systemBlocked: 'ยังไม่พบสัญญาณเสียงที่จับได้ แอปต้นทางอาจปิดกั้นด้วย DRM/นโยบายแอป หรือยังไม่มีเสียงเล่น',
    systemPermissionDenied: 'ไม่ได้รับอนุญาต MediaProjection จึงยังไม่เริ่มจับเสียง'
  },
  en: {
    title: 'Routing', subtitle: 'Live signal and hardware status reported by the runtime',
    input: 'Audio Input', dsp: 'DSP Processing', output: 'Audio Output',
    internal: 'Internal Player / Audio File', external: 'External Live Line-In / USB Audio',
    microphone: 'Microphone / Live Audio Input', idle: 'No active input source',
    dspOn: 'DSP Active', dspOff: 'DSP Off / Bypass', dspWaiting: 'DSP Enabled • Waiting for audio',
    bluetooth: 'Bluetooth', wired: 'Wired / AUX / USB', activeOutput: 'Active Output',
    connected: 'Device detected', notConnected: 'No connected device detected',
    available: 'Devices reported by system', noDeviceName: 'Device name not exposed by system',
    systemRoute: 'Output managed by Android', routeNote: 'Android does not expose the selected media sink consistently through public APIs on all devices',
    refresh: 'Refresh status', permissions: 'Manage Permissions', guide: 'Connection Guide', privacy: 'Info / Privacy',
    guideTitle: 'Connect an audio device', guideText: 'Select the external input mode in the source panel on the Mixer screen, choose an input reported by the system, and grant microphone permission when Android requests it. Use a compatible OTG/USB audio interface for USB input. Pair Bluetooth from Android Settings before using it as an output.',
    guideWarning: 'Detecting a connected device does not guarantee that the app or Android is currently routing audio to it. This screen does not force Android system audio routing.',
    privacyTitle: 'Info & Privacy', privacyText: 'This screen reads audio-device information exposed by Android and the app DSP runtime state. App preferences remain in localStorage. Capturing other-app audio requires explicit MediaProjection consent in the Android prompt for each session. PCM audio is streamed through memory into the DSP chain and is not saved as a file by this feature. Source apps may still prohibit capture.',
    close: 'Close', native: 'Android Native', browser: 'Browser', checking: 'Checking…', routeUnknown: 'The currently selected output device cannot be confirmed',
    graphConnected: 'DSP graph connected', graphWaiting: 'DSP graph not ready', status: 'Status', inputDetected: 'Detected inputs', outputDetected: 'Detected outputs',
    systemAudio: 'System / Other App Audio', systemStart: 'Request system audio access', systemStop: 'Stop system capture',
    systemIdle: 'Capture not started', systemRequesting: 'Requesting Android consent…',
    systemWaiting: 'Permission granted • waiting for audio the source app allows Android to capture', systemCapturing: 'Receiving live system audio',
    systemUnsupported: 'Available only in the Android 10+ APK; not supported in a browser',
    systemBlocked: 'No capturable signal detected. The source app may block capture due to DRM/app policy, or no media may be playing.',
    systemPermissionDenied: 'MediaProjection permission was not granted; capture did not start.'
  },
  lo: {
    title: 'ເສັ້ນທາງສຽງ', subtitle: 'ສະຖານະສັນຍານ ແລະ ອຸປະກອນຈາກລະບົບຈິງ',
    input: 'ແຫຼ່ງສຽງ', dsp: 'ປະມວນຜົນ DSP', output: 'ສຽງອອກ',
    internal: 'Internal Player / Audio File', external: 'External Live Line-In / USB Audio',
    microphone: 'ໄມໂຄຣໂຟນ / ສຽງສົດ', idle: 'ບໍ່ມີແຫຼ່ງສຽງທີ່ກຳລັງໃຊ້',
    dspOn: 'DSP ເຮັດວຽກ', dspOff: 'DSP ປິດ / BYPASS', dspWaiting: 'DSP ເປີດ • ລໍຖ້າສັນຍານ',
    bluetooth: 'Bluetooth', wired: 'ສາຍ / AUX / USB', activeOutput: 'ສຽງອອກປັດຈຸບັນ',
    connected: 'ກວດພົບອຸປະກອນ', notConnected: 'ບໍ່ພົບອຸປະກອນ',
    available: 'ອຸປະກອນທີ່ລະບົບກວດພົບ', noDeviceName: 'ລະບົບບໍ່ໄດ້ສະແດງຊື່ອຸປະກອນ',
    systemRoute: 'Android ຈັດການເສັ້ນທາງສຽງ', routeNote: 'Android ບໍ່ໄດ້ເປີດເຜີຍປາຍທາງ Media ທີ່ເລືອກຜ່ານ API ສາທາລະນະໃນທຸກອຸປະກອນ',
    refresh: 'ອັບເດດສະຖານະ', permissions: 'ຈັດການສິດ', guide: 'ວິທີເຊື່ອມຕໍ່', privacy: 'ຂໍ້ມູນ / Privacy',
    guideTitle: 'ວິທີເຊື່ອມຕໍ່', guideText: 'ເລືອກໂໝດຮັບສຽງພາຍນອກໃນໜ້າ Mixer ເລືອກອິນພຸດທີ່ລະບົບກວດພົບ ແລະ ອະນຸຍາດໄມໂຄຣໂຟນເມື່ອ Android ຮ້ອງຂໍ. ສຳລັບ USB ໃຫ້ໃຊ້ OTG ທີ່ຮອງຮັບສຽງ; Bluetooth ໃຫ້ເຊື່ອມຕໍ່ຜ່ານ Android Settings ກ່ອນ',
    guideWarning: 'ການກວດພົບອຸປະກອນບໍ່ໄດ້ຢືນຢັນວ່າສຽງກຳລັງອອກຜ່ານອຸປະກອນນັ້ນ. ໜ້ານີ້ບໍ່ປ່ຽນເສັ້ນທາງສຽງ Android ອັດຕະໂນມັດ',
    privacyTitle: 'ຂໍ້ມູນ ແລະ ຄວາມເປັນສ່ວນຕົວ', privacyText: 'ໜ້ານີ້ອ່ານຂໍ້ມູນອຸປະກອນສຽງທີ່ Android ເປີດເຜີຍ ແລະ ສະຖານະ DSP. ຄ່າຕັ້ງຄ່າເກັບໃນ localStorage. ການຈັບສຽງຈາກແອັບອື່ນຕ້ອງຢືນຢັນ MediaProjection ຜ່ານໜ້າຕ່າງ Android ທຸກຄັ້ງ. ສຽງ PCM ສົ່ງຜ່ານໜ່ວຍຄວາມຈຳເຂົ້າ DSP ແລະບໍ່ບັນທຶກເປັນໄຟລ໌ໂດຍຟີເຈີນີ້. ແອັບຕົ້ນທາງອາດຈຳກັດການຈັບສຽງ',
    close: 'ປິດ', native: 'Android Native', browser: 'Browser', checking: 'ກຳລັງກວດສອບ…', graphConnected: 'DSP Graph ເຊື່ອມຕໍ່', graphWaiting: 'DSP Graph ຍັງບໍ່ພ້ອມ', status: 'ສະຖານະ', inputDetected: 'ອິນພຸດທີ່ກວດພົບ', outputDetected: 'ເອົາຕ໌ພຸດທີ່ກວດພົບ', routeUnknown: 'ບໍ່ສາມາດຢືນຢັນອຸປະກອນສຽງອອກທີ່ເລືອກໄດ້',
    systemAudio: 'ສຽງຈາກແອັບອື່ນ / ລະບົບ', systemStart: 'ຂໍອະນຸຍາດຮັບສຽງລະບົບ', systemStop: 'ຢຸດຮັບສຽງລະບົບ',
    systemIdle: 'ຍັງບໍ່ໄດ້ເລີ່ມຈັບສຽງ', systemRequesting: 'ກຳລັງຂໍອະນຸຍາດຈາກ Android…',
    systemWaiting: 'ອະນຸຍາດແລ້ວ • ລໍຖ້າສັນຍານທີ່ລະບົບອະນຸຍາດ', systemCapturing: 'ກຳລັງຮັບສັນຍານສຽງລະບົບຈິງ',
    systemUnsupported: 'ໃຊ້ໄດ້ສະເພາະ APK Android 10 ຂຶ້ນໄປ; Browser ບໍ່ຮອງຮັບ',
    systemBlocked: 'ບໍ່ພົບສັນຍານທີ່ຈັບໄດ້. ແອັບຕົ້ນທາງອາດຈຳກັດ DRM/ນະໂຍບາຍ ຫຼື ຍັງບໍ່ມີສຽງຫຼິ້ນ',
    systemPermissionDenied: 'ບໍ່ໄດ້ອະນຸຍາດ MediaProjection; ບໍ່ໄດ້ເລີ່ມຈັບສຽງ'
  }
};

const emptyStatus: AudioRoutingStatus = {
  bluetoothConnected: false, wiredUsbConnected: false,
  inputDevices: [], outputDevices: [],
  outputRoute: 'Browser-managed audio output (exact route unavailable)', native: false
};

export const RoutingView: React.FC<RoutingViewProps> = ({ language, diagnostics, masterDspOn, abCompareMode, isLineInActive, engine, isAudioPlaying, onTogglePlayDemo, onUploadAudioFile, onShowToast }) => {
  const c = copy[language] || copy.th;
  const t = getTranslation(language);
  const [deviceStatus, setDeviceStatus] = useState<AudioRoutingStatus>(emptyStatus);
  const [checking, setChecking] = useState(true);
  const [panel, setPanel] = useState<Panel>(null);
  const [systemCaptureStatus, setSystemCaptureStatus] = useState<SystemCaptureStatus>('idle');
  const [systemCaptureMessage, setSystemCaptureMessage] = useState<string>('');

  const stopSystemCapture = useCallback(async () => {
    try { await SystemAudioCapture.stopSystemAudioCapture(); } catch { /* capture may already be stopped */ }
    engine.stopSystemAudio();
    setSystemCaptureStatus('idle');
    setSystemCaptureMessage('');
  }, [engine]);

  const startSystemCapture = useCallback(async () => {
    if (systemCaptureStatus === 'waiting' || systemCaptureStatus === 'capturing') {
      await stopSystemCapture();
      return;
    }
    setSystemCaptureStatus('requesting');
    setSystemCaptureMessage(c.systemRequesting);
    try {
      engine.stopLineIn();
      engine.stopAudio();
      await engine.initContext();
      const result = await SystemAudioCapture.startSystemAudioCapture();
      setSystemCaptureMessage(result.message);
      if (!result.supported) setSystemCaptureStatus('unsupported');
      else if (result.started) setSystemCaptureStatus('waiting');
      else setSystemCaptureStatus('error');
    } catch (error) {
      setSystemCaptureStatus('error');
      setSystemCaptureMessage(error instanceof Error ? error.message : 'System audio capture could not start.');
    }
  }, [c.systemRequesting, engine, stopSystemCapture, systemCaptureStatus]);

  useEffect(() => {
    let disposed = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];
    void SystemAudioCapture.addCaptureListener('systemAudioPcm', (event) => {
      if (disposed || !event.pcm16) return;
      const queued = engine.enqueueSystemAudioPcm(event.pcm16, event.sampleRate || 48000, event.channels || 2);
      if (queued && (event.rms || 0) > 0.0008) {
        setSystemCaptureStatus((previous) => previous === 'capturing' ? previous : 'capturing');
      }
    }).then((handle) => { if (disposed) void handle.remove(); else handles.push(handle); }).catch(() => {});
    void SystemAudioCapture.addCaptureListener('systemAudioState', (event) => {
      if (disposed) return;
      if (event.state === 'stopped_by_user' || event.state === 'projection_stopped' || event.state === 'plugin_destroyed') {
        engine.stopSystemAudio();
        setSystemCaptureStatus('idle');
      } else if (event.state === 'read_error' || event.state === 'start_failed') {
        engine.stopSystemAudio();
        setSystemCaptureStatus('error');
      }
    }).then((handle) => { if (disposed) void handle.remove(); else handles.push(handle); }).catch(() => {});
    return () => {
      disposed = true;
      handles.forEach((handle) => { void handle.remove(); });
      void SystemAudioCapture.stopSystemAudioCapture().catch(() => {});
      engine.stopSystemAudio();
    };
  }, [engine]);

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      setDeviceStatus(await AudioDspPlugin.getAudioRoutingStatus());
    } catch {
      setDeviceStatus(emptyStatus);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 2500);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const sourceLabel = useMemo(() => {
    if (systemCaptureStatus === 'capturing' || systemCaptureStatus === 'waiting') return c.systemAudio;
    if (isLineInActive) return c.external;
    const source: AudioSourceKind = diagnostics.activeSource;
    if (source === 'file' || source === 'test_beat') return c.internal;
    if (source === 'microphone') return c.microphone;
    return c.idle;
  }, [c, diagnostics.activeSource, isLineInActive, systemCaptureStatus]);

  const dspEnabled = masterDspOn && abCompareMode === 'A';
  const dspLabel = !dspEnabled ? c.dspOff : diagnostics.dspGraphConnected ? c.dspOn : c.dspWaiting;
  const outputNames = deviceStatus.outputDevices.map((d) => d.name || d.kind);
  const inputNames = deviceStatus.inputDevices.map((d) => d.name || d.kind);
  const bluetoothNames = [...deviceStatus.outputDevices, ...deviceStatus.inputDevices]
    .filter((d) => /bluetooth|ble/i.test(d.kind))
    .map((d) => d.name || d.kind);
  const wiredUsbNames = [...deviceStatus.outputDevices, ...deviceStatus.inputDevices]
    .filter((d) => /usb|wired|headset|headphone|aux|line/i.test(d.kind))
    .map((d) => d.name || d.kind);

  const openPermissions = async () => {
    try { await AudioDspPlugin.openPermissionSettings(); } catch { /* host settings may be unavailable on web */ }
  };

  const DeviceCard: React.FC<{ icon: React.ReactNode; title: string; connected: boolean; devices: string[] }> = ({ icon, title, connected, devices }) => (
    <section className="rounded-lg border border-[#293243] bg-[#121722] p-3 min-w-0">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-slate-200 text-xs font-bold">{icon}{title}</div>
        <span className={`text-[9px] px-2 py-1 rounded-full border ${connected ? 'text-emerald-300 border-emerald-700 bg-emerald-950/40' : 'text-slate-400 border-slate-700 bg-slate-900'}`}>
          {connected ? c.connected : c.notConnected}
        </span>
      </div>
      {devices.length > 0 ? <ul className="space-y-1">{devices.map((name, i) => <li key={i} className="text-[10px] text-slate-400 truncate">• {name}</li>)}</ul> : <p className="text-[10px] text-slate-500">{c.noDeviceName}</p>}
    </section>
  );

  return (
    <div className="w-full h-full min-h-0 flex flex-col gap-3 p-3 sm:p-4 bg-[#0D1016] text-slate-100 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold tracking-wide">{c.title}</h2>
          <p className="text-[10px] text-slate-500 mt-0.5">{c.subtitle}</p>
        </div>
        <button type="button" onClick={() => void refresh()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#30394A] bg-[#171D28] text-[10px] text-slate-300 hover:text-white">
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />{c.refresh}
        </button>
      </div>

      <section className="rounded-xl border border-violet-900/60 bg-violet-950/10 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-violet-200">{c.systemAudio}</div>
          <p className="text-[10px] text-slate-400 mt-1">{systemCaptureStatus === 'idle' ? c.systemIdle : systemCaptureStatus === 'requesting' ? c.systemRequesting : systemCaptureStatus === 'unsupported' ? c.systemUnsupported : systemCaptureStatus === 'capturing' ? c.systemCapturing : systemCaptureStatus === 'waiting' ? c.systemWaiting : systemCaptureMessage || c.systemPermissionDenied}</p>
          {(systemCaptureStatus === 'waiting' || systemCaptureStatus === 'idle') && <p className="text-[9px] text-amber-300 mt-1">{c.systemBlocked}</p>}
          {systemCaptureMessage && systemCaptureStatus !== 'capturing' && <p className="text-[9px] text-slate-500 mt-1">{systemCaptureMessage}</p>}
        </div>
        <button type="button" onClick={() => void startSystemCapture()} disabled={systemCaptureStatus === 'requesting'} className={`shrink-0 rounded-lg px-3 py-2 text-[10px] font-bold border ${systemCaptureStatus === 'waiting' || systemCaptureStatus === 'capturing' ? 'bg-red-950/40 border-red-800 text-red-200' : 'bg-violet-900/40 border-violet-700 text-violet-100'}`}>
          {systemCaptureStatus === 'waiting' || systemCaptureStatus === 'capturing' ? c.systemStop : c.systemStart}
        </button>
      </section>

      <section className="rounded-xl border border-[#2B3547] bg-[#111722] p-3 sm:p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-stretch">
          <div className="rounded-lg border border-cyan-900/70 bg-cyan-950/20 p-3 min-w-0">
            <div className="text-[9px] uppercase tracking-widest text-cyan-400 mb-1">{c.input}</div>
            <div className="text-xs font-semibold break-words">{sourceLabel}</div>
            <div className="text-[9px] text-slate-500 mt-2">{systemCaptureStatus === 'capturing' ? c.systemCapturing : systemCaptureStatus === 'waiting' ? c.systemWaiting : isLineInActive ? c.inputDetected : diagnostics.activeSource.toUpperCase()}</div>
          </div>
          <div className="rounded-lg border border-amber-900/70 bg-amber-950/20 p-3 min-w-0">
            <div className="text-[9px] uppercase tracking-widest text-amber-400 mb-1">{c.dsp}</div>
            <div className="text-xs font-semibold break-words">{dspLabel}</div>
            <div className="text-[9px] text-slate-500 mt-2">{diagnostics.dspGraphConnected ? c.graphConnected : c.graphWaiting} • {diagnostics.dspNodeCount} nodes</div>
          </div>
          <div className="rounded-lg border border-emerald-900/70 bg-emerald-950/20 p-3 min-w-0">
            <div className="text-[9px] uppercase tracking-widest text-emerald-400 mb-1">{c.output}</div>
            <div className="text-xs font-semibold break-words">{c.systemRoute}</div>
            <div className="text-[9px] text-slate-500 mt-2">{deviceStatus.outputRoute || c.routeUnknown}</div>
          </div>
        </div>
      </section>

      <LineInPanel
        t={t}
        engine={engine}
        isLineInActive={isLineInActive}
        isAudioPlaying={isAudioPlaying}
        onTogglePlayDemo={onTogglePlayDemo}
        onUploadAudioFile={onUploadAudioFile}
        onShowToast={onShowToast}
        onStopSystemAudio={stopSystemCapture}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <DeviceCard icon={<Bluetooth className="w-4 h-4 text-sky-400" />} title={c.bluetooth} connected={deviceStatus.bluetoothConnected} devices={bluetoothNames} />
        <DeviceCard icon={<Usb className="w-4 h-4 text-amber-400" />} title={c.wired} connected={deviceStatus.wiredUsbConnected} devices={wiredUsbNames} />
        <section className="rounded-lg border border-[#293243] bg-[#121722] p-3 min-w-0">
          <div className="flex items-center gap-2 text-slate-200 text-xs font-bold mb-2"><Router className="w-4 h-4 text-emerald-400" />{c.activeOutput}</div>
          <p className="text-[10px] text-slate-300">{deviceStatus.outputRoute || c.routeUnknown}</p>
          <p className="text-[9px] text-slate-500 mt-2">{c.routeNote}</p>
        </section>
      </div>

      <section className="rounded-lg border border-[#293243] bg-[#111722] p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{c.available}</span>
          <span className="text-[9px] text-slate-500">{deviceStatus.native ? c.native : c.browser}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div><div className="text-[9px] text-cyan-400 mb-1">{c.inputDetected}</div>{inputNames.length ? inputNames.map((n,i)=><div key={i} className="text-[10px] text-slate-300 truncate">{n}</div>) : <div className="text-[10px] text-slate-600">—</div>}</div>
          <div><div className="text-[9px] text-emerald-400 mb-1">{c.outputDetected}</div>{outputNames.length ? outputNames.map((n,i)=><div key={i} className="text-[10px] text-slate-300 truncate">{n}</div>) : <div className="text-[10px] text-slate-600">—</div>}</div>
        </div>
      </section>

      <div className="mt-auto grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
        <button type="button" onClick={() => void openPermissions()} className="flex items-center justify-center gap-2 rounded-lg border border-[#354158] bg-[#182131] hover:bg-[#202C40] py-2.5 text-[10px] font-semibold"><LockKeyhole className="w-4 h-4 text-amber-300" />{c.permissions}</button>
        <button type="button" onClick={() => setPanel('guide')} className="flex items-center justify-center gap-2 rounded-lg border border-[#354158] bg-[#182131] hover:bg-[#202C40] py-2.5 text-[10px] font-semibold"><CircleHelp className="w-4 h-4 text-cyan-300" />{c.guide}</button>
        <button type="button" onClick={() => setPanel('privacy')} className="flex items-center justify-center gap-2 rounded-lg border border-[#354158] bg-[#182131] hover:bg-[#202C40] py-2.5 text-[10px] font-semibold"><ShieldCheck className="w-4 h-4 text-emerald-300" />{c.privacy}</button>
      </div>

      {panel && (
        <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl border border-[#39465B] bg-[#141B27] shadow-2xl p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-sm font-bold">{panel === 'guide' ? c.guideTitle : c.privacyTitle}</h3>
              <button type="button" onClick={() => setPanel(null)} aria-label={c.close} className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">{panel === 'guide' ? c.guideText : c.privacyText}</p>
            {panel === 'guide' && <p className="mt-3 text-[10px] leading-relaxed text-amber-300 border-l-2 border-amber-500 pl-2">{c.guideWarning}</p>}
            <button type="button" onClick={() => setPanel(null)} className="mt-4 px-4 py-2 rounded bg-[#26344A] text-xs font-semibold">{c.close}</button>
          </div>
        </div>
      )}
    </div>
  );
};
