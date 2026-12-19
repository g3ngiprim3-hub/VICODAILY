import React, { useState } from 'react';
import {
  Download,
  Moon,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import type { LangCode, ThemeId } from '../types';
import type { Translations } from '../data/i18n';
import type { NewsArticleItem } from '../data/seedData';
import { VicoLogo } from './VicoLogo';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { GlobalSearchBar } from './GlobalSearchBar';
import type { GlobalSearchDataset, GlobalSearchResult } from '../utils/sortAndSearch';

interface TopNavBarProps {
  t: Translations;
  lang: LangCode;
  theme: ThemeId;
  airGap: boolean;
  blockedCount: number;
  news: NewsArticleItem[];
  globalSearchData?: GlobalSearchDataset;
  onSelectSearchResult?: (result: GlobalSearchResult) => void;
  isGoogleSignedIn?: boolean;
  isSyncing?: boolean;
  onSyncNow?: () => void;
  onToggleAirGap: () => void;
  onToggleDarkOled: () => void;
  onChangeLang: (lang: LangCode) => void;
  onRefreshNews: () => void;
  onSelectNews: (article: NewsArticleItem) => void;
  onHaptic: () => void;
  onGoHome: () => void;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  t,
  lang,
  theme,
  airGap,
  blockedCount,
  news,
  globalSearchData,
  onSelectSearchResult,
  isGoogleSignedIn = false,
  isSyncing = false,
  onSyncNow,
  onToggleAirGap,
  onToggleDarkOled,
  onChangeLang,
  onRefreshNews,
  onSelectNews,
  onHaptic,
  onGoHome,
}) => {
  const { isInstallable, isInstalled, alreadyInstalledBrowser, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [refreshSpin, setRefreshSpin] = useState(false);
  const [tickerPaused, setTickerPaused] = useState(false);

  const [instantNotice, setInstantNotice] = useState('');

  const handleInstallClick = async () => {
    onHaptic();
    setInstantNotice(alreadyInstalledBrowser ? t.installAlreadyInstalled : '');
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'manual') setShowInstallModal(true);
    } else {
      setShowInstallModal(true);
    }
  };

  const handleInstantInstallInModal = async () => {
    onHaptic();
    if (alreadyInstalledBrowser) {
      setInstantNotice(t.installAlreadyInstalled);
      return;
    }
    const outcome = await install();
    if (outcome === 'accepted') {
      setShowInstallModal(false);
      setInstantNotice('');
    } else if (outcome === 'manual') {
      setInstantNotice(t.installInstantUnavailable);
    }
  };

  const handleRefreshNews = () => {
    onHaptic();
    setRefreshSpin(true);
    onRefreshNews();
    setTimeout(() => setRefreshSpin(false), 600);
  };

  const isDark = theme !== 'crystal';
  const tickerItems = [...news, ...news]; // seamless loop

  return (
    <>
      <header className="sticky top-0 z-40 safe-top w-full">
        {/* Main Bar */}
        <div
          className="relative z-20 w-full border-b px-2 sm:px-5 h-14 flex items-center justify-between gap-1 sm:gap-4"
          style={{
            background: 'var(--vico-surface-strong)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderColor: 'var(--vico-border)',
          }}
        >
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => {
              onHaptic();
              onGoHome();
            }}
            className="flex items-center gap-1.5 sm:gap-2.5 text-left whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 cursor-pointer"
            aria-label="VICO DAILY"
          >
            <VicoLogo size={26} className="sm:w-8 sm:h-8" />
            <span className="font-display font-bold tracking-tight text-[13px] sm:text-lg" style={{ color: 'var(--vico-text)' }}>
              {t.brand}
            </span>
          </button>

          {/* Air-Gap Privacy Center Control (Explicitly prominent per spec) */}
          <button
            type="button"
            onClick={() => {
              onHaptic();
              onToggleAirGap();
            }}
            title={t.airGapTooltip}
            aria-pressed={airGap}
            data-testid="airgap-toggle"
            className={`flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              airGap
                ? 'bg-emerald-600 text-white border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.45)] hover:bg-emerald-500'
                : 'hover:opacity-90'
            }`}
            style={
              airGap
                ? undefined
                : {
                    background: 'var(--vico-surface-subtle)',
                    color: 'var(--vico-text)',
                    borderColor: 'var(--vico-border)',
                  }
            }
          >
            {airGap ? (
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            ) : (
              <ShieldOff className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 opacity-75" />
            )}
            <span className="hidden md:inline">
              {airGap ? t.airGapOn : t.airGapOff}
            </span>
            <span className="hidden sm:inline md:hidden">
              {airGap
                ? lang === 'zh'
                  ? '已隔离 0%'
                  : lang === 'en'
                  ? 'ISOLATED 0%'
                  : 'AISLADO 0%'
                : t.airGapOff}
            </span>
            <span className="sm:hidden">
              {airGap
                ? lang === 'zh'
                  ? '0% 网络'
                  : lang === 'en'
                  ? '0% Net'
                  : '0% Red'
                : lang === 'zh'
                ? '隔离'
                : lang === 'en'
                ? 'Air-Gap'
                : 'Aislar'}
            </span>
            {airGap && blockedCount > 0 && (
              <span className="font-mono-code text-[10px] sm:text-[11px] bg-black/25 px-1.5 py-0.5 rounded-md tabular-nums">
                {blockedCount}
              </span>
            )}
          </button>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {globalSearchData && onSelectSearchResult && (
              <GlobalSearchBar
                t={t}
                lang={lang}
                data={globalSearchData}
                onSelectResult={onSelectSearchResult}
                onHaptic={onHaptic}
              />
            )}

            {!isOnline && (
              <span
                className="hidden lg:inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap"
                title="Offline"
              >
                <WifiOff className="w-3.5 h-3.5" />
                {lang === 'zh' ? '离线' : lang === 'en' ? 'Offline' : 'Sin red'}
              </span>
            )}

            {/* Quick Language Select */}
            <label className="sr-only" htmlFor="vico-topbar-lang">
              Language
            </label>
            <select
              id="vico-topbar-lang"
              value={lang}
              onChange={(e) => {
                onHaptic();
                onChangeLang(e.target.value as LangCode);
              }}
              aria-label="Language selector"
              className="h-8 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-semibold border cursor-pointer shrink-0"
              style={{
                background: 'var(--vico-surface-subtle)',
                color: 'var(--vico-text)',
                borderColor: 'var(--vico-border)',
              }}
            >
              <option value="es">ES</option>
              <option value="en">EN</option>
              <option value="zh">中文</option>
            </select>

            {/* Quick Dark OLED Toggle */}
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onToggleDarkOled();
              }}
              aria-label={isDark ? 'Switch to Crystal Light theme' : 'Switch to Dark OLED theme'}
              className="h-8 w-7 sm:w-8 rounded-lg flex items-center justify-center border cursor-pointer transition-colors shrink-0 hover:opacity-85"
              style={{
                background: 'var(--vico-surface-subtle)',
                color: 'var(--vico-text)',
                borderColor: 'var(--vico-border)',
              }}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Google Cloud Sync Now ("Sinc") Button beside Dark Mode toggle */}
            {onSyncNow && (
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  onSyncNow();
                }}
                disabled={isSyncing}
                data-testid="topbar-sinc-btn"
                title={isGoogleSignedIn ? 'Sync with active Google account' : t.sincRequiresGoogle}
                className="h-8 px-1.5 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold border flex items-center gap-1 cursor-pointer transition-all shrink-0 hover:opacity-85 disabled:opacity-60"
                style={{
                  background: isGoogleSignedIn ? 'var(--vico-accent-soft)' : 'var(--vico-surface-subtle)',
                  color: isGoogleSignedIn ? 'var(--vico-accent)' : 'var(--vico-text)',
                  borderColor: isGoogleSignedIn ? 'var(--vico-border-strong)' : 'var(--vico-border)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? t.sincSyncing : t.sincBtn}</span>
              </button>
            )}

            {/* Native Install App Button (always visible on mobile & desktop) */}
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                aria-label={isIOS ? t.installIOS : t.installApp}
                title={isIOS ? t.installIOS : t.installApp}
                data-testid="topbar-install-btn"
                className="h-8 w-7 sm:w-auto sm:px-3.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95"
                style={{
                  background: 'var(--vico-accent)',
                  color: 'var(--vico-accent-fg)',
                }}
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{isIOS ? t.installIOS : t.installApp}</span>
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Top News Trend Ticker (English Tech, Science & Medicine) */}
        <div
          className="relative z-10 w-full h-9 border-b flex items-center overflow-hidden"
          style={{
            background: 'var(--vico-surface)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderColor: 'var(--vico-border)',
          }}
        >
          {/* Fixed glowing NEW! reload button on the left */}
          <button
            type="button"
            onClick={handleRefreshNews}
            aria-label="Reload top news trends"
            className="btn-new-pulse z-10 h-full px-3 flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-white shrink-0 cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, var(--vico-accent), var(--vico-accent-2))',
            }}
          >
            <RefreshCw className={`w-3 h-3 ${refreshSpin ? 'animate-spin' : ''}`} />
            <span>{t.newNewsBtn}</span>
          </button>

          {/* Smooth right-to-left scrolling marquee (pausable on hover / touch) */}
          <div
            className="ticker-viewport flex-1 overflow-hidden h-full flex items-center"
            data-paused={tickerPaused ? 'true' : 'false'}
            onTouchStart={() => setTickerPaused(true)}
            onTouchEnd={() => setTimeout(() => setTickerPaused(false), 1800)}
          >
            <div className="ticker-track items-center gap-8 pl-6">
              {tickerItems.map((item, idx) => (
                <button
                  key={`${item.id}_${idx}`}
                  type="button"
                  onClick={() => {
                    onHaptic();
                    onSelectNews(item);
                  }}
                  className="inline-flex items-center gap-2 text-xs whitespace-nowrap shrink-0 cursor-pointer hover:underline transition-opacity"
                  style={{ color: 'var(--vico-text)' }}
                >
                  <span
                    className="w-4 h-4 rounded text-[9px] font-bold text-white inline-flex items-center justify-center shrink-0"
                    style={{ background: item.faviconBg }}
                    aria-hidden="true"
                  >
                    {item.faviconGlyph}
                  </span>
                  <span className="font-semibold opacity-70" style={{ color: 'var(--vico-accent)' }}>
                    {item.category}
                  </span>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span className="font-medium">{item.title}</span>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span className="opacity-60 text-[11px]">{item.source}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Install Modal with Instant Install CTA + Optional Browser Menu Steps */}
      {showInstallModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="vico-glass-strong w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <VicoLogo size={40} />
                <div>
                  <h2 id="install-guide-title" className="font-display font-bold text-lg">
                    {t.installModalTitle}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--vico-text-muted)' }}>
                    PWA · iOS · Android TWA · Windows · macOS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                aria-label={t.close}
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
              {t.installModalDesc}
            </p>

            {/* Primary Instant Install button directly inside pop-up */}
            <button
              type="button"
              data-testid="popup-instant-install-btn"
              onClick={handleInstantInstallInModal}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer shadow-md"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <Download className="w-4 h-4" />
              <span>{t.installInstantBtn}</span>
            </button>

            {instantNotice && (
              <p className="text-xs font-medium text-amber-600 dark:text-amber-300 bg-amber-500/10 px-3 py-2 rounded-lg">
                {instantNotice}
              </p>
            )}

            <div className="border-t border-b py-3 space-y-2" style={{ borderColor: 'var(--vico-border)' }}>
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">
                {t.installOptionalLabel}
              </p>
              <ol className="space-y-1.5 text-xs sm:text-sm" style={{ color: 'var(--vico-text-muted)' }}>
                <li>{t.installStep1}</li>
                <li>{t.installStep2}</li>
                <li>{t.installStep3}</li>
              </ol>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-medium border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)' }}
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
