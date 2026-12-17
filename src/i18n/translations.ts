import { ConsoleTab } from '../types/dsp';

export type LanguageCode = 'th' | 'en' | 'lo';

export interface LanguageOption {
  code: LanguageCode;
  flag: string;
  label: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'th', flag: '🇹🇭', label: 'ภาษาไทย' },
  { code: 'en', flag: '🇬🇧', label: 'English' },
  { code: 'lo', flag: '🇱🇦', label: 'ພາສາລາວ' }
];

export interface PresetTranslation {
  name: string;
  description: string;
}

export interface TranslationDictionary {
  appSubtitle: string;
  studioBadge: string;
  rotateHint: string;
  dismiss: string;
  headerStatus: {
    dspPrePost: string;
    mbcLabel: string;
    on: string;
    off: string;
    bypassActive: string;
    dspOffBypass: string;
    tunedA: string;
    bypassB: string;
    lock: string;
    locked: string;
    offBtn: string;
    languageLabel: string;
    qrShareShort: string;
    superDsp: string;
  };
  tabs: Record<ConsoleTab, string>;
  audioQuick: {
    playDemo: string;
    pauseAudio: string;
    loadMp3: string;
    playing: string;
    micLive: string;
    mic: string;
  };
  mixer: {
    subtitle: string;
    consoleVuMode: string;
    standardMode: string;
    head: string;
    chCurveTitle: string;
    masterEncoder: string;
    subVuTitle: string;
  };
  consoleView: {
    subtitle: string;
    monitorDeck: string;
    selectedControl: string;
    chCurveTitle: string;
    selHint: string;
    faderBank: string;
  };
  eq30: {
    fineTune: string;
    ledBar: string;
    resetFlat: string;
    leftLabel: string;
    rightLabel: string;
    leftBandTitle: string;
    rightBandTitle: string;
  };
  param: {
    sendLabel: string;
    pointLabel: string;
    applyValues: string;
    applied: string;
    addPoint: string;
    removePoint: string;
    reset: string;
    graphTitle: string;
    frequency: string;
    gain: string;
  };
  presets: {
    loadBankHeader: string;
    saveTransferHeader: string;
    presetsCountSuffix: string;
    factoryTag: string;
    userTag: string;
    factoryBadge: string;
    userBadge: string;
    categoryAll: string;
    categoryGeneral: string;
    categoryBluetooth: string;
    categoryOutdoor: string;
    categoryLive: string;
    categoryCarAudio: string;
    chooseProfile: string;
    curvePreviewTitle: string;
    applyPreset: string;
    resetEq30: string;
    deleteSelected: string;
    saveCurrentTuning: string;
    namePlaceholder: string;
    descriptionLabel: string;
    descPlaceholder: string;
    categoryLabel: string;
    savePreset: string;
    shareFormula: string;
    importFormula: string;
    importTitle: string;
    importSubtitle: string;
    cancel: string;
    importBtn: string;
    toastApplied: (name: string) => string;
    toastMissingName: string;
    toastSaved: (name: string) => string;
    toastFactoryProtected: string;
    toastDeleted: (name: string) => string;
    toastCopied: string;
    toastImported: (name: string) => string;
    toastInvalidSchema: string;
    toastInvalidJson: string;
    defaultCustomDesc: string;
    defaultImportedDesc: string;
    auditionPreset: string;
    auditionPlaying: string;
    auditionStop: string;
    toastAuditionStarted: (name: string) => string;
    qrShareBtn: string;
    qrModalTitle: string;
    qrModalSubtitle: string;
    qrPresetNameLabel: string;
    qrDefaultName: string;
    qrModeUrl: string;
    qrModeJson: string;
    qrDownloadPng: string;
    qrCopyLink: string;
    qrCopyJson: string;
    qrEncodedSummary: string;
    qrScanTip: string;
    qrToastLinkCopied: string;
    qrToastDownloaded: string;
    qrToastAutoLoaded: (name: string) => string;
  };
  lockOverlay: {
    banner: string;
    unlocking: (pct: number) => string;
    pressAndHold: string;
    holdToUnlock: string;
  };
  diagnostics: {
    panelTitle: string;
    runCheck: string;
    checking: string;
    resumeAudio: string;
    statusOptimal: string;
    statusStandby: string;
    statusAttention: string;
    audioContext: string;
    sampleRate: string;
    latency: string;
    channels: string;
    activeSource: string;
    dspChain: string;
    limiterActivity: string;
    headroom: string;
    stateRunning: string;
    stateSuspended: string;
    stateUninitialized: string;
    stateClosed: string;
    stateInterrupted: string;
    sourceNone: string;
    sourceFile: string;
    sourceTestBeat: string;
    sourceMic: string;
    sourceLineIn: string;
    sourceSystemCapture: string;
    chainConnected: (nodes: number) => string;
    chainBypassed: string;
    chainNotReady: string;
    limiterClean: string;
    limiterReducing: (db: string) => string;
    limiterClip: string;
    limiterOff: string;
    lastChecked: string;
    issues: Record<
      | 'context_uninitialized'
      | 'context_suspended'
      | 'context_interrupted'
      | 'context_closed'
      | 'mic_permission_denied'
      | 'playback_error'
      | 'limiter_active'
      | 'clipping_detected'
      | 'dsp_bypassed',
      string
    >;
  };
  bassBoost: {
    title: string;
    subtitle: string;
    on: string;
    off: string;
    level: string;
    centerFreq: string;
    subsonicFilter: string;
    subsonicOff: string;
    peakProtected: string;
  };
  outdoorPro: {
    panelTitle: string;
    subtitle: string;
    longThrow: string;
    off: string;
    near: string;
    mid: string;
    far: string;
    subsonicHpf: string;
    limiter: string;
    gainReduction: string;
    envSwitcher: string;
  };
  lineIn: {
    title: string;
    internalMode: string;
    lineInMode: string;
    systemCaptureMode: string;
    deviceSelect: string;
    outputDeviceSelect: string;
    warningBanner: string;
    muteInput: string;
    unmuteInput: string;
    trimGain: string;
    monoStereo: string;
    liveBadge: string;
    systemBadge: string;
    defaultDevice: string;
    outputDefault: string;
    outputUnsupported: string;
    inputMeter: string;
    clipLed: string;
    deviceHint: string;
    statusIdle: string;
    statusStarting: string;
    statusCaptureActive: string;
    statusBrowserRestricted: string;
    statusBlockedByApp: string;
    statusPermissionDenied: string;
    statusError: string;
    fallbackActionLabel: string;
    stopCapture: string;
    retryCapture: string;
  };
  routing: {
    title: string;
    dspStatusLabel: string;
    dspActive: string;
    dspBypass: string;
    dspOff: string;
    stageSource: string;
    stageDsp: string;
    stageOutput: string;
    sourceInternalReady: string;
    sourceInternalPlaying: string;
    sourceLineInActive: string;
    sourceSystemActive: string;
    sourceSystemBlocked: string;
    sourceMicActive: string;
    dspChainSummary: string;
    subVuTitle: string;
    statusCaptureOn: string;
    statusBlocked: string;
    statusReady: string;
  };
  navigation: {
    exitPrompt: string;
    exitPromptAudioActive: string;
  };
  rtaStyle: {
    button: string;
    modalTitle: string;
    palettesTitle: string;
    stylesTitle: string;
    confirm: string;
  };
  presetCatalog: Record<string, PresetTranslation>;
}

