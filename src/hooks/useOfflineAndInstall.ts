import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const OFFLINE_SAVED_KEY = 'roubuddy_offline_saved_at';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function useOfflineAndInstall() {
  const isOnline = useOnlineStatus();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [swSupported, setSwSupported] = useState(false);
  const [offlineCaching, setOfflineCaching] = useState(false);
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(OFFLINE_SAVED_KEY);
    } catch {
      return null;
    }
  });
  const [offlineError, setOfflineError] = useState<string | null>(null);

  useEffect(() => {
    setSwSupported(typeof navigator !== 'undefined' && 'serviceWorker' in navigator);

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const installApp = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const cacheForOffline = useCallback(async () => {
    setOfflineError(null);
    if (!('serviceWorker' in navigator)) {
      setOfflineError('Offline caching is not supported in this browser.');
      return false;
    }
    setOfflineCaching(true);
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      const activeWorker = reg.active || reg.waiting || reg.installing;
      const urls = performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((u) => {
          try {
            const parsed = new URL(u);
            return parsed.origin === window.location.origin && !parsed.pathname.startsWith('/api/');
          } catch {
            return false;
          }
        })
        .slice(0, 80);

      if (activeWorker) {
        const result = await new Promise<boolean>((resolve) => {
          const channel = new MessageChannel();
          const timer = window.setTimeout(() => resolve(true), 4000);
          channel.port1.onmessage = (evt) => {
            window.clearTimeout(timer);
            resolve(Boolean(evt.data?.ok));
          };
          activeWorker.postMessage({ type: 'PRECACHE_NOW', urls }, [channel.port2]);
        });
        if (!result) {
          throw new Error('Could not complete offline caching.');
        }
      }

      const stamp = new Date().toISOString();
      setOfflineSavedAt(stamp);
      try {
        localStorage.setItem(OFFLINE_SAVED_KEY, stamp);
      } catch {
        // Ignore storage quota errors
      }
      return true;
    } catch {
      setOfflineError('Could not save offline files right now. Please try again while online.');
      return false;
    } finally {
      setOfflineCaching(false);
    }
  }, []);

  return {
    isOnline,
    swSupported,
    offlineCaching,
    offlineSavedAt,
    offlineError,
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    installApp,
    cacheForOffline,
  };
}
