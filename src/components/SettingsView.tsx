import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Globe,
  HardDriveDownload,
  History,
  LogOut,
  Palette,
  Play,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { AppSettings, CustomHapticSound, LangCode, PreSyncRestorePoint, ThemeId } from '../types';
import type { Translations } from '../data/i18n';
import { OFFLINE_PACKS } from '../data/seedData';
import { BUILTIN_HAPTICS, normalizeBase64Audio, playHapticClick } from '../utils/audio';
import { generateId } from '../utils/core';
import { exportRealPackFile } from '../utils/packs';
import { SettingsLocalAiPanel } from './SettingsLocalAiPanel';
import { SettingsGuideBook } from './SettingsGuideBook';

interface SettingsViewProps {
  t: Translations;
  settings: AppSettings;
  restorePoints: PreSyncRestorePoint[];
  canEditSettings: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDownloadPack: (packId: string) => void | Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File, mode: 'merge' | 'replace') => void;
  onCreateRestorePoint: () => void | Promise<void>;
  onRestorePoint: (pointId: string) => void | Promise<void>;
  onDeleteRestorePoint: (pointId: string) => void | Promise<void>;
  onWipeAll: () => void;
  onReturnWelcome: () => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  settings,
  restorePoints,
  canEditSettings,
  onUpdateSettings,
  onDownloadPack,
  onExportJson,
  onImportJson,
  onCreateRestorePoint,
  onRestorePoint,
  onDeleteRestorePoint,
  onWipeAll,
  onReturnWelcome,
  onNotify,
  onHaptic,
}) => {
  const [b64Name, setB64Name] = useState('');
  const [b64Data, setB64Data] = useState('');
  const [wipeStep, setWipeStep] = useState<0 | 1 | 2>(0);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [downloadingPackId, setDownloadingPackId] = useState<string | null>(null);
  const [restoringPointId, setRestoringPointId] = useState<string | null>(null);

  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const jsonFileRef = useRef<HTMLInputElement | null>(null);

  const themes: Array<{ id: ThemeId; label: string; preview: string; accent: string }> = [
    {
      id: 'crystal',
      label: t.settings.themeCrystal,
      preview: 'linear-gradient(135deg, #f5f8fc, #dbeafe)',
      accent: '#0284c7',
    },
    {
      id: 'oled',
      label: t.settings.themeOled,
      preview: 'linear-gradient(135deg, #000000, #0f172a)',
      accent: '#38bdf8',
    },
    {
      id: 'gamer-pink',
      label: t.settings.themePink,
      preview: 'linear-gradient(135deg, #160722, #4a044e)',
      accent: '#f43f8e',
    },
    {
      id: 'gamer-blue',
      label: t.settings.themeBlue,
      preview: 'linear-gradient(135deg, #040d1d, #0c4a6e)',
      accent: '#06b6d4',
    },
  ];

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canEditSettings) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const added: CustomHapticSound = {
          id: generateId('haptic'),
          name: file.name.replace(/\.[^.]+$/, ''),
          dataUrl: reader.result,
          isCustom: true,
        };
        const nextList = [...settings.customHaptics, added];
        onUpdateSettings({ customHaptics: nextList, activeHapticId: added.id });
        playHapticClick(true, added.id, nextList);
        onNotify(
          settings.lang === 'zh'
            ? `已添加音效 "${added.name}"。`
            : settings.lang === 'en'
            ? `Sound "${added.name}" added.`
            : `Sonido "${added.name}" añadido.`
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddBase64 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings) return;
    const uri = normalizeBase64Audio(b64Data);
    if (!uri) {
      onNotify(
        settings.lang === 'zh'
          ? 'Base64 无效，请使用 data:audio/wav;base64,... 或有效 Base64 字符串。'
          : settings.lang === 'en'
          ? 'Invalid Base64. Use data:audio/wav;base64,... or valid raw Base64.'
          : 'Base64 inválido. Usa formato data:audio/wav;base64,... o Base64 válido.'
      );
      return;
    }
    const added: CustomHapticSound = {
      id: generateId('haptic'),
      name: b64Name.trim() || `Custom ${settings.customHaptics.length + 1}`,
      dataUrl: uri,
      isCustom: true,
    };
    const nextList = [...settings.customHaptics, added];
    onUpdateSettings({ customHaptics: nextList, activeHapticId: added.id });
    setB64Name('');
    setB64Data('');
    onNotify(
      settings.lang === 'zh'
        ? `Base64 音效 "${added.name}" 已添加。`
        : settings.lang === 'en'
        ? `Base64 sound "${added.name}" added.`
        : `Sonido Base64 "${added.name}" añadido.`
    );
  };

  const handleJsonPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportJson(file, importMode);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
          {t.settings.title}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
          {t.settings.subtitle}
        </p>
      </div>

      {!canEditSettings && (
        <div
          className="p-4 rounded-2xl border flex items-center gap-3 text-sm bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-200"
          role="alert"
        >
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>{t.settings.adminOnlyWarning}</span>
        </div>
      )}

      {/* 1. Language (i18n) */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Globe className="w-5 h-5 text-sky-500 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-lg">{t.settings.langTitle}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
              {t.settings.langDesc}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              ['en', 'English (EN)', 'Default · Global workspace'],
              ['es', 'Español (ES)', 'Productividad en español'],
              ['zh', '简体中文 (ZH)', '三语离线支持'],
            ] as Array<[LangCode, string, string]>
          ).map(([code, title, sub]) => {
            const active = settings.lang === code;
            return (
              <button
                key={code}
                type="button"
                disabled={!canEditSettings}
                onClick={() => {
                  onHaptic();
                  onUpdateSettings({ lang: code });
                }}
                aria-pressed={active}
                className="p-3.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50"
                style={
                  active
                    ? { background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)' }
                    : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                }
              >
                <p className="text-sm font-bold">{title}</p>
                <p className="text-[11px] opacity-70 mt-0.5">{sub}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. 4 Exclusive Visual Themes */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Palette className="w-5 h-5 text-indigo-500 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-lg">{t.settings.themesTitle}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
              {t.settings.themesDesc}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {themes.map((th) => {
            const active = settings.theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                disabled={!canEditSettings}
                onClick={() => {
                  onHaptic();
                  onUpdateSettings({ theme: th.id });
                }}
                aria-pressed={active}
                data-testid={`theme-btn-${th.id}`}
                className={`rounded-2xl overflow-hidden border-2 text-left transition-transform cursor-pointer disabled:opacity-50 ${
                  active ? 'scale-[1.02]' : 'opacity-85 hover:opacity-100'
                }`}
                style={{
                  borderColor: active ? th.accent : 'var(--vico-border)',
                  background: 'var(--vico-surface-subtle)',
                }}
              >
                <div className="h-16 relative" style={{ background: th.preview }}>
                  <span
                    className="absolute bottom-2 right-2 w-5 h-5 rounded-full border-2 border-white/80"
                    style={{ background: th.accent }}
                  />
                </div>
                <div className="p-3">
                  <p className="text-xs font-bold">{th.label}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Haptic Interface Click Sounds (5 Built-in Base64 + Upload + Custom Base64) */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <Volume2 className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display font-bold text-lg">{t.settings.hapticsTitle}</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
                {t.settings.hapticsDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!canEditSettings}
            role="switch"
            aria-checked={settings.hapticsEnabled}
            onClick={() => onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border disabled:opacity-50 ${
              settings.hapticsEnabled ? 'bg-emerald-600 text-white border-emerald-500' : ''
            }`}
            style={settings.hapticsEnabled ? undefined : { borderColor: 'var(--vico-border)' }}
          >
            {t.settings.hapticsToggle}: {settings.hapticsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {BUILTIN_HAPTICS.map((h) => {
            const active = settings.activeHapticId === h.id;
            return (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                style={
                  active
                    ? { background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)' }
                    : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                }
              >
                <button
                  type="button"
                  disabled={!canEditSettings}
                  onClick={() => {
                    onUpdateSettings({ activeHapticId: h.id });
                    playHapticClick(true, h.id, settings.customHaptics);
                  }}
                  className="text-left font-semibold flex-1 cursor-pointer truncate"
                >
                  {h.name[settings.lang]}
                </button>
                <button
                  type="button"
                  onClick={() => playHapticClick(true, h.id, settings.customHaptics)}
                  aria-label={`Play ${h.name[settings.lang]}`}
                  className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          {settings.customHaptics.map((ch) => {
            const active = settings.activeHapticId === ch.id;
            return (
              <div
                key={ch.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                style={
                  active
                    ? { background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)' }
                    : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                }
              >
                <button
                  type="button"
                  disabled={!canEditSettings}
                  onClick={() => {
                    onUpdateSettings({ activeHapticId: ch.id });
                    playHapticClick(true, ch.id, settings.customHaptics);
                  }}
                  className="text-left font-semibold flex-1 cursor-pointer truncate"
                >
                  {ch.name}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => playHapticClick(true, ch.id, settings.customHaptics)}
                    aria-label={`Play ${ch.name}`}
                    className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                  </button>
                  {canEditSettings && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          customHaptics: settings.customHaptics.filter((x) => x.id !== ch.id),
                          activeHapticId:
                            settings.activeHapticId === ch.id ? 'haptic_glass' : settings.activeHapticId,
                        })
                      }
                      aria-label={`Delete ${ch.name}`}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {canEditSettings && (
          <div className="pt-3 border-t grid grid-cols-1 lg:grid-cols-12 gap-3" style={{ borderColor: 'var(--vico-border)' }}>
            <div className="lg:col-span-4 flex items-center">
              <input
                ref={audioFileRef}
                type="file"
                accept="audio/*"
                onChange={handleUploadAudio}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => audioFileRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-85"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t.settings.uploadAudio}</span>
              </button>
            </div>

            <form onSubmit={handleAddBase64} className="lg:col-span-8 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={b64Name}
                onChange={(e) => setB64Name(e.target.value)}
                placeholder={t.settings.base64NamePlaceholder}
                className="sm:w-36 px-3 py-2 rounded-xl text-xs border"
                style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
              />
              <input
                type="text"
                value={b64Data}
                onChange={(e) => setB64Data(e.target.value)}
                placeholder={t.settings.base64DataPlaceholder}
                className="flex-1 px-3 py-2 rounded-xl text-xs font-mono-code border"
                style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                {t.settings.addBase64Btn}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* 4. Offline Language & Resource Packs (3 Lang + 3 Utility Packs) */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <HardDriveDownload className="w-5 h-5 text-sky-500 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-lg">{t.settings.packsTitle}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
              {t.settings.packsDesc}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {OFFLINE_PACKS.map((pack) => {
            const installed = settings.downloadedPacks.includes(pack.id);
            const verifiedBytes = settings.packSizes?.[pack.id];
            const sizeLabel = verifiedBytes
              ? `${(verifiedBytes / 1024).toFixed(1)} KB`
              : pack.size;
            const isBusy = downloadingPackId === pack.id;
            return (
              <div
                key={pack.id}
                className="p-4 rounded-xl border flex flex-col justify-between gap-3"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold">{pack.title[settings.lang]}</p>
                    <span className="font-mono-code text-[11px] opacity-65 shrink-0 tabular-nums">
                      {sizeLabel}
                    </span>
                  </div>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
                    {pack.desc[settings.lang]}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={installed || !canEditSettings || isBusy}
                    data-testid={`pack-download-${pack.id}`}
                    onClick={async () => {
                      onHaptic();
                      setDownloadingPackId(pack.id);
                      try {
                        await onDownloadPack(pack.id);
                      } finally {
                        setDownloadingPackId(null);
                      }
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:cursor-default ${
                      installed
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                        : ''
                    }`}
                    style={
                      installed
                        ? undefined
                        : { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    }
                  >
                    {installed ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.settings.packCached}</span>
                      </>
                    ) : (
                      <>
                        <Download className={`w-3.5 h-3.5 ${isBusy ? 'animate-bounce' : ''}`} />
                        <span>
                          {isBusy
                            ? settings.lang === 'zh'
                              ? '正在缓存...'
                              : settings.lang === 'es'
                              ? 'Descargando...'
                              : 'Downloading...'
                            : t.settings.downloadPack}
                        </span>
                      </>
                    )}
                  </button>

                  {installed && (
                    <button
                      type="button"
                      onClick={async () => {
                        onHaptic();
                        const bytes = await exportRealPackFile(pack.id);
                        onNotify(
                          settings.lang === 'zh'
                            ? `已导出真实安装包 (${(bytes / 1024).toFixed(1)} KB)`
                            : settings.lang === 'en'
                            ? `Pack exported (${(bytes / 1024).toFixed(1)} KB)`
                            : `Archivo pack descargado (${(bytes / 1024).toFixed(1)} KB)`
                        );
                      }}
                      title={settings.lang === 'zh' ? '导出离线文件' : settings.lang === 'en' ? 'Download .vico-pack.json' : 'Descargar .vico-pack.json'}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-80"
                      style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.json</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4B. Phase 2 Local AI Models Engine (Desktop vs Smartphone / iPad / iPhone) */}
      <SettingsLocalAiPanel
        lang={settings.lang}
        localAi={settings.localAi}
        canEdit={canEditSettings}
        onUpdateLocalAi={(localAi) => onUpdateSettings({ localAi })}
        onNotify={onNotify}
        onHaptic={onHaptic}
      />

      {/* 4C. Holographic Interactive Manual & Guide (with Base64 Paper Page Turn Sound) */}
      <SettingsGuideBook lang={settings.lang} onHaptic={onHaptic} />

      {/* 5. Data Management (JSON Export / Import Merge & Replace / Double-Confirm Wipe) */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-lg">{t.settings.dataTitle}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
              {t.settings.dataDesc}
            </p>
          </div>
        </div>

        <input
          ref={jsonFileRef}
          type="file"
          accept="application/json,.json"
          onChange={handleJsonPick}
          className="hidden"
        />

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              onHaptic();
              onExportJson();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            <Download className="w-4 h-4" />
            <span>{t.settings.exportJson}</span>
          </button>

          {canEditSettings && (
            <>
              <button
                type="button"
                onClick={() => {
                  setImportMode('merge');
                  jsonFileRef.current?.click();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{t.settings.importMerge}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setImportMode('replace');
                  jsonFileRef.current?.click();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{t.settings.importReplace}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  setWipeStep(1);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t.settings.wipeBtn}</span>
              </button>
            </>
          )}
        </div>

        {/* Double-Confirmation Wipe Banner */}
        {wipeStep > 0 && (
          <div className="p-4 rounded-xl border border-rose-500/50 bg-rose-500/10 space-y-3" role="alertdialog">
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-200">
              {wipeStep === 1 ? t.settings.wipeConfirm1 : t.settings.wipeConfirm2}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWipeStep(0)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)' }}
              >
                {t.cancel}
              </button>
              {wipeStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setWipeStep(2)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white cursor-pointer"
                >
                  {settings.lang === 'zh' ? '继续 (1/2)' : settings.lang === 'en' ? 'Continue (1/2)' : 'Continuar (1/2)'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setWipeStep(0);
                    onWipeAll();
                  }}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-rose-700 text-white cursor-pointer"
                >
                  {t.settings.wipeFinalBtn}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Pre-Sync Restore Points (Up to 5 recent snapshots) */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4" data-testid="restore-points-section">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <History className="w-5 h-5 text-sky-500 mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display font-bold text-lg">{t.settings.restoreTitle}</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
                {t.settings.restoreDesc}
              </p>
            </div>
          </div>
          {canEditSettings && (
            <button
              type="button"
              data-testid="create-restore-point-btn"
              onClick={() => {
                onHaptic();
                void onCreateRestorePoint();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <History className="w-3.5 h-3.5" />
              <span>{t.settings.restoreCreateBtn}</span>
            </button>
          )}
        </div>

        {restorePoints.length === 0 ? (
          <p className="text-xs py-4 text-center rounded-xl border border-dashed" style={{ color: 'var(--vico-text-muted)', borderColor: 'var(--vico-border)' }}>
            {t.settings.restoreEmpty}
          </p>
        ) : (
          <div className="space-y-2">
            {restorePoints.slice(0, 5).map((rp) => {
              const reasonLabel =
                rp.reason === 'manual' ? t.settings.restoreReasonManual : t.settings.restoreReasonPreSync;
              const isBusy = restoringPointId === rp.id;
              return (
                <div
                  key={rp.id}
                  data-testid={`restore-point-${rp.id}`}
                  className="p-3.5 rounded-xl border flex items-center justify-between gap-3 flex-wrap"
                  style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold">
                        {new Date(rp.createdAt).toLocaleString()}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-300">
                        {reasonLabel}
                      </span>
                      {rp.accountEmail && (
                        <span className="text-[11px] opacity-70 truncate">{rp.accountEmail}</span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono-code opacity-75 tabular-nums">
                      {rp.counts.notes} {t.nav.notes} · {rp.counts.alarms} {t.nav.alarms} · {rp.counts.reminders} {t.alarms.remindersTab} · {rp.counts.links} Links
                    </p>
                  </div>

                  {canEditSettings && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          onHaptic();
                          setRestoringPointId(rp.id);
                          try {
                            await onRestorePoint(rp.id);
                          } finally {
                            setRestoringPointId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85 disabled:opacity-50"
                        style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
                      >
                        <RotateCcw className={`w-3.5 h-3.5 text-sky-500 ${isBusy ? 'animate-spin' : ''}`} />
                        <span>{t.settings.restoreBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onHaptic();
                          void onDeleteRestorePoint(rp.id);
                        }}
                        aria-label={t.delete}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* JAMKAI & Privacy Policy Card */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ExternalLink className="w-5 h-5 text-sky-500 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-lg">JAMKAI & Privacy Policy</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
              Commercial brand credits and corporate registration information
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border space-y-2 text-xs sm:text-sm" style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}>
          <p className="font-semibold text-base font-display">JAMKAI</p>
          <p style={{ color: 'var(--vico-text-muted)' }}>
            JAMKAI is the commercial brand of VICO JAMKAI LIMITED, registered in Hong Kong.
          </p>
          <div className="space-y-0.5 pt-1 font-mono-code text-xs opacity-85">
            <p>Unit 2904-05, 29/F, Universal Trade Centre</p>
            <p>3 Arbuthnot Road, Central, Hong Kong</p>
            <p>
              <a href="mailto:contact@jamkai.com" className="text-sky-600 dark:text-sky-400 hover:underline">
                contact@jamkai.com
              </a>
            </p>
          </div>
          <div className="pt-2">
            <a
              href="https://jamkai.com/cookies-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
            >
              <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
              <span>Cookies & Privacy Policy (jamkai.com)</span>
            </a>
          </div>
        </div>
      </section>

      {/* 6. Account / Return to Welcome Screen */}
      <section className="vico-glass rounded-2xl p-5 sm:p-6 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-display font-bold text-base">{t.settings.accountTitle}</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
            {settings.auth.displayName} · {settings.auth.email} ({settings.auth.mode.toUpperCase()})
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            onReturnWelcome();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer hover:opacity-85"
          style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
        >
          <LogOut className="w-4 h-4" />
          <span>{t.settings.switchAccount}</span>
        </button>
      </section>
    </div>
  );
};
