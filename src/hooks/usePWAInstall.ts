import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window !== 'undefined') {
      const early = (window as unknown as { __vicoDeferredInstallPrompt?: BeforeInstallPromptEvent | null })
        .__vicoDeferredInstallPrompt;
      return early || null;
    }
    return null;
  });
  const [isInstalled, setIsInstalled] = useState(false);
  const [alreadyInstalledBrowser, setAlreadyInstalledBrowser] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const nav = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; url?: string }>>;
    };
    if (typeof nav.getInstalledRelatedApps === 'function') {
      nav
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setAlreadyInstalledBrowser(true);
          }
        })
        .catch(() => undefined);
    }

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const early = (window as unknown as { __vicoDeferredInstallPrompt?: BeforeInstallPromptEvent | null })
      .__vicoDeferredInstallPrompt;
    if (early) {
      setDeferredPrompt(early);
    }

    const onReady = () => {
      const captured = (window as unknown as { __vicoDeferredInstallPrompt?: BeforeInstallPromptEvent | null })
        .__vicoDeferredInstallPrompt;
      if (captured) setDeferredPrompt(captured);
    };

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as unknown as { __vicoDeferredInstallPrompt?: BeforeInstallPromptEvent | null })
        .__vicoDeferredInstallPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      (window as unknown as { __vicoDeferredInstallPrompt?: BeforeInstallPromptEvent | null })
        .__vicoDeferredInstallPrompt = null;
      setIsInstalled(true);
      setAlreadyInstalledBrowser(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('vico-install-ready', onReady);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('vico-install-ready', onReady);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const livePrompt =
    deferredPrompt ||
    (typeof window !== 'undefined'
      ? (window as unknown as { __vicoDeferredInstallPrompt?: BeforeInstallPromptEvent | null })
          .__vicoDeferredInstallPrompt || null
      : null);

  const install = async (): Promise<'accepted' | 'dismissed' | 'manual'> => {
    if (!livePrompt) return 'manual';
    await livePrompt.prompt();
    const { outcome } = await livePrompt.userChoice;
    if (outcome === 'accepted') {
      (window as unknown as { __vicoDeferredInstallPrompt?: BeforeInstallPromptEvent | null })
        .__vicoDeferredInstallPrompt = null;
      setIsInstalled(true);
      setAlreadyInstalledBrowser(true);
      setDeferredPrompt(null);
    }
    return outcome;
  };

  return {
    isInstallable: Boolean(livePrompt),
    isInstalled,
    alreadyInstalledBrowser,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}
