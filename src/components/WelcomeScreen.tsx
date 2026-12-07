import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Download,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import type { AuthSession, LangCode } from '../types';
import type { Translations } from '../data/i18n';
import { BANNER_PRESETS } from '../data/seedData';
import { getSublemaText, SUBLEMAS } from '../data/sublemas';
import { VicoLogo } from './VicoLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface WelcomeScreenProps {
  t: Translations;
  lang: LangCode;
  sublemaIndex: number;
  onShuffleSublema: () => void;
  onChangeLang: (lang: LangCode) => void;
  onEnter: (session: AuthSession) => void;
  onHaptic: () => void;
}

const GREETINGS = [
  { lang: 'es' as const, line: 'Bienvenido a VICO DAILY' },
  { lang: 'en' as const, line: 'Welcome to VICO DAILY' },
  { lang: 'zh' as const, line: '欢迎使用 VICO DAILY' },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  t,
  lang,
  sublemaIndex,
  onShuffleSublema,
  onChangeLang,
  onEnter,
  onHaptic,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [activeGreetIdx, setActiveGreetIdx] = useState(0);
  const [oauthProvider, setOauthProvider] = useState<'google' | 'microsoft' | null>(null);
  const [clientId, setClientId] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveGreetIdx((i) => (i + 1) % GREETINGS.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, []);

  const currentGreeting = GREETINGS[activeGreetIdx];
  const sublema = getSublemaText(sublemaIndex, lang);

  const handleInstall = async () => {
    onHaptic();
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'manual') setShowIosGuide(true);
    } else {
      setShowIosGuide(true);
    }
  };

  const handleOAuthConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthProvider) return;
    onHaptic();
    const fallbackEmail =
      oauthProvider === 'google' ? 'usuario@gmail.com' : 'usuario@outlook.com';
    const cleanEmail = emailInput.trim() || fallbackEmail;
    onEnter({
      mode: oauthProvider,
      displayName: cleanEmail.split('@')[0],
      email: cleanEmail,
      syncedAt: Date.now(),
      googleClientId: oauthProvider === 'google' ? clientId.trim() || undefined : undefined,
      microsoftClientId: oauthProvider === 'microsoft' ? clientId.trim() || undefined : undefined,
    });
  };

  return (
    <div className="min-h-screen safe-top safe-bottom relative flex flex-col justify-between overflow-hidden">
      {/* Subtle full-bleed crystalline architectural backdrop */}
      <img
        src={BANNER_PRESETS.crystal}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35 dark:opacity-15"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 28%, transparent 0%, var(--vico-bg) 78%)',
        }}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <VicoLogo size={32} />
          <span className="font-display font-bold text-base tracking-tight">VICO DAILY</span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex p-0.5 rounded-xl border text-xs"
            style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
          >
            {(['es', 'en', 'zh'] as const).map((lc) => (
              <button
                key={lc}
                type="button"
                onClick={() => {
                  onHaptic();
                  onChangeLang(lc);
                }}
                className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                style={
                  lang === lc
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                {lc === 'zh' ? '中文' : lc.toUpperCase()}
              </button>
            ))}
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isIOS ? t.installIOS : t.installApp}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Centered Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-xl text-center space-y-6">
          {/* Animated Logo */}
          <div className="inline-flex items-center justify-center animate-blur-reveal">
            <div className="p-2.5 rounded-[28px] vico-glass-strong shadow-2xl">
              <VicoLogo size={76} />
            </div>
          </div>

          {/* Transitional + Simultaneous Trilingual Welcome Reveal */}
          <div className="space-y-2.5">
            <h1
              key={currentGreeting.lang}
              className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight animate-blur-reveal"
            >
              {currentGreeting.line}
            </h1>

            {/* Simultaneous quiet trilingual lockup */}
            <p className="text-xs sm:text-sm font-medium tracking-wide" style={{ color: 'var(--vico-text-muted)' }}>
              <span className={activeGreetIdx === 0 ? 'font-bold text-sky-600 dark:text-sky-400' : 'opacity-65'}>
                Español
              </span>
              <span aria-hidden="true" className="mx-2 opacity-35">·</span>
              <span className={activeGreetIdx === 1 ? 'font-bold text-sky-600 dark:text-sky-400' : 'opacity-65'}>
                English
              </span>
              <span aria-hidden="true" className="mx-2 opacity-35">·</span>
              <span className={activeGreetIdx === 2 ? 'font-bold text-sky-600 dark:text-sky-400' : 'opacity-65'}>
                简体中文
              </span>
            </p>
          </div>

          {/* Main Motto + Dynamic 1-of-100 Sublema */}
          <div className="space-y-2 max-w-lg mx-auto">
            <p className="text-base sm:text-lg font-semibold leading-snug text-balance">
              {t.mainMotto}
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <p
                key={`${sublemaIndex}_${lang}`}
                data-testid="welcome-sublema"
                className="text-sm italic animate-blur-reveal"
                style={{ color: 'var(--vico-text-muted)' }}
              >
                “{sublema}”
              </p>
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  onShuffleSublema();
                }}
                title={`${t.welcome.shuffleMotto} (${sublemaIndex + 1}/${SUBLEMAS.length})`}
                aria-label={t.welcome.shuffleMotto}
                className="inline-flex items-center gap-1 text-[11px] font-mono-code opacity-65 hover:opacity-100 cursor-pointer tabular-nums"
              >
                <RefreshCw className="w-3 h-3" />
                <span>#{sublemaIndex + 1}/100</span>
              </button>
            </div>
          </div>

          {/* Central Access Panel (Google / Microsoft / Guest) */}
          <section className="vico-glass-strong rounded-3xl p-5 sm:p-6 space-y-3 text-left shadow-2xl">
            {/* Primary Local-First Guest CTA */}
            <button
              type="button"
              data-testid="welcome-guest-btn"
              onClick={() => {
                onHaptic();
                onEnter({
                  mode: 'guest',
                  displayName:
                    lang === 'zh' ? '本地访客' : lang === 'en' ? 'Local Guest' : 'Invitado Local',
                  email: 'offline@vico.local',
                });
              }}
              className="w-full p-4 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-transform active:scale-[0.99] shadow-lg"
              style={{
                background: 'linear-gradient(135deg, var(--vico-accent), var(--vico-accent-2))',
                color: '#ffffff',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm sm:text-base truncate">
                    {t.welcome.guestBtn}
                  </p>
                  <p className="text-[11px] text-white/85 truncate">{t.welcome.guestSub}</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {/* Google OAuth / Firebase Sync Hook */}
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  setOauthProvider('google');
                  setEmailInput('');
                  setClientId('');
                }}
                className="p-3.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer hover:opacity-90 transition-colors"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.8c2.3-2.1 3.6-5.2 3.6-8.8z" />
                  <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.8-3c-1.1.7-2.5 1.2-4.2 1.2-3.2 0-6-2.2-7-5.1H1.1v3.1C3.1 21.3 7.2 24 12 24z" />
                  <path fill="#FBBC05" d="M5 14.2c-.3-.7-.4-1.5-.4-2.2s.1-1.5.4-2.2V6.7H1.1C.4 8.3 0 10.1 0 12s.4 3.7 1.1 5.3l3.9-3.1z" />
                  <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.2 0 3.1 2.7 1.1 6.7L5 9.8c1-2.9 3.8-5 7-5z" />
                </svg>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold truncate">{t.welcome.googleBtn}</p>
                  <p className="text-[10px] opacity-65 truncate">OAuth / Firebase Sync</p>
                </div>
              </button>

              {/* Microsoft Account MSAL Hook */}
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  setOauthProvider('microsoft');
                  setEmailInput('');
                  setClientId('');
                }}
                className="p-3.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer hover:opacity-90 transition-colors"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
                  <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                  <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                  <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                  <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                </svg>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold truncate">{t.welcome.msBtn}</p>
                  <p className="text-[10px] opacity-65 truncate">MSAL / OAuth Client</p>
                </div>
              </button>
            </div>
          </section>

          <p className="text-xs flex items-center justify-center gap-1.5 opacity-75 text-balance max-w-md mx-auto">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>{t.welcome.privacyFoot}</span>
          </p>
        </div>
      </main>

      <footer className="relative z-10 text-center py-3 text-[11px] opacity-55">
        {t.welcome.subtitle}
      </footer>

      {/* Configurable Google / Microsoft OAuth Hook Modal */}
      {oauthProvider && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handleOAuthConfirm} className="vico-glass-strong w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-lg">
                  {oauthProvider === 'google' ? 'Google OAuth / Firebase Sync' : 'Microsoft Account (MSAL)'}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.welcome.oauthConfigTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOauthProvider(null)}
                aria-label={t.close}
                className="cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
              {t.welcome.oauthConfigDesc}
            </p>

            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder={oauthProvider === 'google' ? 'nombre@gmail.com' : 'nombre@outlook.com'}
              className="w-full px-3 py-2 rounded-xl text-sm border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            />
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder={
                oauthProvider === 'google'
                  ? 'Opcional: Google OAuth Client ID'
                  : 'Opcional: Azure AD / MSAL Client ID'
              }
              className="w-full px-3 py-2 rounded-xl text-xs font-mono-code border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOauthProvider(null)}
                className="px-4 py-2 rounded-xl text-sm border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)' }}
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                {t.welcome.continueLocalSync}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* iOS / Manual PWA Install Guide Modal */}
      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="vico-glass-strong w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">{t.installModalTitle}</h2>
              <button type="button" onClick={() => setShowIosGuide(false)} aria-label={t.close} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm" style={{ color: 'var(--vico-text-muted)' }}>
              {t.installModalDesc}
            </p>
            <ol className="space-y-2 text-sm border-y py-3" style={{ borderColor: 'var(--vico-border)' }}>
              <li>{t.installStep1}</li>
              <li>{t.installStep2}</li>
              <li>{t.installStep3}</li>
            </ol>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
