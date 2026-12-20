const QUEUE_KEY = 'ret_offline_mutation_queue';

export function getOfflineQueue() {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function enqueueOfflineMutation(item) {
  if (typeof window === 'undefined') return;
  const list = getOfflineQueue();
  list.push({ ...item, queuedAt: new Date().toISOString() });
  localStorage.setItem(QUEUE_KEY, JSON.stringify(list));
}

export function clearOfflineQueue() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(QUEUE_KEY);
}

export async function flushOfflineQueue(executor) {
  const items = getOfflineQueue();
  if (items.length === 0) return { synced: 0, remaining: 0 };

  const remaining = [];
  let synced = 0;
  for (const item of items) {
    try {
      await executor(item);
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}