const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  th: {
    appSubtitle: 'คอนโซลประมวลผลเสียงดิจิทัล • DSP 30 แบนด์',
    studioBadge: 'คอนโซลสตูดิโอ',
    rotateHint: 'หมุนหน้าจอเป็นแนวนอนเพื่อใช้งานคอนโซลเสียงระดับสตูดิโอแบบเต็มรูปแบบ',
    dismiss: 'ปิด',
    headerStatus: {
      dspPrePost: 'DSP Pre 128 / Post 128 แบนด์',
      mbcLabel: 'MBC',
      on: 'เปิด',
      off: 'ปิด',
      bypassActive: 'BYPASS [B] • เสียงตรงไม่ผ่านการปรุงแต่ง',
      dspOffBypass: 'DSP OFF • ปิดการประมวลผลหลัก • 48kHz',
      tunedA: 'A (TUNED)',
      bypassB: 'B (BYPASS)',
      lock: 'ล็อก',
      locked: 'ล็อกอยู่',
      offBtn: 'ปิด',
      languageLabel: 'ภาษา',
      qrShareShort: 'แชร์ QR',
      superDsp: 'SUPER DSP'
    },
    tabs: {
      MIXER: 'มิกเซอร์',
      'EQ 30': 'EQ 30',
      PARAM: 'PARAM',
      CONSOLE: 'คอนโซล',
      PRESETS: 'พรีเซ็ต',
      'FX / DSP': 'FX / DSP',
      DYNAMICS: 'ไดนามิกส์',
      SPATIAL: 'มิติเสียง',
      'VU / SIGNAL': 'VU / สัญญาณ',
      XOVER: 'XOVER',
      'SUB LAB': 'ทดสอบซับ',
      ROUTING: 'เส้นทางเสียง'
    },
    audioQuick: {
      playDemo: 'เล่นบีททดสอบ',
      pauseAudio: 'หยุดชั่วคราว',
      loadMp3: 'เปิดไฟล์ MP3/WAV',
      playing: 'กำลังเล่นเสียง',
      micLive: 'ไมค์สด',
      mic: 'ไมค์'
    },
    mixer: {
      subtitle: 'MIX BUS • มิเตอร์ VU ตามเสียงจริง • WAVE',
      consoleVuMode: 'มุมมองคอนโซล VU',
      standardMode: 'มุมมองมาตรฐาน',
      head: 'HEAD',
      chCurveTitle: 'CH 1 • กราฟ EQ 30 แบนด์',
      masterEncoder: 'ปุ่มหมุนหลัก',
      subVuTitle: 'SUB VU 25–80 Hz'
    },
    consoleView: {
      subtitle: 'ชุดมอนิเตอร์คอนโซล • เชื่อมปุ่ม SEL กับปุ่มหมุนหลัก',
      monitorDeck: 'แผงมอนิเตอร์เอาต์พุตหลัก',
      selectedControl: 'SELECTED CONTROL',
      chCurveTitle: 'CH 1 • เส้นกราฟ EQ',
      selHint: 'กดปุ่ม SEL บนแชนเนลเพื่อควบคุมด้วยปุ่มหมุนด้านบน',
      faderBank: 'แผงสไลด์ควบคุมแชนเนล'
    },
    eq30: {
      fineTune: 'ปรับละเอียด',
      ledBar: 'แถบไฟ LED',
      resetFlat: 'รีเซ็ต 0 dB',
      leftLabel: 'ซ้าย',
      rightLabel: 'ขวา',
      leftBandTitle: 'L • อีควอไลเซอร์ 30 แบนด์',
      rightBandTitle: 'R • อีควอไลเซอร์ 30 แบนด์'
    },
    param: {
      sendLabel: 'PARAM 1 • ส่งสัญญาณ',
      pointLabel: 'จุดที่',
      applyValues: 'ยืนยันค่า',
      applied: 'ใช้งานแล้ว',
      addPoint: 'จุด',
      removePoint: 'จุด',
      reset: 'รีเซ็ต',
      graphTitle: 'PARAMETRIC • กราฟตอบสนองความถี่ • L/R รวม',
      frequency: 'ความถี่ (Hz)',
      gain: 'เกน (dB)'
    },
    presets: {
      loadBankHeader: '01 / คลังพรีเซ็ตเสียง',
      saveTransferHeader: '02 / บันทึก & แชร์สูตรเสียง',
      presetsCountSuffix: 'รายการ · 13 พรีเซ็ตมาตรฐาน',
      factoryTag: 'มาตรฐาน',
      userTag: 'ผู้ใช้',
      factoryBadge: 'มาตรฐานระบบ',
      userBadge: 'ปรับแต่งเอง',
      categoryAll: 'ทั้งหมด',
      categoryGeneral: 'ทั่วไป',
      categoryBluetooth: 'บลูทูธ',
      categoryOutdoor: 'กลางแจ้ง',
      categoryLive: 'แสดงสด',
      categoryCarAudio: 'รถยนต์',
      chooseProfile: 'เลือกโปรไฟล์เสียง (Choose a profile)',
      curvePreviewTitle: 'พรีวิวกราฟเสียง • 30-BAND ISO (25Hz–20kHz)',
      applyPreset: 'ใช้งานพรีเซ็ต (Apply preset)',
      resetEq30: 'รีเซ็ต EQ 30 แบนด์',
      deleteSelected: 'ลบพรีเซ็ตที่เลือก',
      saveCurrentTuning: 'บันทึกค่าที่ปรับแต่งไว้ปัจจุบัน',
      namePlaceholder: 'ตั้งชื่อพรีเซ็ตของคุณ (เช่น สูตรเบสกลางแจ้ง)',
      descriptionLabel: 'คำอธิบายแนวเสียงเพิ่มเติม',
      descPlaceholder: 'อธิบายแนวเสียงของพรีเซ็ตนี้ (ไม่บังคับ)',
      categoryLabel: 'หมวดหมู่',
      savePreset: 'บันทึกพรีเซ็ต (Save preset)',
      shareFormula: 'แชร์สูตรเสียง (Share formula)',
      importFormula: 'นำเข้าสูตรเสียง (Import formula)',
      importTitle: 'นำเข้าสูตรพรีเซ็ต (IMPORT PRESET FORMULA)',
      importSubtitle: 'วางโค้ดสูตรเสียง JSON ที่แชร์มาเพื่อโหลดการจูนเข้าสู่เครื่อง:',
      cancel: 'ยกเลิก',
      importBtn: 'นำเข้าสูตร',
      toastApplied: (name) => `ใช้งานพรีเซ็ต "${name}" เรียบร้อยแล้ว`,
      toastMissingName: 'กรุณาระบุชื่อพรีเซ็ตก่อนบันทึก',
      toastSaved: (name) => `บันทึกพรีเซ็ต "${name}" เรียบร้อยแล้ว`,
      toastFactoryProtected: 'ไม่สามารถลบพรีเซ็ตมาตรฐานของระบบได้',
      toastDeleted: (name) => `ลบพรีเซ็ต "${name}" แล้ว`,
      toastCopied: 'คัดลอกสูตรพรีเซ็ต JSON ไปยังคลิปบอร์ดแล้ว',
      toastImported: (name) => `นำเข้าและใช้งาน "${name}" เรียบร้อยแล้ว`,
      toastInvalidSchema: 'รูปแบบไม่ถูกต้อง: ไม่พบข้อมูล eq30Bands',
      toastInvalidJson: 'ไม่สามารถอ่านโค้ด JSON ได้ กรุณาตรวจสอบข้อมูลอีกครั้ง',
      defaultCustomDesc: 'พรีเซ็ตที่ผู้ใช้ปรับแต่งเอง',
      defaultImportedDesc: 'นำเข้าจากโค้ดสูตรเสียง',
      auditionPreset: 'ฟังเสียงตัวอย่าง',
      auditionPlaying: 'กำลังฟังตัวอย่าง...',
      auditionStop: 'หยุดเสียงตัวอย่าง',
      toastAuditionStarted: (name) => `กำลังเล่นเสียงทดสอบพร้อมพรีเซ็ต "${name}"`,
      qrShareBtn: 'แชร์ QR โค้ด',
      qrModalTitle: 'QR โค้ดสำหรับแชร์ EQ 30 แบนด์ & DSP ปัจจุบัน',
      qrModalSubtitle: 'สแกนด้วยกล้องมือถือหรือแอปสแกน QR เพื่อโหลดค่า EQ 30 แบนด์, Parametric, Mixer, Dynamics และ Spatial ปัจจุบัน',
      qrPresetNameLabel: 'ชื่อโปรไฟล์ที่แนบใน QR',
      qrDefaultName: 'ค่าจูน EQ & DSP ปัจจุบัน',
      qrModeUrl: 'ลิงก์สแกนเปิดอัตโนมัติ',
      qrModeJson: 'ข้อมูลสูตร JSON',
      qrDownloadPng: 'ดาวน์โหลด PNG',
      qrCopyLink: 'คัดลอกลิงก์',
      qrCopyJson: 'คัดลอก JSON',
      qrEncodedSummary: 'ค่าที่เข้ารหัสใน QR',
      qrScanTip: 'เข้ารหัสค่า EQ 30 แบนด์และ DSP ทั้งหมดไว้ในภาพ QR โดยตรง ใช้งานได้ทันทีโดยไม่ต้องพึ่งเซิร์ฟเวอร์',
      qrToastLinkCopied: 'คัดลอกลิงก์แชร์ QR ไปยังคลิปบอร์ดแล้ว',
      qrToastDownloaded: 'ดาวน์โหลดภาพ QR โค้ด PNG แล้ว',
      qrToastAutoLoaded: (name) => `โหลดการตั้งค่าจาก QR "${name}" สำเร็จแล้ว`
    },
    lockOverlay: {
      banner: 'ล็อกหน้าจอสัมผัสอยู่ • ป้องกันการแตะโดนโดยไม่ตั้งใจ',
      unlocking: (pct) => `กำลังปลดล็อก... ${pct}%`,
      pressAndHold: 'กดปุ่มค้างไว้เพื่อปลดล็อก',
      holdToUnlock: 'กดค้างเพื่อปลดล็อก'
    },
    diagnostics: {
      panelTitle: 'ตรวจสุขภาพระบบเสียง & DSP แบบเรียลไทม์',
      runCheck: 'ตรวจเช็ก & ปลุกระบบเสียง',
      checking: 'กำลังตรวจสอบ...',
      resumeAudio: 'ปลุกระบบเสียง',
      statusOptimal: 'ระบบเสียงพร้อมใช้งานสูงสุด',
      statusStandby: 'สแตนด์บาย • รอเริ่มเล่นเสียง',
      statusAttention: 'ต้องตรวจสอบ / กดปลุกระบบเสียง',
      audioContext: 'สถานะ AudioContext',
      sampleRate: 'ความถี่สุ่มตัวอย่าง',
      latency: 'ความหน่วงระบบเสียง',
      channels: 'ช่องสัญญาณออก',
      activeSource: 'แหล่งสัญญาณปัจจุบัน',
      dspChain: 'เส้นทางโหนด DSP',
      limiterActivity: 'ลิมิตเตอร์ / พีค',
      headroom: 'เฮดรูมคงเหลือ',
      stateRunning: 'ทำงานอยู่ (RUNNING)',
      stateSuspended: 'พักชั่วคราว (SUSPENDED)',
      stateUninitialized: 'ยังไม่เริ่ม (STANDBY)',
      stateClosed: 'ถูกปิด (CLOSED)',
      stateInterrupted: 'ถูกขัดจังหวะ (INTERRUPTED)',
      sourceNone: 'ไม่ได้เล่น (Idle)',
      sourceFile: 'ไฟล์เพลง MP3/WAV',
      sourceTestBeat: 'บีททดสอบ DSP',
      sourceMic: 'ไมโครโฟนสด',
      sourceLineIn: 'สัญญาณเข้าภายนอก (Line-In / USB)',
      sourceSystemCapture: 'เสียงจากแอปอื่น / ระบบ',
      chainConnected: (nodes) => `เชื่อมต่อครบ (${nodes} โหนด)`,
      chainBypassed: 'บายพาสเสียงตรง (Bypass)',
      chainNotReady: 'รอการเริ่มต้นระบบเสียง',
      limiterClean: 'ปกติ • ไม่ขลิบสัญญาณ',
      limiterReducing: (db) => `กำลังคุมพีค (${db} dB)`,
      limiterClip: 'เตือนระดับสัญญาณใกล้ 0 dBFS',
      limiterOff: 'ปิดลิมิตเตอร์',
      lastChecked: 'ตรวจล่าสุด',
      issues: {
        context_uninitialized: 'เอนจินเสียงอยู่ในโหมดสแตนด์บาย กด "ตรวจเช็ก & ปลุกระบบเสียง" หรือเล่นเพลงเพื่อเริ่มทำงาน',
        context_suspended: 'ระบบเสียงถูกพักชั่วคราวโดยเบราว์เซอร์/ระบบ กรุณากดปลุกระบบเสียง',
        context_interrupted: 'สัญญาณเสียงถูกขัดจังหวะชั่วคราว กำลังพยายามกู้คืนอัตโนมัติ',
        context_closed: 'AudioContext ถูกปิดลง กดตรวจเช็กเพื่อสร้างการเชื่อมต่อ DSP ใหม่',
        mic_permission_denied: 'ไม่ได้รับสิทธิ์เข้าถึงไมโครโฟน กรุณาอนุญาตสิทธิ์ไมค์ในการตั้งค่าเบราว์เซอร์',
        playback_error: 'ไม่สามารถเล่นไฟล์เสียงได้ กรุณาตรวจสอบรูปแบบไฟล์หรือการอนุญาตเล่นเสียง',
        limiter_active: 'ลิมิตเตอร์กำลังลดยอดพีคอัตโนมัติเพื่อป้องกันเสียงแตก',
        clipping_detected: 'ตรวจพบสัญญาณเข้าใกล้ขีดจำกัด 0 dBFS แนะนำลดเกน EQ หรือเปิด HEAD',
        dsp_bypassed: 'DSP หลักหรือโหมดเทียบเสียง B (BYPASS) กำลังส่งเสียงตรงไม่ผ่านอีควอไลเซอร์'
      }
    },
    presetCatalog: {
      'factory-flat': {
        name: 'ค่ามาตรฐาน (Flat)',
        description: 'เสียงต้นฉบับไม่ปรุงแต่ง เหมาะสำหรับเช็กเสียงเริ่มต้น'
      },
      'factory-live-pa': {
        name: 'เวทีแสดงสด (Live PA)',
        description: 'ตัดย่านเสียงก้องและเสียงหอน เพิ่มความคมชัดพุ่งไกลสำหรับงานกลางแจ้ง'
      },
      'factory-acoustic-studio': {
        name: 'ห้องอัดอะคูสติก (Acoustic Studio)',
        description: 'เสียงใสเป็นธรรมชาติ เก็บรายละเอียดเครื่องดนตรีสดและเสียงร้องได้ครบถ้วน'
      },
      'factory-vocal-clarity': {
        name: 'เน้นเสียงร้องคมชัด (Vocal Clarity)',
        description: 'ลดเสียงเบสกลบ ดันย่านเสียงกลางและปลายเสียงพูด/ร้องให้ชัดเจน'
      },
      'factory-loudness-contour': {
        name: 'ชดเชยความดัง (Loudness Contour)',
        description: 'ยกย่านเบสและเสียงแหลมให้ฟังสนุกมีมิติแม้เปิดเสียงเบา (V-Shape นุ่มนวล)'
      },
      'factory-sub-bass-boost': {
        name: 'เพิ่มซับเบสหนักแน่น (Sub Bass Boost)',
        description: 'เน้นย่านความถี่ต่ำลึก (25Hz - 80Hz) สำหรับตู้ซับวูฟเฟอร์โดยเฉพาะ'
      },
      'factory-club': {
        name: 'คลับ / แดนซ์ (Club)',
        description: 'เบสกระชับเป็นลูก จังหวะกลองเด่น และปลายแหลมใสพุ่ง'
      },
      'factory-hiphop-heavy': {
        name: 'ฮิปฮอปเบสหนัก (Hip-Hop Heavy)',
        description: 'เน้นเสียงเบส 808 ลึกและย่านเสียงแร็ปที่ชัดเจน'
      },
      'factory-rock-metal': {
        name: 'ร็อก & เมทัล (Rock & Metal)',
        description: 'ดันเสียงกระเดื่องกลองและกีตาร์ไฟฟ้าให้ดุดัน ตัดย่านเสียงบวม'
      },
      'factory-jazz-acoustic': {
        name: 'แจ๊ส & อะคูสติก (Jazz & Acoustic)',
        description: 'โทนเสียงอบอุ่น นุ่มนวล ฟังสบาย เน้นเสียงเครื่องเป่าและดับเบิลเบส'
      },
      'factory-car-audio-hifi': {
        name: 'เครื่องเสียงรถยนต์ (Car Audio Hi-Fi)',
        description: 'เบสแน่นกระชับ ลดเสียงก้องในห้องโดยสาร เสียงร้องและปลายแหลมคมชัด'
      },
      'factory-car-bass-extreme': {
        name: 'รถแห่ / เบสหนักในรถยนต์ (Car Bass Extreme)',
        description: 'พลังซับเบสลึกและหัวกระเดื่องหนักแน่น พร้อมคัทซับโซนิกและคุมพีคอัตโนมัติ'
      },
      'factory-dance-edm': {
        name: 'แดนซ์ EDM (Dance / Club EDM)',
        description: 'จูน V-Shape สไตล์ผับ/แดนซ์ ซับเบสลงลึก กระเดื่องพุ่ง กลางโปร่ง ปลายแหลมระยิบ'
      },
      'outdoor-balanced-pa': {
        name: 'กลางแจ้งมาตรฐาน (Outdoor Balanced PA)',
        description: 'เสียงพุ่งไกล เบสกระชับแน่น (50-100Hz) ตัดย่านขุ่น (250-400Hz) และแหลมคมชัดพุ่งไกล'
      },
      'outdoor-parade-heavy-bass': {
        name: 'รถแห่ / อัดเบสกลางแจ้ง (Outdoor Parade / Heavy Bass)',
        description: 'ซับเบสสะใจ หัวกระเดื่องกระแทกอก (63-125Hz) พร้อมคัทซับโซนิกเซฟดอกลำโพงและลิมิตเตอร์กันแตก'
      },
      'outdoor-speech-mc': {
        name: 'งานพิธี / เสียงพูดชัดกลางแจ้ง (Outdoor Speech & MC)',
        description: 'ตัดเสียงลม/รบกวนความถี่ต่ำ (HPF 80Hz) ลดเสียงก้องขุ่น และบูสความชัดเจนเสียงพูด (2-5kHz)'
      },
      'bluetooth-headphones': {
        name: 'หูฟังบลูทูธ (Bluetooth Headphones / Earbuds)',
        description: 'เสียงกว้างเป็นธรรมชาติ เบสอิ่มนุ่มลึก (31.5-63Hz +3.5dB) ผ่อนคลายย่านหูล้า (2-4kHz -1.5dB) และประกายแหลมโปร่ง'
      },
      'diy-bluetooth-speaker': {
        name: 'เครื่องเสียงบลูทูธ DIY (DIY Bluetooth Speaker)',
        description: 'จูนพิเศษสำหรับตู้ลำโพงประกอบเอง / พาสซีฟเรดิเอเตอร์: ตัดซับโซนิกเซฟดอกเล็ก (45Hz) บูสเบสหนา (63-125Hz +4.5dB) และแหลมใสชัด'
      },
      'indoor-room-listening': {
        name: 'ฟังในห้อง (Indoor / Room Listening)',
        description: 'ปรับสมดุลแก้ปัญหาเสียงบวมสะท้อนในห้อง (125-315Hz -2.5dB) คงเสียงร้องอบอุ่นธรรมชาติ และเพิ่มรายละเอียดอ่อนๆ'
      }
    },
    bassBoost: {
      title: 'บูสเบส (BASS BOOST)',
      subtitle: 'เพิ่มพลังความถี่ต่ำลึกพร้อมคุมลิมิตเตอร์',
      on: 'เปิด',
      off: 'ปิด',
      level: 'ระดับบูสเบส',
      centerFreq: 'ความถี่ศูนย์กลาง',
      subsonicFilter: 'กรองซับโซนิก',
      subsonicOff: 'ปิด',
      peakProtected: 'ป้องกันเสียงแตกแล้ว'
    },
    outdoorPro: {
      panelTitle: 'โหมดกลางแจ้ง & ป้องกันลำโพง PRO',
      subtitle: 'ชดเชยระยะไกล, ซับโซนิกเซฟดอกลำโพง และลิมิตเตอร์กันแตก',
      longThrow: 'ชดเชยระยะไกล (สู้ลม)',
      off: 'ปิด',
      near: 'ใกล้',
      mid: 'กลาง',
      far: 'ไกล',
      subsonicHpf: 'กรองซับโซนิก (เซฟดอก)',
      limiter: 'ลิมิตเตอร์กันแตก',
      gainReduction: 'ลดพีค',
      envSwitcher: 'โหมดด่วน'
    },
    lineIn: {
      title: 'เลือกแหล่งเสียงเข้า & มิกเซอร์ดิจิทัล',
      internalMode: 'เล่นเพลงในเครื่อง / บลูทูธ',
      lineInMode: 'รับเสียงภายนอก / มิกเซอร์ (USB / Line-In)',
      systemCaptureMode: 'เสียงจากแอปอื่น / ระบบ',
      deviceSelect: 'ช่องสัญญาณเข้า (Input Device)',
      outputDeviceSelect: 'ช่องสัญญาณออก (Output Device)',
      warningBanner: 'คำเตือนกันเสียงหอน: กำลังรับเสียงภายนอก กรุณาใช้หูฟังหรือสาย Line-In / Sound Card หลีกเลี่ยงการเปิดลำโพงร่วมกับไมค์ในตัว',
      muteInput: 'ปิดเสียงเข้าฉุกเฉิน (MUTE)',
      unmuteInput: 'เปิดเสียงเข้า (UNMUTE)',
      trimGain: 'เกนขาเข้า (Input Trim)',
      monoStereo: 'โมโน / สเตอริโอ',
      liveBadge: 'LIVE LINE-IN ACTIVE',
      systemBadge: 'SYSTEM CAPTURE ACTIVE',
      defaultDevice: 'ค่าเริ่มต้นระบบ (Default)',
      outputDefault: 'ลำโพง / อุปกรณ์หลักของระบบ',
      outputUnsupported: 'ระบบ/เบราว์เซอร์จัดการอุปกรณ์ออกอัตโนมัติ',
      inputMeter: 'ไฟวัดสัญญาณเข้า (Input Peak)',
      clipLed: 'CLIP',
      deviceHint: 'รองรับ USB Audio Interface, OTG Sound Card และสาย Line-In',
      statusIdle: 'พร้อมรับเสียงจากแอปอื่นเข้าสู่ระบบ DSP 30 แบนด์โดยตรง',
      statusStarting: 'กำลังขอสิทธิ์ AudioPlaybackCapture / ระบบ...',
      statusCaptureActive: 'กำลังรับเสียงจากแอปอื่น/ระบบเข้าสู่เชน DSP (Subsonic -> EQ30 -> Bass Boost -> Limiter) แบบเรียลไทม์',
      statusBrowserRestricted: 'เบราว์เซอร์ / WebView นี้ไม่อนุญาตให้ดักจับเสียงข้ามแอป (เช่น YouTube) โดยตรง กรุณาเปิดในแอป Android หรือใช้โหมดเล่นไฟล์/Line-In แทน',
      statusBlockedByApp: 'แอปต้นทางหรือระบบ OS จำกัดการดักจับเสียง (ALLOW_CAPTURE_BY_NONE / DRM) จึงไม่มีสัญญาณ PCM ส่งเข้ามา — ไม่มีการจำลองสัญญาณหลอก',
      statusPermissionDenied: 'ไม่ได้รับอนุญาตให้จับเสียงหน้าจอ/ระบบ (MediaProjection) กดลองใหม่หรือสลับไปใช้โหมดเล่นเพลงในเครื่อง / Line-In',
      statusError: 'ไม่สามารถเริ่มการรับเสียงจากแอปอื่นได้ กรุณาลองใหม่หรือใช้โหมด Line-In / ไฟล์เสียง',
      fallbackActionLabel: 'สลับใช้โหมดสำรองทันที:',
      stopCapture: 'หยุดรับเสียงระบบ',
      retryCapture: 'ลองเชื่อมต่อใหม่'
    },
    routing: {
      title: 'เส้นทางเสียง (SIGNAL ROUTING)',
      dspStatusLabel: 'สถานะ DSP',
      dspActive: 'DSP ทำงานอยู่',
      dspBypass: 'BYPASS [B]',
      dspOff: 'DSP ปิด',
      stageSource: '1. แหล่งสัญญาณ (SOURCE)',
      stageDsp: '2. ประมวลผลหลัก (MASTER DSP)',
      stageOutput: '3. ขาออก & ซับ VU (OUTPUT)',
      sourceInternalReady: 'พร้อมเล่นไฟล์เพลง / บลูทูธ',
      sourceInternalPlaying: 'เครื่องเล่นในแอปกำลังส่งสัญญาณ',
      sourceLineInActive: 'Line-In / USB สดเข้า DSP',
      sourceSystemActive: 'ดึงเสียงแอปอื่น/ระบบเข้า DSP สด',
      sourceSystemBlocked: 'ถูกจำกัดสิทธิ์จากแอป/เบราว์เซอร์',
      sourceMicActive: 'ไมโครโฟนวัดเสียงสด',
      dspChainSummary: 'Subsonic HPF → EQ30 → Param → Bass Boost → Limiter',
      subVuTitle: 'SUB VU 25–80Hz (L / R)',
      statusCaptureOn: 'ACTIVE',
      statusBlocked: 'BLOCKED',
      statusReady: 'STANDBY'
    },
    navigation: {
      exitPrompt: 'กดย้อนกลับอีกครั้งเพื่อออกจากแอป',
      exitPromptAudioActive: 'กำลังเล่นเสียงอยู่ — กดย้อนกลับอีกครั้งเพื่อพับหน้าจอโดยไม่ตัดเสียง'
    },
    rtaStyle: {
      button: 'RTA STYLE',
      modalTitle: 'รูปแบบ & สีสันกราฟ RTA 60 แบนด์',
      palettesTitle: 'ชุดสีกราฟ (10 โทนสี)',
      stylesTitle: 'สไตล์แท่งความถี่ (4 รูปแบบ)',
      confirm: 'ตกลง'
    }
  },
  en: {
    appSubtitle: 'DIGITAL SOUND CONSOLE • 30-BAND DSP',
    studioBadge: 'STUDIO CONSOLE',
    rotateHint: 'Rotate device to landscape for full hardware studio console layout',
    dismiss: 'DISMISS',
    headerStatus: {
      dspPrePost: 'DSP Pre 128 / Post 128 bands',
      mbcLabel: 'MBC',
      on: 'on',
      off: 'off',
      bypassActive: 'BYPASS [B] • Pass-through Active • Flat Direct',
      dspOffBypass: 'DSP OFF • Direct Master Bypass • 48kHz',
      tunedA: 'A (TUNED)',
      bypassB: 'B (BYPASS)',
      lock: 'LOCK',
      locked: 'LOCKED',
      offBtn: 'OFF',
      languageLabel: 'Language',
      qrShareShort: 'QR Share',
      superDsp: 'SUPER DSP'
    },
    tabs: {
      MIXER: 'MIXER',
      'EQ 30': 'EQ 30',
      PARAM: 'PARAM',
      CONSOLE: 'CONSOLE',
      PRESETS: 'PRESETS',
      'FX / DSP': 'FX / DSP',
      DYNAMICS: 'DYNAMICS',
      SPATIAL: 'SPATIAL',
      'VU / SIGNAL': 'VU / SIGNAL',
      XOVER: 'XOVER',
      'SUB LAB': 'SUB LAB',
      ROUTING: 'Routing'
    },
    audioQuick: {
      playDemo: 'Play Test Beat',
      pauseAudio: 'Pause Audio',
      loadMp3: 'Load MP3/WAV',
      playing: 'Audio Active',
      micLive: 'MIC LIVE',
      mic: 'MIC'
    },
    mixer: {
      subtitle: 'MIX BUS • LIVE VU METERING • WAVE',
      consoleVuMode: 'CONSOLE VU VIEW',
      standardMode: 'STANDARD VIEW',
      head: 'HEAD',
      chCurveTitle: 'CH 1 • GRAPHIC EQ CURVE',
      masterEncoder: 'MASTER ENCODER',
      subVuTitle: 'SUB VU 25–80 Hz'
    },
    consoleView: {
      subtitle: 'MONITOR DECK • LINK SEL PUSHBUTTONS TO ENCODER',
      monitorDeck: 'MASTER OUTPUT MONITOR DECK',
      selectedControl: 'SELECTED CONTROL',
      chCurveTitle: 'CH 1 • GRAPHIC EQ CURVE',
      selHint: 'Press SEL above any fader to route to top rotary knob',
      faderBank: 'CHANNEL FADER BANK'
    },
    eq30: {
      fineTune: 'FINE TUNE',
      ledBar: 'LED BAR',
      resetFlat: 'FLAT',
      leftLabel: 'LEFT',
      rightLabel: 'RIGHT',
      leftBandTitle: 'L • 30 BAND EQ',
      rightBandTitle: 'R • 30 BAND EQ'
    },
    param: {
      sendLabel: 'PARAM 1 • SEND',
      pointLabel: 'Point',
      applyValues: 'Apply values',
      applied: 'APPLIED',
      addPoint: 'Point',
      removePoint: 'Point',
      reset: 'Reset',
      graphTitle: 'PARAMETRIC • FREQUENCY RESPONSE • L/R TOTAL',
      frequency: 'FREQUENCY (Hz)',
      gain: 'GAIN (dB)'
    },
    presets: {
      loadBankHeader: '01 / LOAD BANK',
      saveTransferHeader: '02 / SAVE & TRANSFER',
      presetsCountSuffix: 'PRESETS · 13 FACTORY',
      factoryTag: 'FACTORY',
      userTag: 'USER',
      factoryBadge: 'FACTORY',
      userBadge: 'USER',
      categoryAll: 'All',
      categoryGeneral: 'General',
      categoryBluetooth: 'Bluetooth',
      categoryOutdoor: 'Outdoor',
      categoryLive: 'Live',
      categoryCarAudio: 'Car Audio',
      chooseProfile: 'Choose a profile',
      curvePreviewTitle: 'PRESET CURVE • 30-BAND ISO (25Hz–20kHz)',
      applyPreset: 'Apply preset',
      resetEq30: 'Reset 30-band EQ',
      deleteSelected: 'Delete selected preset',
      saveCurrentTuning: 'Save current tuning',
      namePlaceholder: 'Enter preset name (e.g. Outdoor Sub Punch)',
      descriptionLabel: 'Description (Optional)',
      descPlaceholder: 'Describe the sonic character of this preset',
      categoryLabel: 'Category',
      savePreset: 'Save preset',
      shareFormula: 'Share formula',
      importFormula: 'Import formula',
      importTitle: 'IMPORT PRESET FORMULA',
      importSubtitle: 'Paste a shared JSON formula string to import custom audio tuning:',
      cancel: 'Cancel',
      importBtn: 'Import',
      toastApplied: (name) => `Preset "${name}" applied`,
      toastMissingName: 'Please enter a preset name before saving',
      toastSaved: (name) => `Saved preset "${name}"`,
      toastFactoryProtected: 'System factory presets cannot be deleted',
      toastDeleted: (name) => `Deleted preset "${name}"`,
      toastCopied: 'Copied preset JSON formula to clipboard',
      toastImported: (name) => `Imported and applied "${name}"`,
      toastInvalidSchema: 'Invalid format: eq30Bands array missing',
      toastInvalidJson: 'Could not parse JSON formula string',
      defaultCustomDesc: 'Custom user audio profile',
      defaultImportedDesc: 'Imported from JSON formula',
      auditionPreset: 'Audition Preset',
      auditionPlaying: 'Auditioning...',
      auditionStop: 'Stop Audition',
      toastAuditionStarted: (name) => `Auditioning preset "${name}" with full-spectrum test track`,
      qrShareBtn: 'Share QR Code',
      qrModalTitle: 'SHARE CURRENT 30-BAND EQ & DSP QR CODE',
      qrModalSubtitle: 'Scan with a camera or QR reader to transfer your live 30-band EQ, Parametric, Mixer, Dynamics, and Spatial configuration.',
      qrPresetNameLabel: 'Snapshot label',
      qrDefaultName: 'Current EQ & DSP Setup',
      qrModeUrl: 'Auto-Import URL',
      qrModeJson: 'Raw JSON Payload',
      qrDownloadPng: 'Download PNG',
      qrCopyLink: 'Copy Link',
      qrCopyJson: 'Copy JSON',
      qrEncodedSummary: 'Encoded Parameters',
      qrScanTip: 'Full 30-band EQ and DSP configuration is embedded directly inside this QR code offline.',
      qrToastLinkCopied: 'Copied shareable QR link to clipboard',
      qrToastDownloaded: 'Downloaded QR code PNG',
      qrToastAutoLoaded: (name) => `Loaded shared QR configuration "${name}"`
    },
    lockOverlay: {
      banner: 'TOUCH LOCK ACTIVE • CONTROLS PROTECTED',
      unlocking: (pct) => `Unlocking... ${pct}%`,
      pressAndHold: 'Press & Hold to Unlock',
      holdToUnlock: 'HOLD TO UNLOCK'
    },
    diagnostics: {
      panelTitle: 'AUDIO SYSTEM & DSP HEALTH DIAGNOSTICS',
      runCheck: 'Run Health Check & Resume',
      checking: 'Checking...',
      resumeAudio: 'Resume Audio',
      statusOptimal: 'DSP ENGINE OPTIMAL',
      statusStandby: 'STANDBY • READY TO PLAY',
      statusAttention: 'ATTENTION / RESUME NEEDED',
      audioContext: 'AudioContext State',
      sampleRate: 'Sample Rate',
      latency: 'Output Latency',
      channels: 'Output Channels',
      activeSource: 'Active Source',
      dspChain: 'DSP Graph Chain',
      limiterActivity: 'Limiter / Peak',
      headroom: 'Peak Headroom',
      stateRunning: 'RUNNING',
      stateSuspended: 'SUSPENDED',
      stateUninitialized: 'STANDBY',
      stateClosed: 'CLOSED',
      stateInterrupted: 'INTERRUPTED',
      sourceNone: 'Idle (No Source)',
      sourceFile: 'Audio File (MP3/WAV)',
      sourceTestBeat: 'Internal Test Beat',
      sourceMic: 'Live Microphone',
      sourceLineIn: 'External Live Line-In / USB',
      sourceSystemCapture: 'System / Other App Audio',
      chainConnected: (nodes) => `CONNECTED (${nodes} NODES)`,
      chainBypassed: 'DIRECT BYPASS ACTIVE',
      chainNotReady: 'AWAITING AUDIO INIT',
      limiterClean: 'CLEAN • NO CLIP',
      limiterReducing: (db) => `LIMITING (${db} dB)`,
      limiterClip: 'PEAK NEAR 0 dBFS',
      limiterOff: 'LIMITER OFF',
      lastChecked: 'Checked',
      issues: {
        context_uninitialized: 'Audio engine is standing by. Tap "Run Health Check & Resume" or play audio to initialize.',
        context_suspended: 'AudioContext is suspended by OS/browser power policy. Tap Resume to reactivate.',
        context_interrupted: 'Audio output was interrupted by another app or screen lock; attempting auto-recovery.',
        context_closed: 'AudioContext closed. Run health check to rebuild the DSP graph.',
        mic_permission_denied: 'Microphone permission denied or unavailable. Allow mic access in browser settings.',
        playback_error: 'Audio playback failed. Check audio file format or output device.',
        limiter_active: 'Transparent peak limiter is actively protecting output from distortion.',
        clipping_detected: 'Output peak approached 0 dBFS. Consider lowering EQ boost or enabling HEAD.',
        dsp_bypassed: 'Master DSP is off or A/B Compare is set to B (Direct Bypass).'
      }
    },
    presetCatalog: {
      'factory-flat': {
        name: 'Flat Reference',
        description: 'Uncolored original response ideal for baseline audio checking'
      },
      'factory-live-pa': {
        name: 'Live PA Stage',
        description: 'Cuts mud and feedback resonances while projecting crisp vocals outdoors'
      },
      'factory-acoustic-studio': {
        name: 'Acoustic Studio',
        description: 'Natural, airy detail preserving live acoustic instruments and vocals'
      },
      'factory-vocal-clarity': {
        name: 'Vocal Clarity',
        description: 'Tames low-end masking and lifts midrange presence for speech and vocals'
      },
      'factory-loudness-contour': {
        name: 'Loudness Contour',
        description: 'Smooth V-shape bass and treble lift for rich listening at low volumes'
      },
      'factory-sub-bass-boost': {
        name: 'Sub Bass Boost',
        description: 'Deep 25Hz–80Hz reinforcement voiced specifically for subwoofer cabinets'
      },
      'factory-club': {
        name: 'Club / Dance',
        description: 'Tight punchy low-end kick impact with bright shimmering top-end highs'
      },
      'factory-hiphop-heavy': {
        name: 'Hip-Hop Heavy',
        description: 'Deep 808 sub weight paired with articulate vocal rap presence'
      },
      'factory-rock-metal': {
        name: 'Rock & Metal',
        description: 'Aggressive kick attack and electric guitar bite with boxy mid cleanup'
      },
      'factory-jazz-acoustic': {
        name: 'Jazz & Acoustic',
        description: 'Warm, relaxed tonal balance highlighting brass, upright bass, and percussion'
      },
      'factory-car-audio-hifi': {
        name: 'Car Audio Hi-Fi',
        description: 'Tight cabin sub-bass lift, clean mid-bass punch, and reduced dashboard resonance'
      },
      'factory-car-bass-extreme': {
        name: 'Car Bass Extreme (Bass Truck)',
        description: 'Deep sub-bass & kick reinforcement with subsonic protection and limiter headroom'
      },
      'factory-dance-edm': {
        name: 'Dance / Club EDM',
        description: 'Energetic V-shape club tuning with deep sub drop, punchy kick, and bright highs'
      },
      'outdoor-balanced-pa': {
        name: 'Outdoor Balanced PA',
        description: 'Punchy low-end throw, clean lower-mids, and crisp long-range high presence'
      },
      'outdoor-parade-heavy-bass': {
        name: 'Outdoor Parade / Heavy Bass',
        description: 'Deep subsonic protection, chest-thumping kick bass, clear vocals, and sparkling highs with limiter'
      },
      'outdoor-speech-mc': {
        name: 'Outdoor Speech & MC',
        description: '80Hz rumble HPF, reduced mud, and enhanced voice intelligibility for PA/speeches'
      },
      'bluetooth-headphones': {
        name: 'Bluetooth Headphones / Earbuds',
        description: 'Warm immersive low-end, relaxed upper-mids to prevent ear fatigue, airy treble, and spatial width'
      },
      'diy-bluetooth-speaker': {
        name: 'DIY Bluetooth Speaker',
        description: 'Protective 45Hz subsonic HPF, punchy upper-bass boost, clear vocal presence, and limiter protection'
      },
      'indoor-room-listening': {
        name: 'Indoor / Room Listening',
        description: 'Balanced acoustic room tuning tames boundary boominess and wall reflections with warm natural vocals'
      }
    },
    bassBoost: {
      title: 'BASS BOOST',
      subtitle: 'Deep low-end boost with peak protection',
      on: 'ON',
      off: 'OFF',
      level: 'Boost Level',
      centerFreq: 'Center Freq',
      subsonicFilter: 'Subsonic HPF',
      subsonicOff: 'OFF',
      peakProtected: 'PEAK PROTECTED'
    },
    outdoorPro: {
      panelTitle: 'OUTDOOR PA & SPEAKER PRO CONTROLS',
      subtitle: 'Long-throw air compensation, subsonic driver protection & peak limiter',
      longThrow: 'Long-Throw Air Comp',
      off: 'OFF',
      near: 'NEAR',
      mid: 'MID',
      far: 'FAR',
      subsonicHpf: 'Speaker Protect Subsonic HPF',
      limiter: 'Peak Limiter',
      gainReduction: 'Peak GR',
      envSwitcher: 'Quick Environment'
    },
    lineIn: {
      title: 'Audio Source & Live Mixer I/O',
      internalMode: 'Internal Player / Bluetooth',
      lineInMode: 'External Live Line-In / USB Audio',
      systemCaptureMode: 'System / Other App Audio',
      deviceSelect: 'Input Device Selector',
      outputDeviceSelect: 'Output Device Selector',
      warningBanner: 'Feedback Safety Guard: Live Line-In active. Please use headphones or a wired Line-In / USB interface to avoid acoustic feedback.',
      muteInput: 'MUTE INPUT',
      unmuteInput: 'UNMUTE INPUT',
      trimGain: 'Input Trim / Gain',
      monoStereo: 'Mono / Stereo',
      liveBadge: 'LIVE LINE-IN ACTIVE',
      systemBadge: 'SYSTEM CAPTURE ACTIVE',
      defaultDevice: 'System Default',
      outputDefault: 'System Default Output',
      outputUnsupported: 'Managed automatically by OS / browser',
      inputMeter: 'Input Signal & Clip Meter',
      clipLed: 'CLIP',
      deviceHint: 'Supports USB Audio Interfaces, OTG sound cards, & analog line-in cables.',
      statusIdle: 'Ready to route other app/system playback straight into the 30-band DSP engine.',
      statusStarting: 'Requesting Android AudioPlaybackCapture / system share permission...',
      statusCaptureActive: 'Live system / other-app audio is feeding directly into Subsonic -> EQ30 -> Param -> Bass Boost -> Limiter.',
      statusBrowserRestricted: 'This browser or mobile WebView blocks cross-app audio capture (such as YouTube). Use the native Android app, or switch to Internal Player / External Line-In.',
      statusBlockedByApp: 'Source app or OS blocked audio playback capture (ALLOW_CAPTURE_BY_NONE / DRM). No signal is received — meters stay silent with zero fake activity.',
      statusPermissionDenied: 'System audio capture permission was denied or cancelled. Retry or use Internal Player / External Line-In.',
      statusError: 'Could not initialize system audio capture. Retry or switch to External Line-In / Audio File.',
      fallbackActionLabel: 'Reliable alternatives:',
      stopCapture: 'Stop System Capture',
      retryCapture: 'Retry Capture'
    },
    routing: {
      title: 'SIGNAL ROUTING',
      dspStatusLabel: 'DSP STATUS',
      dspActive: 'DSP ACTIVE',
      dspBypass: 'BYPASS [B]',
      dspOff: 'DSP OFF',
      stageSource: '1. INPUT SOURCE',
      stageDsp: '2. MASTER DSP CHAIN',
      stageOutput: '3. OUTPUT & SUB VU',
      sourceInternalReady: 'Internal Player / File Ready',
      sourceInternalPlaying: 'Internal Player Active',
      sourceLineInActive: 'External USB / Line-In Live',
      sourceSystemActive: 'System / Other App Capture Live',
      sourceSystemBlocked: 'Capture Restricted by App / OS',
      sourceMicActive: 'Live Microphone Input',
      dspChainSummary: 'Subsonic HPF → EQ30 → Param → Bass Boost → Limiter',
      subVuTitle: 'SUB VU 25–80Hz (L / R)',
      statusCaptureOn: 'ACTIVE',
      statusBlocked: 'BLOCKED',
      statusReady: 'STANDBY'
    },
    navigation: {
      exitPrompt: 'Press Back again to exit',
      exitPromptAudioActive: 'Audio is playing — press Back again to minimize without stopping audio'
    },
    rtaStyle: {
      button: 'RTA STYLE',
      modalTitle: 'RTA 60 Visual Style & Color Palette',
      palettesTitle: 'Color Palettes (10 Presets)',
      stylesTitle: 'Bar Display Style (4 Modes)',
      confirm: 'OK'
    }
  },
  lo: {
    appSubtitle: 'ຄອນໂຊນປະມວນຜົນສຽງດິຈິຕອນ • DSP 30 ແບນ',
    studioBadge: 'ຄອນໂຊນສະຕູດິໂອ',
    rotateHint: 'ໝຸນໜ້າຈໍເປັນລວງນອນເພື່ອໃຊ້ງານຄອນໂຊນສຽງລະດັບສະຕູດິໂອຢ່າງເຕັມຮູບແບບ',
    dismiss: 'ປິດ',
    headerStatus: {
      dspPrePost: 'DSP Pre 128 / Post 128 ແບນ',
      mbcLabel: 'MBC',
      on: 'ເປີດ',
      off: 'ປິດ',
      bypassActive: 'BYPASS [B] • ສຽງກົງບໍ່ຜ່ານການປຸງແຕ່ງ',
      dspOffBypass: 'DSP OFF • ປິດການປະມວນຜົນຫຼັກ • 48kHz',
      tunedA: 'A (TUNED)',
      bypassB: 'B (BYPASS)',
      lock: 'ລັອກ',
      locked: 'ລັອກຢູ່',
      offBtn: 'ປິດ',
      languageLabel: 'ພາສາ',
      qrShareShort: 'ແຊຣ໌ QR',
      superDsp: 'SUPER DSP'
    },
    tabs: {
      MIXER: 'ມິກເຊີ',
      'EQ 30': 'EQ 30',
      PARAM: 'PARAM',
      CONSOLE: 'ຄອນໂຊນ',
      PRESETS: 'ພຣີເຊັດ',
      'FX / DSP': 'FX / DSP',
      DYNAMICS: 'ໄດນາມິກ',
      SPATIAL: 'ມິຕິສຽງ',
      'VU / SIGNAL': 'VU / ສັນຍານ',
      XOVER: 'XOVER',
      'SUB LAB': 'ທົດສອບຊັບ',
      ROUTING: 'ເສັ້ນທາງສຽງ'
    },
    audioQuick: {
      playDemo: 'ຫຼິ້ນບີດທົດສອບ',
      pauseAudio: 'ຢຸດຊົ່ວຄາວ',
      loadMp3: 'ເປີດໄຟລ໌ MP3/WAV',
      playing: 'ກຳລັງຫຼິ້ນສຽງ',
      micLive: 'ໄມຄ໌ສົດ',
      mic: 'ໄມຄ໌'
    },
    mixer: {
      subtitle: 'MIX BUS • ໄຟ VU ຕາມສຽງຈິງ • WAVE',
      consoleVuMode: 'ມຸມມອງຄອນໂຊນ VU',
      standardMode: 'ມຸມມອງມາດຕະຖານ',
      head: 'HEAD',
      chCurveTitle: 'CH 1 • ເສັ້ນສະແດງ EQ 30 ແບນ',
      masterEncoder: 'ປຸ່ມໝຸນຫຼັກ',
      subVuTitle: 'SUB VU 25–80 Hz'
    },
    consoleView: {
      subtitle: 'ແຜງມອນິເຕີຄອນໂຊນ • ເຊື່ອມປຸ່ມ SEL ກັບປຸ່ມໝຸນຫຼັກ',
      monitorDeck: 'ແຜງມອນິເຕີເອົາພຸດຫຼັກ',
      selectedControl: 'SELECTED CONTROL',
      chCurveTitle: 'CH 1 • ເສັ້ນສະແດງ EQ',
      selHint: 'ກົດປຸ່ມ SEL ເທິງຊ່ອງເພື່ອຄວບຄຸມດ້ວຍປຸ່ມໝຸນດ້ານເທິງ',
      faderBank: 'ແຜງສະໄລດ໌ຄວບຄຸມຊ່ອງສຽງ'
    },
    eq30: {
      fineTune: 'ປັບລະອຽດ',
      ledBar: 'ແຖບໄຟ LED',
      resetFlat: 'ຣີເຊັດ 0 dB',
      leftLabel: 'ຊ້າຍ',
      rightLabel: 'ຂວາ',
      leftBandTitle: 'L • ອີຄວໍໄລເຊີ 30 ແບນ',
      rightBandTitle: 'R • ອີຄວໍໄລເຊີ 30 ແບນ'
    },
    param: {
      sendLabel: 'PARAM 1 • ສົ່ງສັນຍານ',
      pointLabel: 'ຈຸດທີ',
      applyValues: 'ນຳໃຊ້ຄ່າ',
      applied: 'ນຳໃຊ້ແລ້ວ',
      addPoint: 'ຈຸດ',
      removePoint: 'ຈຸດ',
      reset: 'ຣີເຊັດ',
      graphTitle: 'PARAMETRIC • ເສັ້ນສະແດງຄວາມຖີ່ • L/R ລວມ',
      frequency: 'ຄວາມຖີ່ (Hz)',
      gain: 'ເກນ (dB)'
    },
    presets: {
      loadBankHeader: '01 / ຄັງພຣີເຊັດສຽງ',
      saveTransferHeader: '02 / ບັນທຶກ & ແຊຣ໌ສູດສຽງ',
      presetsCountSuffix: 'ລາຍການ · 13 ມາດຕະຖານ',
      factoryTag: 'ມາດຕະຖານ',
      userTag: 'ຜູ້ໃຊ້',
      factoryBadge: 'ມາດຕະຖານລະບົບ',
      userBadge: 'ປັບແຕ່ງເອງ',
      categoryAll: 'ທັງໝົດ',
      categoryGeneral: 'ທົ່ວໄປ',
      categoryBluetooth: 'ບລູທູດ',
      categoryOutdoor: 'ກາງແຈ້ງ',
      categoryLive: 'ສະແດງສົດ',
      categoryCarAudio: 'ລົດຍົນ',
      chooseProfile: 'ເລືອກໂປຣໄຟລ໌ສຽງ (Choose a profile)',
      curvePreviewTitle: 'ຕົວຢ່າງເສັ້ນສະແດງ • 30-BAND ISO (25Hz–20kHz)',
      applyPreset: 'ນຳໃຊ້ພຣີເຊັດ (Apply preset)',
      resetEq30: 'ຣີເຊັດ EQ 30 ແບນ',
      deleteSelected: 'ລຶບພຣີເຊັດທີ່ເລືອກ',
      saveCurrentTuning: 'ບັນທຶກການປັບແຕ່ງປັດຈຸບັນ',
      namePlaceholder: 'ຕັ້ງຊື່ພຣີເຊັດຂອງທ່ານ (ເຊັ່ນ ສູດເບສກາງແຈ້ງ)',
      descriptionLabel: 'ຄຳອະທິບາຍແນວສຽງເພີ່ມເຕີມ',
      descPlaceholder: 'ອະທິບາຍແນວສຽງຂອງພຣີເຊັດນີ້ (ບໍ່ບັງຄັບ)',
      categoryLabel: 'ໝວດໝູ່',
      savePreset: 'ບັນທຶກພຣີເຊັດ (Save preset)',
      shareFormula: 'ແຊຣ໌ສູດສຽງ (Share formula)',
      importFormula: 'ນຳເຂົ້າສູດສຽງ (Import formula)',
      importTitle: 'ນຳເຂົ້າສູດພຣີເຊັດ (IMPORT PRESET FORMULA)',
      importSubtitle: 'ວາງລະຫັດສູດສຽງ JSON ທີ່ແຊຣ໌ມາເພື່ອໂຫຼດເຂົ້າສູ່ລະບົບ:',
      cancel: 'ຍົກເລີກ',
      importBtn: 'ນຳເຂົ້າສູດ',
      toastApplied: (name) => `ນຳໃຊ້ພຣີເຊັດ "${name}" ສຳເລັດແລ້ວ`,
      toastMissingName: 'ກະລຸນາໃສ່ຊື່ພຣີເຊັດກ່ອນບັນທຶກ',
      toastSaved: (name) => `ບັນທຶກພຣີເຊັດ "${name}" ສຳເລັດແລ້ວ`,
      toastFactoryProtected: 'ບໍ່ສາມາດລຶບພຣີເຊັດມາດຕະຖານຂອງລະບົບໄດ້',
      toastDeleted: (name) => `ລຶບພຣີເຊັດ "${name}" ແລ້ວ`,
      toastCopied: 'ສຳເນົາສູດພຣີເຊັດ JSON ໄປຍັງຄລິບບອດແລ້ວ',
      toastImported: (name) => `ນຳເຂົ້າ ແລະ ນຳໃຊ້ "${name}" ສຳເລັດແລ້ວ`,
      toastInvalidSchema: 'ຮູບແບບບໍ່ຖືກຕ້ອງ: ບໍ່ພົບຂໍ້ມູນ eq30Bands',
      toastInvalidJson: 'ບໍ່ສາມາດອ່ານລະຫັດ JSON ໄດ້ ກະລຸນາກວດສອບຄືນ',
      defaultCustomDesc: 'ພຣີເຊັດທີ່ຜູ້ໃຊ້ປັບແຕ່ງເອງ',
      defaultImportedDesc: 'ນຳເຂົ້າຈາກລະຫັດສູດສຽງ',
      auditionPreset: 'ຟັງສຽງຕົວຢ່າງ',
      auditionPlaying: 'ກຳລັງຟັງຕົວຢ່າງ...',
      auditionStop: 'ຢຸດສຽງຕົວຢ່າງ',
      toastAuditionStarted: (name) => `ກຳລັງຫຼິ້ນສຽງຕົວຢ່າງພ້ອມພຣີເຊັດ "${name}"`,
      qrShareBtn: 'ແຊຣ໌ QR ໂຄດ',
      qrModalTitle: 'QR ໂຄດແຊຣ໌ຄ່າ EQ 30 ແບນ & DSP ປັດຈຸບັນ',
      qrModalSubtitle: 'ສະແກນດ້ວຍກ້ອງມືຖືເພື່ອໂຫຼດຄ່າ EQ 30 ແບນ, Parametric, Mixer, Dynamics ແລະ Spatial ປັດຈຸບັນ',
      qrPresetNameLabel: 'ຊື່ໂປຣໄຟລ໌ທີ່ແນບໃນ QR',
      qrDefaultName: 'ຄ່າຈູນ EQ & DSP ປັດຈຸບັນ',
      qrModeUrl: 'ລິງກ໌ສະແກນເປີດອັດຕະໂນມັດ',
      qrModeJson: 'ຂໍ້ມູນສູດ JSON',
      qrDownloadPng: 'ດາວໂຫຼດ PNG',
      qrCopyLink: 'ສຳເນົາລິງກ໌',
      qrCopyJson: 'ສຳເນົາ JSON',
      qrEncodedSummary: 'ຄ່າທີ່ເຂົ້າລະຫັດໃນ QR',
      qrScanTip: 'ເຂົ້າລະຫັດຄ່າ EQ 30 ແບນ ແລະ DSP ທັງໝົດໄວ້ໃນພາບ QR ໂດຍກົງ ບໍ່ຕ້ອງໃຊ້ເຊີບເວີ',
      qrToastLinkCopied: 'ສຳເນົາລິງກ໌ແຊຣ໌ QR ໄປຍັງຄລິບບອດແລ້ວ',
      qrToastDownloaded: 'ດາວໂຫຼດພາບ QR ໂຄດ PNG ແລ້ວ',
      qrToastAutoLoaded: (name) => `ໂຫຼດການຕັ້ງຄ່າຈາກ QR "${name}" ສຳເລັດແລ້ວ`
    },
    lockOverlay: {
      banner: 'ລັອກໜ້າຈໍສຳຜັດຢູ່ • ປ້ອງກັນການແຕະໂດຍບໍ່ຕັ້ງໃຈ',
      unlocking: (pct) => `ກຳລັງປົດລັອກ... ${pct}%`,
      pressAndHold: 'ກົດປຸ່ມຄ້າງໄວ້ເພື່ອປົດລັອກ',
      holdToUnlock: 'ກົດຄ້າງເພື່ອປົດລັອກ'
    },
    diagnostics: {
      panelTitle: 'ກວດສອບສຸຂະພາບລະບົບສຽງ & DSP',
      runCheck: 'ກວດເຊັກ & ປຸກລະບົບສຽງ',
      checking: 'ກຳລັງກວດສອບ...',
      resumeAudio: 'ປຸກລະບົບສຽງ',
      statusOptimal: 'ລະບົບສຽງພ້ອມໃຊ້ງານສູງສຸດ',
      statusStandby: 'ສະແຕນບາຍ • ລໍຖ້າຫຼິ້ນສຽງ',
      statusAttention: 'ຕ້ອງກວດສອບ / ກົດປຸກລະບົບສຽງ',
      audioContext: 'ສະຖານະ AudioContext',
      sampleRate: 'ຄວາມຖີ່ Sample Rate',
      latency: 'ຄວາມໜ່ວງລະບົບສຽງ',
      channels: 'ຊ່ອງສັນຍານອອກ',
      activeSource: 'ແຫຼ່ງສັນຍານປັດຈຸບັນ',
      dspChain: 'ເສັ້ນທາງໂໜດ DSP',
      limiterActivity: 'ລິມິດເຕີ / ພີກ',
      headroom: 'ເຮດຣູມຄົງເຫຼືອ',
      stateRunning: 'ເຮັດວຽກຢູ່ (RUNNING)',
      stateSuspended: 'ພັກຊົ່ວຄາວ (SUSPENDED)',
      stateUninitialized: 'ຍັງບໍ່ເລີ່ມ (STANDBY)',
      stateClosed: 'ຖືກປິດ (CLOSED)',
      stateInterrupted: 'ຖືກຂັດຈັງຫວະ (INTERRUPTED)',
      sourceNone: 'ບໍ່ໄດ້ຫຼິ້ນ (Idle)',
      sourceFile: 'ໄຟລ໌ເພງ MP3/WAV',
      sourceTestBeat: 'ບີດທົດສອບ DSP',
      sourceMic: 'ໄມໂຄຣໂຟນສົດ',
      sourceLineIn: 'ສັນຍານເຂົ້າພາຍນອກ (Line-In / USB)',
      sourceSystemCapture: 'ສຽງຈາກແອັບອື່ນ / ລະບົບ',
      chainConnected: (nodes) => `ເຊື່ອມຕໍ່ຄົບ (${nodes} ໂໜດ)`,
      chainBypassed: 'ບາຍພາສສຽງກົງ (Bypass)',
      chainNotReady: 'ລໍຖ້າການເລີ່ມຕົ້ນລະບົບສຽງ',
      limiterClean: 'ປົກກະຕິ • ບໍ່ແຕກ',
      limiterReducing: (db) => `ກຳລັງຄຸມພີກ (${db} dB)`,
      limiterClip: 'ເຕືອນສັນຍານໃກ້ 0 dBFS',
      limiterOff: 'ປິດລິມິດເຕີ',
      lastChecked: 'ກວດລ່າສຸດ',
      issues: {
        context_uninitialized: 'ລະບົບສຽງຢູ່ໃນໂໝດສະແຕນບາຍ ກົດ "ກວດເຊັກ & ປຸກລະບົບສຽງ" ຫຼື ຫຼິ້ນເພງເພື່ອເລີ່ມ',
        context_suspended: 'ລະບົບສຽງຖືກພັກຊົ່ວຄາວໂດຍລະບົບ ກະລຸນາກົດປຸກລະບົບສຽງ',
        context_interrupted: 'ສັນຍານສຽງຖືກຂັດຈັງຫວະຊົ່ວຄາວ ກຳລັງພະຍາຍາມກູ້ຄືນອັດຕະໂນມັດ',
        context_closed: 'AudioContext ຖືກປິດລົງ ກົດກວດເຊັກເພື່ອສ້າງການເຊື່ອມຕໍ່ DSP ໃໝ່',
        mic_permission_denied: 'ບໍ່ໄດ້ຮັບສິດເຂົ້າເຖິງໄມໂຄຣໂຟນ ກະລຸນາອະນຸຍາດສິດໃນການຕັ້ງຄ່າ',
        playback_error: 'ບໍ່ສາມາດຫຼິ້ນໄຟລ໌ສຽງໄດ້ ກະລຸນາກວດສອບຮູບແບບໄຟລ໌',
        limiter_active: 'ລິມິດເຕີກຳລັງຫຼຸດຍອດພີກອັດຕະໂນມັດເພື່ອປ້ອງກັນສຽງແຕກ',
        clipping_detected: 'ກວດພົບສັນຍານໃກ້ຂີດຈຳກັດ 0 dBFS ແນະນຳຫຼຸດເກນ EQ ຫຼື ເປີດ HEAD',
        dsp_bypassed: 'DSP ຫຼັກ ຫຼື ໂໝດທຽບສຽງ B (BYPASS) ກຳລັງສົ່ງສຽງກົງ'
      }
    },
    presetCatalog: {
      'factory-flat': {
        name: 'ຄ່າມາດຕະຖານ (Flat)',
        description: 'ສຽງຕົ້ນສະບັບບໍ່ປຸງແຕ່ງ ເໝາະສຳລັບກວດເຊັກສຽງເລີ່ມຕົ້ນ'
      },
      'factory-live-pa': {
        name: 'ເວທີສະແດງສົດ (Live PA)',
        description: 'ຕັດສຽງກ້ອງ ແລະ ສຽງຫອນ ເພີ່ມຄວາມຄົມຊັດພຸ່ງໄກສຳລັບງານກາງແຈ້ງ'
      },
      'factory-acoustic-studio': {
        name: 'ຫ້ອງອັດອະຄູສຕິກ (Acoustic Studio)',
        description: 'ສຽງໃສເປັນທຳມະຊາດ ເກັບລາຍລະອຽດເຄື່ອງດົນຕີສົດ ແລະ ສຽງຮ້ອງຄົບຖ້ວນ'
      },
      'factory-vocal-clarity': {
        name: 'ເນັ້ນສຽງຮ້ອງຄົມຊັດ (Vocal Clarity)',
        description: 'ຫຼຸດສຽງເບສຖົມ ຍົກຍ່ານສຽງກາງ ແລະ ປາຍສຽງເວົ້າ/ຮ້ອງໃຫ້ຊັດເຈນ'
      },
      'factory-loudness-contour': {
        name: 'ຊົດເຊີຍຄວາມດັງ (Loudness Contour)',
        description: 'ຍົກຍ່ານເບສ ແລະ ສຽງແຫຼມໃຫ້ຟັງມ່ວນມີມິຕິແມ້ເປີດສຽງຄ່ອຍ'
      },
      'factory-sub-bass-boost': {
        name: 'ເພີ່ມຊັບເບສໜັກແໜ້ນ (Sub Bass Boost)',
        description: 'ເນັ້ນຍ່ານຄວາມຖີ່ຕ່ຳເລິກ (25Hz - 80Hz) ສຳລັບຕູ້ຊັບວູບເຟີໂດຍສະເພາະ'
      },
      'factory-club': {
        name: 'ຄລັບ / ແດນຊ໌ (Club)',
        description: 'ເບສກະຊັບເປັນລູກ ຈັງຫວະກອງເດັ່ນ ແລະ ປາຍແຫຼມໃສພຸ່ງ'
      },
      'factory-hiphop-heavy': {
        name: 'ຮິບຮອບເບສໜັກ (Hip-Hop Heavy)',
        description: 'ເນັ້ນສຽງເບສ 808 ເລິກ ແລະ ຍ່ານສຽງແຣັບທີ່ຊັດເຈນ'
      },
      'factory-rock-metal': {
        name: 'ຣັອກ & ເມທັລ (Rock & Metal)',
        description: 'ດັນສຽງກະເດື່ອງກອງ ແລະ ກີຕາໄຟຟ້າໃຫ້ດຸດັນ ຕັດສຽງບວມ'
      },
      'factory-jazz-acoustic': {
        name: 'ແຈັສ & ອະຄູສຕິກ (Jazz & Acoustic)',
        description: 'ໂທນສຽງອົບອຸ່ນ ນຸ້ມນວນ ຟັງສະບາຍ ເນັ້ນເຄື່ອງເປົ່າ ແລະ ດັບເບິລເບສ'
      },
      'factory-car-audio-hifi': {
        name: 'ເຄື່ອງສຽງລົດຍົນ (Car Audio Hi-Fi)',
        description: 'ເບສແໜ້ນກະຊັບ ຫຼຸດສຽງກ້ອງໃນຫ້ອງໂດຍສານ ສຽງຮ້ອງ ແລະ ປາຍແຫຼມຄົມຊັດ'
      },
      'factory-car-bass-extreme': {
        name: 'ລົດແຫ່ / ເບສໜັກໃນລົດຍົນ (Car Bass Extreme)',
        description: 'ພະລັງຊັບເບສເລິກ ແລະ ຫົວກະເດື່ອງໜັກແໜ້ນ ພ້ອມຕັດຊັບໂຊນິກ ແລະ ຄຸມພີກອັດຕະໂນມັດ'
      },
      'factory-dance-edm': {
        name: 'ແດນຊ໌ EDM (Dance / Club EDM)',
        description: 'ຈູນ V-Shape ສະໄຕລ໌ຄລັບ/ແດນຊ໌ ຊັບເບສລົງເລິກ ກະເດື່ອງພຸ່ງ ປາຍແຫຼມໃສ'
      },
      'outdoor-balanced-pa': {
        name: 'ກາງແຈ້ງມາດຕະຖານ (Outdoor Balanced PA)',
        description: 'ສຽງພຸ້ງໄກ ເບສກະຊັບແໜ້ນ (50-100Hz) ຕັດຍ່ານຂຸ່ນ (250-400Hz) ແລະ ແຫຼມຄົມຊັດພຸ້ງໄກ'
      },
      'outdoor-parade-heavy-bass': {
        name: 'ລົດແຫ່ / ອັດເບສກາງແຈ້ງ (Outdoor Parade / Heavy Bass)',
        description: 'ຊັບເບສສະໃຈ ຫົວກະເດື່ອງກະທຳກ (63-125Hz) ພ້ອມຄັດຊັບໂຊນິກເຊຟດອກລຳໂພງ ແລະ ລິມິເຕີກັນແຕກ'
      },
      'outdoor-speech-mc': {
        name: 'ງານພິທີ / ສຽງເວົ້າຊັດກາງແຈ້ງ (Outdoor Speech & MC)',
        description: 'ຕັດສຽງລົມ/ລົບກວນຄວາມຖີ່ຕ່ຳ (HPF 80Hz) ຫຼຸດສຽງກ້ອງຂຸ່ນ ແລະ ບູສຄວາມຊັດເຈນສຽງເວົ້າ (2-5kHz)'
      },
      'bluetooth-headphones': {
        name: 'ຫູຟັງບລູທູດ (Bluetooth Headphones / Earbuds)',
        description: 'ສຽງກວ້າງເປັນທຳມະຊາດ ເບສອິ່ມນຸ່ມລຶກ (31.5-63Hz +3.5dB) ຜ່ອນຄາຍຍ່ານເມື່ອຍລ້າ (2-4kHz -1.5dB) ແລະ ປະກາຍແຫຼມໂປ່ງ'
      },
      'diy-bluetooth-speaker': {
        name: 'ເຄື່ອງສຽງບລູທູດ DIY (DIY Bluetooth Speaker)',
        description: 'ຈູນພິເສດສຳລັບຕູ້ລຳໂພງປະກອບເອງ / ພັສຊີຟຣາຊິເອບເຕີ: ຕັດຊັບໂຊນິກເຊຟດອກເລັກ (45Hz) ບູສເບສໜາ (63-125Hz +4.5dB) ແລະ ແຫຼມໃສຊັດ'
      },
      'indoor-room-listening': {
        name: 'ຟັງໃນຫ້ອງ (Indoor / Room Listening)',
        description: 'ປັບສົມດຸນແກ້ໄຂບັນຫາສຽງບວມສະທ້ອນໃນຫ້ອງ (125-315Hz -2.5dB) ຄົງສຽງຮ້ອງອຸ່ນທຳມະຊາດ ແລະ ເພີ່ມລາຍລະອຽດອ່ອນໆ'
      }
    },
    bassBoost: {
      title: 'ບູສເບສ (BASS BOOST)',
      subtitle: 'ເພີ່ມພະລັງຄວາມຖີ່ຕ່ຳເລິກພ້ອມຄຸມລິມິດເຕີ',
      on: 'ເປີດ',
      off: 'ປິດ',
      level: 'ລະດັບບູສເບສ',
      centerFreq: 'ຄວາມຖີ່ສູນກາງ',
      subsonicFilter: 'ກອງຊັບໂຊນິກ',
      subsonicOff: 'ປິດ',
      peakProtected: 'ປ້ອງກັນສຽງແຕກແລ້ວ'
    },
    outdoorPro: {
      panelTitle: 'ໂໝດກາງແຈ້ງ & ປ້ອງກັນລຳໂພງ PRO',
      subtitle: 'ຊົດເຊີຍໄລຍະໄກ, ຊັບໂຊນິກເຊຟດອກລຳໂພງ ແລະ ລິມິເຕີກັນແຕກ',
      longThrow: 'ຊົດເຊີຍໄລຍະໄກ (ສູ້ລົມ)',
      off: 'ປິດ',
      near: 'ໃກ້',
      mid: 'ກາງ',
      far: 'ໄກ',
      subsonicHpf: 'ກອງຊັບໂຊນິກ (ເຊຟດອກ)',
      limiter: 'ລິມິເຕີກັນແຕກ',
      gainReduction: 'ຫຼຸດພີກ',
      envSwitcher: 'ໂໝດດ່ວນ'
    },
    lineIn: {
      title: 'ເລືອກແຫຼ່ງສຽງເຂົ້າ & ມິກເຊີດິຈິຕອນ',
      internalMode: 'ຫຼິ້ນເພງໃນເຄື່ອງ / ບລູທູດ',
      lineInMode: 'ຮັບສຽງພາຍນອກ / ມິກເຊີ (USB / Line-In)',
      systemCaptureMode: 'ສຽງຈາກແອັບອື່ນ / ລະບົບ',
      deviceSelect: 'ຊ່ອງສັນຍານເຂົ້າ (Input Device)',
      outputDeviceSelect: 'ຊ່ອງສັນຍານອອກ (Output Device)',
      warningBanner: 'ຄຳເຕືອນກັນສຽງຫອນ: ກຳລັງຮັບສຽງພາຍນອກ ກະລຸນາໃຊ້ຫູຟັງ ຫຼື ສາຍ Line-In / Sound Card ຫຼີກລ້ຽງການເປີດລຳໂພງຮ່ວມກັບໄມໃນຕົວ',
      muteInput: 'ປິດສຽງເຂົ້າສຸກເສີນ (MUTE)',
      unmuteInput: 'ເປີດສຽງເຂົ້າ (UNMUTE)',
      trimGain: 'ເກນຂາເຂົ້າ (Input Trim)',
      monoStereo: 'ໂມໂນ / ສະເຕລິໂອ',
      liveBadge: 'LIVE LINE-IN ACTIVE',
      systemBadge: 'SYSTEM CAPTURE ACTIVE',
      defaultDevice: 'ຄ່າເລີ່ມຕົ້ນລະບົບ (Default)',
      outputDefault: 'ລຳໂພງ / ອຸປະກອນຫຼັກຂອງລະບົບ',
      outputUnsupported: 'ລະບົບຈັດການອຸປະກອນອອກອັດຕະໂນມັດ',
      inputMeter: 'ໄຟວັດສັນຍານເຂົ້າ (Input Peak)',
      clipLed: 'CLIP',
      deviceHint: 'ຮອງຮັບ USB Audio Interface, OTG Sound Card ແລະ ສາຍ Line-In',
      statusIdle: 'ພ້ອມຮັບສຽງຈາກແອັບອື່ນເຂົ້າສູ່ລະບົບ DSP 30 ແບນໂດຍກົງ',
      statusStarting: 'ກຳລັງຂໍສິດ AudioPlaybackCapture / ລະບົບ...',
      statusCaptureActive: 'ກຳລັງຮັບສຽງຈາກແອັບອື່ນ/ລະບົບເຂົ້າສູ່ DSP (Subsonic -> EQ30 -> Bass Boost -> Limiter) ແບບສົດໆ',
      statusBrowserRestricted: 'ບຣາວເຊີ / WebView ນີ້ບໍ່ອະນຸຍາດໃຫ້ດັກຈັບສຽງຂ້າມແອັບ (ເຊັ່ນ YouTube) ໂດຍກົງ ກະລຸນາໃຊ້ໃນແອັບ Android ຫຼື ຫຼິ້ນໄຟລ໌ / Line-In ແທນ',
      statusBlockedByApp: 'ແອັບຕົ້ນທາງ ຫຼື ລະບົບ OS ຈຳກັດການດັກຈັບສຽງ (ALLOW_CAPTURE_BY_NONE / DRM) ບໍ່ມີສັນຍານເຂົ້າ — ບໍ່ມີການຈຳລອງສັນຍານຫຼອກ',
      statusPermissionDenied: 'ບໍ່ໄດ້ຮັບອະນຸຍາດດັກຈັບສຽງລະບົບ (MediaProjection) ລອງໃໝ່ ຫຼື ສະຫຼັບໄປຫຼິ້ນເພງໃນເຄື່ອງ / Line-In',
      statusError: 'ບໍ່ສາມາດເລີ່ມຮັບສຽງຈາກແອັບອື່ນໄດ້ ກະລຸນາລອງໃໝ່ ຫຼື ໃຊ້ Line-In / ໄຟລ໌ສຽງ',
      fallbackActionLabel: 'ໂໝດສຳຮອງທີ່ໃຊ້ໄດ້ທັນທີ:',
      stopCapture: 'ຢຸດຮັບສຽງລະບົບ',
      retryCapture: 'ລອງເຊື່ອມຕໍ່ໃໝ່'
    },
    routing: {
      title: 'ເສັ້ນທາງສັນຍານ (SIGNAL ROUTING)',
      dspStatusLabel: 'ສະຖານະ DSP',
      dspActive: 'DSP ເຮັດວຽກຢູ່',
      dspBypass: 'BYPASS [B]',
      dspOff: 'DSP ປິດ',
      stageSource: '1. ແຫຼ່ງສັນຍານ (SOURCE)',
      stageDsp: '2. ປະມວນຜົນຫຼັກ (MASTER DSP)',
      stageOutput: '3. ຂາອອກ & ຊັບ VU (OUTPUT)',
      sourceInternalReady: 'ພ້ອມຫຼິ້ນໄຟລ໌ເພງ / ບລູທູດ',
      sourceInternalPlaying: 'ເຄື່ອງຫຼິ້ນໃນແອັບກຳລັງສົ່ງສັນຍານ',
      sourceLineInActive: 'Line-In / USB ສົດເຂົ້າ DSP',
      sourceSystemActive: 'ດຶງສຽງແອັບອື່ນ/ລະບົບເຂົ້າ DSP ສົດ',
      sourceSystemBlocked: 'ຖືກຈຳກັດສິດຈາກແອັບ / ລະບົບ',
      sourceMicActive: 'ໄມໂຄຣໂຟນວັດສຽງສົດ',
      dspChainSummary: 'Subsonic HPF → EQ30 → Param → Bass Boost → Limiter',
      subVuTitle: 'SUB VU 25–80Hz (L / R)',
      statusCaptureOn: 'ACTIVE',
      statusBlocked: 'BLOCKED',
      statusReady: 'STANDBY'
    },
    navigation: {
      exitPrompt: 'ກົດກັບຄືນອີກຄັ້ງເພື່ອອອກຈາກແອັບ',
      exitPromptAudioActive: 'ກຳລັງຫຼິ້ນສຽງຢູ່ — ກົດກັບຄືນອີກຄັ້ງເພື່ອຫຍໍ້ໜ້າຈໍໂດຍບໍ່ຕັດສຽງ'
    },
    rtaStyle: {
      button: 'RTA STYLE',
      modalTitle: 'ຮູບແບບ & ສີສັນກຣາຟ RTA 60 ແບນ',
      palettesTitle: 'ຊຸດສີກຣາຟ (10 ໂທນສີ)',
      stylesTitle: 'ສະໄຕລ໌ແທ່ງຄວາມຖີ່ (4 ຮູບແບບ)',
      confirm: 'ຕົກລົງ'
    }
  }
};

export function getTranslation(lang: LanguageCode): TranslationDictionary {
  return TRANSLATIONS[lang] || TRANSLATIONS.th;
}
