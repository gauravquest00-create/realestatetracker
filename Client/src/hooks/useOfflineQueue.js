'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../services/api/apiClient';
import { flushOfflineQueue, getOfflineQueue } from '../utils/offlineSync';
import { useToast } from '../contexts/ToastContext';

export function useOfflineQueue() {
  const { showToast } = useToast();
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    setPendingCount(getOfflineQueue().length);

    const syncNow = async () => {
      const res = await flushOfflineQueue((item) =>
        apiRequest(item.path, { method: item.method, body: item.body })
      );
      setPendingCount(res.remaining);
      if (res.synced > 0) {
        showToast(`Synced ${res.synced} offline record(s) to MongoDB Atlas.`, 'success');
      }
    };

    const onOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
      navigator.serviceWorker.addEventListener('message', (e) => {
        if (e.data?.type === 'TRIGGER_OFFLINE_SYNC') syncNow();
      });
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast]);

  return { isOnline, pendingCount };
}
