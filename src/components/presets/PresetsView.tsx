import React, { useState, useMemo, useEffect } from 'react';
import { AudioPreset, BUILTIN_PRESETS, ParametricPoint, PresetCategory } from '../../types/dsp';
import type { MbcBandConfig } from '../../types/mbc';
import { FrequencyGraph } from '../common/FrequencyGraph';
import { TranslationDictionary } from '../../i18n/translations';
import { Check, Download, Trash2, RotateCcw, Share2, Upload, QrCode, Play, Square, Volume2 } from 'lucide-react';
import { PresetQrModal } from './PresetQrModal';
import {
  DecodedDspConfig,
  decodeSharedDspInput,
  encodeShareJson
} from '../../utils/presetShareCodec';

interface PresetsViewProps {
  t: TranslationDictionary;
  presets: AudioPreset[];
  activePresetId?: string;
  isAudioPlaying?: boolean;
  onToggleAudition?: () => void;
  qrModalOpen?: boolean;
  importDialogOpen?: boolean;
  onSetQrModalOpen?: (open: boolean) => void;
  onSetImportDialogOpen?: (open: boolean) => void;
  currentBandsL: number[];
  currentBandsR: number[];
  currentLinkLR?: boolean;
  currentLVol?: number;
  currentRVol?: number;
  currentCrossoverFreq?: number;
  currentParamPoints: ParametricPoint[];
  fftData: Uint8Array<ArrayBuffer> | null;
  currentMixer: {
    lowDb: number;
    midDb: number;
    highDb: number;
    bassBoostPct: number;
    subsonicHz: number;
    subBassDb: number;
    limiterEnabled: boolean;
  };
  currentDynamics: {
    mbcEnabled: boolean;
    thresholdDb: number;
    ratio: number;
    kneeDb: number;
    attackMs: number;
    releaseMs?: number;
    bands?: MbcBandConfig[];
  };
  currentSpatial: {
    enabled: boolean;
    widthPct: number;
  };
  currentFx: NonNullable<AudioPreset['fx']>;
  onApplyPreset: (preset: AudioPreset) => void;
  onApplyDecodedConfig?: (decoded: DecodedDspConfig) => void;
  onSavePreset: (newPreset: AudioPreset) => void;
  onDeletePreset: (id: string) => void;
  onResetBands: () => void;
}

const FACTORY_IDS = new Set(BUILTIN_PRESETS.map((p) => p.id));

