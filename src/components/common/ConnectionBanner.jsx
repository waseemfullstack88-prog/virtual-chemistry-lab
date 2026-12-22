import { useEffect, useState } from 'react';

export default function ConnectionBanner() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showSynced, setShowSynced] = useState(false);

  useEffect(() => {
    const onOffline = () => {
      setIsOffline(true);
      setShowSynced(false);
    };
    const onOnline = () => {
      setIsOffline(false);
      setShowSynced(true);
      setTimeout(() => setShowSynced(false), 2200);
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!isOffline && !showSynced) return null;

  return (
    <div
      className={`w-full text-center text-xs py-2 border-b ${
        isOffline
          ? 'bg-amber-500/15 text-amber-200 border-amber-400/25'
          : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/25'
      }`}
    >
      {isOffline
        ? '📡 You are offline — changes will sync when reconnected'
        : '✅ Synced successfully'}
    </div>
  );
}
