import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

// Capture beforeinstallprompt globally before React mounts so Chrome/Android install is never missed
declare global {
  interface Window {
    __vicoDeferredInstallPrompt?: Event | null;
  }
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__vicoDeferredInstallPrompt = e;
  window.dispatchEvent(new Event('vico-install-ready'));
});

window.addEventListener('appinstalled', () => {
  window.__vicoDeferredInstallPrompt = null;
});

// Register VICO DAILY Service Worker (Cache-First assets + Stale-While-Revalidate feeds)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => reg.update().catch(() => undefined))
      .catch(() => {
        // Gracefully ignore in environments restricting SW registration
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