export const PresetsView: React.FC<PresetsViewProps> = ({
  t,
  presets,
  activePresetId,
  isAudioPlaying = false,
  onToggleAudition,
  qrModalOpen: controlledQrOpen,
  importDialogOpen: controlledImportOpen,
  onSetQrModalOpen,
  onSetImportDialogOpen,
  currentBandsL,
  currentBandsR,
  currentLinkLR = true,
  currentLVol = 0,
  currentRVol = 0,
  currentCrossoverFreq = 120,
  currentParamPoints,
  fftData,
  currentMixer,
  currentDynamics,
  currentSpatial,
  currentFx,
  onApplyPreset,
  onApplyDecodedConfig,
  onSavePreset,
  onDeletePreset,
  onResetBands
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | PresetCategory>('All');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    activePresetId || presets[0]?.id || BUILTIN_PRESETS[0].id
  );
  const [newPresetName, setNewPresetName] = useState<string>('');
  const [newPresetDesc, setNewPresetDesc] = useState<string>('');
  const [newPresetCategory, setNewPresetCategory] = useState<PresetCategory>('General');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [localImportDialogOpen, setLocalImportDialogOpen] = useState<boolean>(false);
  const [importFormulaText, setImportFormulaText] = useState<string>('');
  const [localQrModalOpen, setLocalQrModalOpen] = useState<boolean>(false);

  const importDialogOpen = controlledImportOpen ?? localImportDialogOpen;
  const setImportDialogOpen = (open: boolean) => {
    if (onSetImportDialogOpen) {
      onSetImportDialogOpen(open);
    } else {
      setLocalImportDialogOpen(open);
    }
  };

  const qrModalOpen = controlledQrOpen ?? localQrModalOpen;
  const setQrModalOpen = (open: boolean) => {
    if (onSetQrModalOpen) {
      onSetQrModalOpen(open);
    } else {
      setLocalQrModalOpen(open);
    }
  };

  useEffect(() => {
    if (activePresetId && activePresetId !== 'custom') {
      setSelectedPresetId(activePresetId);
    }
  }, [activePresetId]);

  const categories: ('All' | PresetCategory)[] = [
    'All',
    'General',
    'Bluetooth',
    'Outdoor',
    'Live',
    'CarAudio'
  ];

  const getCategoryLabel = (cat: 'All' | PresetCategory): string => {
    switch (cat) {
      case 'All':
        return t.presets.categoryAll;
      case 'General':
        return t.presets.categoryGeneral;
      case 'Bluetooth':
        return t.presets.categoryBluetooth;
      case 'Outdoor':
        return t.presets.categoryOutdoor;
      case 'Live':
        return t.presets.categoryLive;
      case 'CarAudio':
        return t.presets.categoryCarAudio;
    }
  };

  const getPresetDisplay = (p: AudioPreset): { name: string; description: string } => {
    const translated = t.presetCatalog[p.id];
    if (translated) {
      return translated;
    }
    return { name: p.name, description: p.description };
  };

  // Ensure the 10 factory presets always appear first, followed by user-created presets below
  const orderedPresets = useMemo(() => {
    const factory = presets.filter((p) => p.isFactory || FACTORY_IDS.has(p.id));
    const custom = presets.filter((p) => !p.isFactory && !FACTORY_IDS.has(p.id));
    return [...factory, ...custom];
  }, [presets]);

  const filteredPresets = useMemo(
    () =>
      selectedCategory === 'All'
        ? orderedPresets
        : orderedPresets.filter((p) => p.category === selectedCategory),
    [orderedPresets, selectedCategory]
  );

  const selectedPreset =
    filteredPresets.find((p) => p.id === selectedPresetId) ||
    orderedPresets.find((p) => p.id === selectedPresetId) ||
    filteredPresets[0] ||
    orderedPresets[0];

  const isSelectedFactory = Boolean(
    selectedPreset && (selectedPreset.isFactory || FACTORY_IDS.has(selectedPreset.id))
  );

  const showNotification = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2800);
  };

  const handleSelectAndApplyPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const chosen =
      orderedPresets.find((p) => p.id === presetId) ||
      filteredPresets.find((p) => p.id === presetId);
    if (chosen) {
      onApplyPreset(chosen);
      const display = getPresetDisplay(chosen);
      showNotification(t.presets.toastApplied(display.name));
    }
  };

  const handleApply = () => {
    if (selectedPreset) {
      onApplyPreset(selectedPreset);
      const display = getPresetDisplay(selectedPreset);
      showNotification(t.presets.toastApplied(display.name));
    }
  };

  const handleSave = () => {
    if (!newPresetName.trim()) {
      showNotification(t.presets.toastMissingName);
      return;
    }
    const newPreset: AudioPreset = {
      id: `custom_${Date.now()}`,
      name: newPresetName.trim(),
      category: newPresetCategory,
      description: newPresetDesc.trim() || t.presets.defaultCustomDesc,
      isFactory: false,
      linkLR: true,
      eq30Bands: [...currentBandsL],
      parametricPoints: JSON.parse(JSON.stringify(currentParamPoints)),
      mixer: { ...currentMixer },
      dynamics: { ...currentDynamics },
      spatial: { ...currentSpatial },
      fx: { ...currentFx }
    };
    onSavePreset(newPreset);
    setSelectedCategory('All');
    setSelectedPresetId(newPreset.id);
    setNewPresetName('');
    setNewPresetDesc('');
    showNotification(t.presets.toastSaved(newPreset.name));
  };

  const handleDelete = () => {
    if (!selectedPreset) return;
    if (selectedPreset.isFactory || FACTORY_IDS.has(selectedPreset.id)) {
      showNotification(t.presets.toastFactoryProtected);
      return;
    }
    const display = getPresetDisplay(selectedPreset);
    const targetId = selectedPreset.id;
    onDeletePreset(targetId);
    setSelectedPresetId(BUILTIN_PRESETS[0].id);
    showNotification(t.presets.toastDeleted(display.name));
  };

  const liveDspSnapshot = useMemo(
    () => ({
      linkLR: currentLinkLR,
      bandsL: currentBandsL,
      bandsR: currentBandsR,
      paramPoints: currentParamPoints,
      mixer: currentMixer,
      dynamics: currentDynamics,
      spatial: currentSpatial,
      crossoverFreq: currentCrossoverFreq,
      lVol: currentLVol,
      rVol: currentRVol
    }),
    [
      currentLinkLR,
      currentBandsL,
      currentBandsR,
      currentParamPoints,
      currentMixer,
      currentDynamics,
      currentSpatial,
      currentCrossoverFreq,
      currentLVol,
      currentRVol
    ]
  );

  const selectedDisplay = selectedPreset ? getPresetDisplay(selectedPreset) : null;

  const handleShareFormula = () => {
    const formulaString = encodeShareJson({
      ...liveDspSnapshot,
      name: newPresetName.trim() || selectedDisplay?.name || t.presets.qrDefaultName,
      category: newPresetCategory
    });
    navigator.clipboard?.writeText(formulaString);
    showNotification(t.presets.toastCopied);
  };

  const handleImportFormula = () => {
    const trimmed = importFormulaText.trim();
    if (!trimmed) {
      showNotification(t.presets.toastInvalidSchema);
      return;
    }

    const decoded = decodeSharedDspInput(trimmed);
    if (!decoded) {
      // Distinguish malformed JSON vs missing schema when not a #m360 link
      if (trimmed.includes('#m360=') || trimmed.startsWith('m360=')) {
        showNotification(t.presets.toastInvalidSchema);
      } else {
        try {
          JSON.parse(trimmed);
          showNotification(t.presets.toastInvalidSchema);
        } catch {
          showNotification(t.presets.toastInvalidJson);
        }
      }
      return;
    }

    const importedPreset: AudioPreset = {
      ...decoded.preset,
      description: decoded.preset.description || t.presets.defaultImportedDesc,
      parametricPoints: decoded.preset.parametricPoints || JSON.parse(JSON.stringify(currentParamPoints)),
      mixer: decoded.preset.mixer || { ...currentMixer },
      dynamics: decoded.preset.dynamics || { ...currentDynamics },
      spatial: decoded.preset.spatial || { ...currentSpatial },
      fx: decoded.preset.fx || { ...currentFx }
    };

    onSavePreset(importedPreset);
    if (onApplyDecodedConfig) {
      onApplyDecodedConfig({ ...decoded, preset: importedPreset });
    } else {
      onApplyPreset(importedPreset);
    }

    setSelectedCategory('All');
    setSelectedPresetId(importedPreset.id);
    setImportDialogOpen(false);
    setImportFormulaText('');
    showNotification(t.presets.toastImported(importedPreset.name));
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full bg-[#0B0D10] p-2 gap-1.5">
      {/* Notification Toast */}
      {statusMessage && (
        <div className="bg-amber-950/90 border border-amber-500/80 text-amber-200 text-xs font-ui-i18n px-3 py-1.5 rounded shadow-md flex items-center justify-between z-20 shrink-0">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-amber-400 font-bold ml-2 px-1"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Presets Rack: 01 / LOAD BANK on left, 02 / SAVE & TRANSFER on right */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-2.5 items-stretch">
        {/* Left Panel: 01 / LOAD BANK */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#181B22] border border-[#2A2F3A] rounded-lg shadow-lg">
          <div>
            {/* Header Bar */}
            <div className="flex items-center justify-between mb-2 gap-2">
              <div className="px-3 py-1 bg-[#0B0D10] rounded border border-[#2A2F3A] text-[11px] font-ui-i18n font-bold text-cyan-400 shadow-inner whitespace-nowrap">
                {t.presets.loadBankHeader}
              </div>
              <div className="flex items-center gap-2">
                {activePresetId === 'custom' && (
                  <span className="text-[9px] font-bold tracking-wide text-amber-300 border border-amber-700/70 rounded px-1.5 py-1 whitespace-nowrap">
                    CUSTOM / MANUAL
                  </span>
                )}
                <span className="text-[10px] font-ui-i18n text-slate-400 tabular-nums whitespace-nowrap">
                  {filteredPresets.length} {t.presets.presetsCountSuffix}
                </span>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 mb-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2 py-1 text-[10px] font-ui-i18n font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-[#FF5722] text-white shadow-sm'
                      : 'bg-[#12151B] text-slate-400 hover:text-slate-200 border border-[#252B36]'
                  }`}
                >
                  {getCategoryLabel(cat)}
                </button>
              ))}
            </div>

            {/* Profile Dropdown */}
            <label
              htmlFor="preset-profile-select"
              className="block text-[10.5px] font-ui-i18n text-slate-300 mb-1"
            >
              {t.presets.chooseProfile}
            </label>
            <div className="relative mb-2">
              <select
                id="preset-profile-select"
                value={selectedPreset?.id || ''}
                onChange={(e) => handleSelectAndApplyPreset(e.target.value)}
                className="w-full bg-[#090C10] border border-[#2A2F3A] text-slate-100 text-xs font-ui-i18n rounded py-2 px-2.5 pr-8 focus:border-[#FF5722] focus:outline-none appearance-none cursor-pointer"
              >
                {filteredPresets.map((p) => {
                  const factory = p.isFactory || FACTORY_IDS.has(p.id);
                  const display = getPresetDisplay(p);
                  return (
                    <option key={p.id} value={p.id}>
                      {factory ? `★ [${t.presets.factoryTag}] ${display.name}` : `● [${t.presets.userTag}] ${display.name}`}
                    </option>
                  );
                })}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 text-xs">
                ▼
              </div>
            </div>

            {/* Localized Description directly below the dropdown box */}
            {selectedPreset && selectedDisplay && (
              <div className="px-2.5 py-2 bg-[#0B0D10] border border-[#232936] rounded-md mb-2.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-ui-i18n font-bold text-amber-300 truncate leading-relaxed">
                    {selectedDisplay.name}
                  </span>
                  <span className="text-[9.5px] font-ui-i18n text-cyan-300 shrink-0 whitespace-nowrap">
                    {getCategoryLabel(selectedPreset.category)} · {isSelectedFactory ? t.presets.factoryBadge : t.presets.userBadge}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed font-ui-i18n">
                  {selectedDisplay.description}
                </p>

                {/* Sub-parameters recap */}
                <div className="grid grid-cols-3 gap-1 pt-1.5 mt-1.5 border-t border-[#1C222E] text-[8.5px] font-mono-console text-slate-400 tabular-nums">
                  <div>
                    <span className="text-slate-500 block">MIXER</span>
                    <span className="text-slate-300">
                      L:{selectedPreset.mixer.lowDb > 0 ? '+' : ''}{selectedPreset.mixer.lowDb} M:{selectedPreset.mixer.midDb > 0 ? '+' : ''}{selectedPreset.mixer.midDb} H:{selectedPreset.mixer.highDb > 0 ? '+' : ''}{selectedPreset.mixer.highDb}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">SUB & BOOST</span>
                    <span className="text-slate-300">
                      {selectedPreset.mixer.subsonicHz}Hz / {selectedPreset.mixer.bassBoostPct}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">DYNAMICS</span>
                    <span className="text-slate-300">
                      {selectedPreset.dynamics.mbcEnabled ? `${selectedPreset.dynamics.thresholdDb}dB` : 'BYPASS'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Visual EQ Curve Preview for Selected Preset */}
            {selectedPreset && (
              <div className="mb-2">
                <FrequencyGraph
                  title={t.presets.curvePreviewTitle}
                  graphicGains={selectedPreset.eq30Bands}
                  fftData={fftData}
                  interactive={false}
                  height={82}
                />
              </div>
            )}

            {/* Action Row: Apply Preset + Instant Audition */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-1">
              <button
                type="button"
                onClick={handleApply}
                className="py-2 px-3 bg-gradient-to-r from-cyan-900 to-cyan-700 hover:from-cyan-800 hover:to-cyan-600 text-cyan-50 border border-cyan-500 font-ui-i18n font-bold text-xs rounded shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
              >
                <Check className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
                <span>{t.presets.applyPreset}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onToggleAudition) {
                    onToggleAudition();
                  } else {
                    handleApply();
                  }
                }}
                className={`py-2 px-3 border font-ui-i18n font-bold text-xs rounded shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99] ${
                  isAudioPlaying
                    ? 'bg-gradient-to-r from-emerald-950 to-emerald-800 hover:from-emerald-900 hover:to-emerald-700 text-emerald-200 border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                    : 'bg-[#141C26] hover:bg-[#1A2533] text-amber-300 hover:text-amber-200 border-amber-600/70'
                }`}
              >
                {isAudioPlaying ? (
                  <>
                    <Square className="w-3 h-3 fill-emerald-400 text-emerald-400 shrink-0" />
                    <span>หยุดเสียงทดสอบ / Stop Test Track</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                    <span>ลองฟังเสียงทดสอบ / Play Test Track</span>
                  </>
                )}
              </button>
            </div>

          </div>

          {/* Bottom Sub-buttons */}
          <div className="mt-2 pt-2 border-t border-[#232936]">
            <div className="text-[8.5px] font-mono-console text-slate-400 mb-1.5">
              EQ 30 • PARAM • FX • DYNAMICS • MIX
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetBands}
                className="flex-1 py-1.5 px-2 bg-[#14171E] hover:bg-[#202636] border border-[#2D364A] text-slate-200 font-ui-i18n text-[10.5px] rounded flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>{t.presets.resetEq30}</span>
              </button>

              <button
                type="button"
                onClick={handleDelete}
                className={`flex-1 py-1.5 px-2 border font-ui-i18n text-[10.5px] rounded flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  isSelectedFactory
                    ? 'bg-[#1B171A] border-[#382428] text-red-300/75 hover:bg-[#24191D]'
                    : 'bg-[#251717] hover:bg-[#331C1C] border-[#4A2525] text-red-300'
                }`}
              >
                <Trash2 className="w-3 h-3 shrink-0" />
                <span>{t.presets.deleteSelected}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: 02 / SAVE & TRANSFER */}
        <div className="flex flex-col justify-between p-2.5 sm:p-3 bg-[#181B22] border border-[#2A2F3A] rounded-lg shadow-lg">
          <div>
            {/* Header Bar */}
            <div className="px-3 py-1 bg-[#0B0D10] rounded border border-[#2A2F3A] text-[11px] font-ui-i18n font-bold text-amber-400 mb-2 shadow-inner">
              {t.presets.saveTransferHeader}
            </div>

            {/* Name Input */}
            <label className="block text-[10.5px] font-ui-i18n text-slate-300 mb-1">
              {t.presets.saveCurrentTuning}
            </label>
            <div className="mb-2.5">
              <input
                type="text"
                placeholder={t.presets.namePlaceholder}
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                className="w-full bg-[#090C10] border border-[#2A2F3A] text-slate-100 text-xs font-ui-i18n rounded py-2 px-2.5 focus:border-[#FF5722] focus:outline-none placeholder:text-slate-600"
              />
            </div>

            {/* Optional Description Input */}
            <label className="block text-[10.5px] font-ui-i18n text-slate-300 mb-1">
              {t.presets.descriptionLabel}
            </label>
            <div className="mb-3">
              <input
                type="text"
                placeholder={t.presets.descPlaceholder}
                value={newPresetDesc}
                onChange={(e) => setNewPresetDesc(e.target.value)}
                className="w-full bg-[#090C10] border border-[#2A2F3A] text-slate-100 text-xs font-ui-i18n rounded py-2 px-2.5 focus:border-[#FF5722] focus:outline-none placeholder:text-slate-600"
              />
            </div>

            {/* Category Selector */}
            <label className="block text-[10.5px] font-ui-i18n text-slate-300 mb-1">
              {t.presets.categoryLabel}
            </label>
            <div className="flex flex-wrap items-center gap-1 mb-3">
              {(['General', 'Bluetooth', 'Outdoor', 'Live', 'CarAudio'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNewPresetCategory(cat)}
                  className={`flex-1 min-w-[66px] py-1.5 px-1.5 text-[10px] font-ui-i18n font-bold rounded transition-colors whitespace-nowrap ${
                    newPresetCategory === cat
                      ? 'bg-[#FF5722] text-white shadow-sm'
                      : 'bg-[#12151B] text-slate-400 hover:text-slate-200 border border-[#252B36]'
                  }`}
                >
                  {getCategoryLabel(cat)}
                </button>
              ))}
            </div>

            {/* Save Button */}
            <button
              type="button"
              onClick={handleSave}
              className="w-full py-2 px-3 bg-gradient-to-r from-[#FF5722] to-[#F57C00] hover:from-[#FF7043] hover:to-[#FF9800] text-white font-ui-i18n font-bold text-xs rounded shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{t.presets.savePreset}</span>
            </button>
          </div>

          {/* Bottom Share QR, Share JSON & Import buttons */}
          <div className="mt-2.5 pt-2 border-t border-[#232936]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="py-2 px-2.5 bg-[#122026] hover:bg-[#192F38] border border-cyan-500/60 text-cyan-200 font-ui-i18n font-bold text-[10.5px] rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>{t.presets.qrShareBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleShareFormula}
                className="py-2 px-2 bg-[#14171E] hover:bg-[#202636] border border-[#2D364A] text-slate-200 font-ui-i18n text-[10.5px] rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="w-3 h-3 shrink-0" />
                <span>{t.presets.shareFormula}</span>
              </button>

              <button
                type="button"
                onClick={() => setImportDialogOpen(true)}
                className="py-2 px-2 bg-[#14171E] hover:bg-[#202636] border border-[#2D364A] text-slate-200 font-ui-i18n text-[10.5px] rounded flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3 h-3 shrink-0" />
                <span>{t.presets.importFormula}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Shareable QR Code Modal */}
      <PresetQrModal
        isOpen={qrModalOpen}
        t={t}
        defaultName={newPresetName.trim() || selectedDisplay?.name || t.presets.qrDefaultName}
        defaultCategory={newPresetCategory}
        snapshot={liveDspSnapshot}
        onClose={() => setQrModalOpen(false)}
        onNotify={showNotification}
      />

      {/* Import Formula Dialog Modal */}
      {importDialogOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#181B22] border border-[#2A2F3A] rounded-lg max-w-md w-full p-4 shadow-2xl">
            <h3 className="text-xs font-ui-i18n font-bold text-amber-400 mb-2">
              {t.presets.importTitle}
            </h3>
            <p className="text-[11px] text-slate-300 mb-2 font-ui-i18n leading-relaxed">
              {t.presets.importSubtitle}
            </p>
            <textarea
              rows={6}
              value={importFormulaText}
              onChange={(e) => setImportFormulaText(e.target.value)}
              placeholder='https://...#m360=...  or  {"name": "Deep Sub", "eq30Bands": [...]}'
              className="w-full bg-[#080A0D] border border-[#222938] rounded p-2 text-xs font-mono-console text-emerald-400 focus:outline-none mb-3"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportDialogOpen(false)}
                className="px-3 py-1.5 bg-[#1C212D] text-slate-300 text-xs font-ui-i18n rounded"
              >
                {t.presets.cancel}
              </button>
              <button
                type="button"
                onClick={handleImportFormula}
                className="px-3 py-1.5 bg-[#FF5722] hover:bg-[#FF7043] text-white text-xs font-ui-i18n font-bold rounded"
              >
                {t.presets.importBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
