'use client';

import { useRouter } from 'next/navigation';
import { notificationApi } from '../../services/api/notificationApi';
import './NotificationPanel.css';

export default function NotificationPanel({ notifications = [], onClose, onUpdated }) {
  const router = useRouter();

  const handleOpen = async (n) => {
    if (!n.read) {
      await notificationApi.markRead(n._id).catch(() => {});
      onUpdated?.();
    }
    onClose();
    if (n.link) router.push(n.link);
  };

  const handleMarkAll = async () => {
    await notificationApi.markAllRead().catch(() => {});
    onUpdated?.();
  };

  return (
    <div className="notif-panel">
      <div className="notif-header">
        <strong>Notifications</strong>
        <button type="button" className="notif-mark-all" onClick={handleMarkAll}>Mark all read</button>
      </div>
      <div className="notif-list">
        {notifications.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            You are all caught up.
          </div>
        ) : (
          notifications.map((n) => (
            <div key={n._id} className={`notif-item ${n.read ? '' : 'unread'}`} onClick={() => handleOpen(n)}>
              <h5>{n.title}</h5>
              <p>{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
