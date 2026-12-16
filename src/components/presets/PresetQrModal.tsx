import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Link2, X } from 'lucide-react';
import { TranslationDictionary } from '../../i18n/translations';
import { PresetCategory } from '../../types/dsp';
import {
  CurrentDspSnapshotInput,
  encodeShareJson,
  encodeShareUrl
} from '../../utils/presetShareCodec';

interface PresetQrModalProps {
  isOpen: boolean;
  t: TranslationDictionary;
  defaultName: string;
  defaultCategory: PresetCategory;
  snapshot: Omit<CurrentDspSnapshotInput, 'name' | 'category'>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type QrPayloadMode = 'URL' | 'JSON';

export const PresetQrModal: React.FC<PresetQrModalProps> = ({
  isOpen,
  t,
  defaultName,
  defaultCategory,
  snapshot,
  onClose,
  onNotify
}) => {
  const [labelName, setLabelName] = useState<string>(defaultName);
  const [mode, setMode] = useState<QrPayloadMode>('URL');
  const [copiedType, setCopiedType] = useState<'URL' | 'JSON' | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLabelName(defaultName);
      setCopiedType(null);
      setQrError(null);
    }
  }, [isOpen, defaultName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const fullSnapshot: CurrentDspSnapshotInput = useMemo(
    () => ({
      ...snapshot,
      name: labelName.trim() || t.presets.qrDefaultName,
      category: defaultCategory
    }),
    [snapshot, labelName, defaultCategory, t.presets.qrDefaultName]
  );

  const shareUrl = useMemo(() => encodeShareUrl(fullSnapshot), [fullSnapshot]);
  const shareJson = useMemo(() => encodeShareJson(fullSnapshot), [fullSnapshot]);
  const activePayload = mode === 'URL' ? shareUrl : shareJson;
  const payloadByteSize = useMemo(() => new TextEncoder().encode(activePayload).length, [activePayload]);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    let cancelled = false;
    setQrError(null);

    QRCode.toCanvas(
      canvasRef.current,
      activePayload,
      {
        width: 196,
        margin: 2,
        errorCorrectionLevel: mode === 'URL' ? 'M' : 'L',
        color: {
          dark: '#0B0D10',
          light: '#FFFFFF'
        }
      },
      (err) => {
        if (!cancelled && err) {
          setQrError(err.message || 'QR encoding error');
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [isOpen, activePayload, mode]);

  if (!isOpen) return null;

  const activeEqCountL = snapshot.bandsL.filter((g) => Math.abs(g) > 0.05).length;
  const activeEqCountR = snapshot.bandsR.filter((g) => Math.abs(g) > 0.05).length;
  const activeParamCount = snapshot.paramPoints.filter((p) => p.enabled && (Math.abs(p.gain) > 0.05 || p.type === 'HPF' || p.type === 'LPF')).length;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedType('URL');
      onNotify(t.presets.qrToastLinkCopied);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard?.writeText(shareJson);
      setCopiedType('JSON');
      onNotify(t.presets.toastCopied);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const safeSlug = (labelName.trim() || 'tk-eq-master-preset')
      .toLowerCase()
      .replace(/[^a-z0-9ก-๙ກ-ຮ_-]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'tk-eq-master-preset';

    const dataUrl = canvasRef.current.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${safeSlug}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify(t.presets.qrToastDownloaded);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#181B22] border border-[#2A2F3A] rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#12151B] border-b border-[#2A2F3A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[9px] overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/1797365044439_e389abaa.jpg"
                alt="TK EQ Master"
                className="w-full h-full object-cover scale-[1.58]"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-ui-i18n font-bold text-amber-400 truncate leading-relaxed">
                {t.presets.qrModalTitle}
              </h3>
              <p className="text-[10px] font-ui-i18n text-slate-400 truncate">
                {t.presets.qrModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.presets.cancel}
            className="w-7 h-7 rounded bg-[#1C212D] hover:bg-[#2A3142] border border-[#2F3748] text-slate-300 flex items-center justify-center shrink-0 ml-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Landscape 2-Column Body */}
        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-[224px_1fr] gap-3.5 items-start">
          {/* Left: High-Contrast QR Frame with Brand Emblem */}
          <div className="flex flex-col items-center bg-[#0D1016] border border-[#262C38] rounded-lg p-3 shrink-0">
            <div className="w-full flex items-center gap-2 mb-2 pb-1.5 border-b border-[#1F2532]">
              <div className="w-7 h-7 rounded-[7px] overflow-hidden shrink-0">
                <img
                  src="/assets/aistudio/1797365044439_e389abaa.jpg"
                  alt="TK EQ Master"
                  className="w-full h-full object-cover scale-[1.58]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-display-console font-bold text-slate-100 truncate">
                  TK EQ MASTER
                </div>
                <div className="text-[9px] font-ui-i18n text-cyan-300 truncate">
                  {labelName.trim() || t.presets.qrDefaultName}
                </div>
              </div>
            </div>

            <div className="bg-white p-2 rounded-lg shadow-inner flex items-center justify-center">
              {qrError ? (
                <div className="w-[196px] h-[196px] flex items-center justify-center text-center text-xs text-red-600 font-ui-i18n p-2">
                  {qrError}
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  className="block w-[184px] h-[184px] sm:w-[196px] sm:h-[196px]"
                />
              )}
            </div>

            <div className="w-full flex items-center justify-between mt-2.5 pt-2 border-t border-[#1F2532] text-[10px] font-mono-console tabular-nums text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E676]" />
                {mode === 'URL' ? '#M360 COMPACT' : 'JSON RAW'}
              </span>
              <span className="text-cyan-300">{payloadByteSize} B</span>
            </div>
          </div>

          {/* Right: Label, Mode Selector, DSP Summary & Actions */}
          <div className="flex flex-col justify-between gap-2.5 min-w-0">
            {/* Editable Preset Snapshot Name */}
            <div>
              <label
                htmlFor="qr-snapshot-name"
                className="block text-[10.5px] font-ui-i18n text-slate-300 mb-1"
              >
                {t.presets.qrPresetNameLabel}
              </label>
              <input
                id="qr-snapshot-name"
                type="text"
                value={labelName}
                onChange={(e) => setLabelName(e.target.value)}
                placeholder={t.presets.qrDefaultName}
                className="w-full bg-[#090C10] border border-[#2A2F3A] text-slate-100 text-xs font-ui-i18n rounded py-1.5 px-2.5 focus:border-[#FF5722] focus:outline-none placeholder:text-slate-600"
              />
            </div>

            {/* Payload Mode Toggle */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode('URL')}
                className={`py-1.5 px-2 rounded text-[10.5px] font-ui-i18n font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'URL'
                    ? 'bg-[#FF5722] border-[#FF7043] text-white shadow-sm'
                    : 'bg-[#12151B] border-[#252B36] text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.presets.qrModeUrl}
              </button>
              <button
                type="button"
                onClick={() => setMode('JSON')}
                className={`py-1.5 px-2 rounded text-[10.5px] font-ui-i18n font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'JSON'
                    ? 'bg-cyan-700 border-cyan-500 text-white shadow-sm'
                    : 'bg-[#12151B] border-[#252B36] text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.presets.qrModeJson}
              </button>
            </div>

            {/* Live DSP Parameters Summary */}
            <div className="bg-[#0B0D10] border border-[#232936] rounded-md p-2.5">
              <div className="text-[10px] font-ui-i18n font-bold text-cyan-400 mb-1.5">
                {t.presets.qrEncodedSummary}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-mono-console tabular-nums text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-500">EQ 30 L/R:</span>
                  <span>
                    {snapshot.linkLR ? `LINK (${activeEqCountL}/30)` : `${activeEqCountL}/${activeEqCountR}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">PARAM:</span>
                  <span>{activeParamCount}/{snapshot.paramPoints.length} PTS</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">MIX L/M/H:</span>
                  <span>
                    {snapshot.mixer.lowDb >= 0 ? '+' : ''}{snapshot.mixer.lowDb}/
                    {snapshot.mixer.midDb >= 0 ? '+' : ''}{snapshot.mixer.midDb}/
                    {snapshot.mixer.highDb >= 0 ? '+' : ''}{snapshot.mixer.highDb}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">SUB / BOOST:</span>
                  <span>{snapshot.mixer.subsonicHz}Hz / {snapshot.mixer.bassBoostPct}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">DYNAMICS:</span>
                  <span>{snapshot.dynamics.mbcEnabled ? `${snapshot.dynamics.thresholdDb}dB` : 'OFF'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">SPATIAL / XOV:</span>
                  <span>
                    {snapshot.spatial.enabled ? `+${snapshot.spatial.widthPct}%` : '0%'} / {snapshot.crossoverFreq ?? 120}Hz
                  </span>
                </div>
              </div>
            </div>

            <p className="text-[10.5px] font-ui-i18n text-slate-400 leading-relaxed">
              {t.presets.qrScanTip}
            </p>

            {/* Action Buttons */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="py-2 px-2 bg-gradient-to-r from-[#FF5722] to-[#F57C00] hover:from-[#FF7043] hover:to-[#FF9800] text-white font-ui-i18n font-bold text-[10.5px] rounded flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.99]"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{t.presets.qrDownloadPng}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="py-2 px-2 bg-[#14171E] hover:bg-[#202636] border border-[#2D364A] text-cyan-200 font-ui-i18n text-[10.5px] rounded flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedType === 'URL' ? (
                  <Check className="w-3.5 h-3.5 text-[#00E676] shrink-0" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{t.presets.qrCopyLink}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyJson}
                className="py-2 px-2 bg-[#14171E] hover:bg-[#202636] border border-[#2D364A] text-slate-200 font-ui-i18n text-[10.5px] rounded flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedType === 'JSON' ? (
                  <Check className="w-3.5 h-3.5 text-[#00E676] shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{t.presets.qrCopyJson}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
