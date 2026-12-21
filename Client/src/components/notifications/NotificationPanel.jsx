'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, X } from 'lucide-react';
import { notificationApi } from '../../services/api/notificationApi';
import { formatIstDateTime } from '../../utils/formatters';
import './NotificationPanel.css';

export default function NotificationPanel({ notifications = [], onClose, onUpdated }) {
  const router = useRouter();
  const [filter, setFilter] = useState('all');

  const unreadList = notifications.filter((n) => !n.read);
  const visible = filter === 'unread' ? unreadList : notifications;

  const handleOpen = async (n) => {
    if (!n.read) {
      await notificationApi.markRead(n._id).catch(() => {});
      onUpdated?.();
    }
    onClose();
    if (n.link) router.push(n.link);
  };

  const handleMarkReadOnly = async (e, n) => {
    e.stopPropagation();
    if (!n.read) {
      await notificationApi.markRead(n._id).catch(() => {});
      onUpdated?.();
    }
  };

  const handleMarkAll = async () => {
    await notificationApi.markAllRead().catch(() => {});
    onUpdated?.();
  };

  return (
    <>
      <div className="notif-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="notif-panel" role="dialog" aria-label="Notifications">
        <div className="notif-header">
          <div className="notif-header-title">
            <Bell size={15} />
            <strong>Notifications</strong>
            {unreadList.length > 0 && <span className="notif-count-badge">{unreadList.length}</span>}
          </div>
          <div className="notif-header-actions">
            {unreadList.length > 0 && (
              <button type="button" className="notif-mark-all" onClick={handleMarkAll}>
                <CheckCheck size={14} /> Mark all read
              </button>
            )}
            <button type="button" className="notif-close-btn" onClick={onClose} aria-label="Close notifications">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="notif-filter-bar">
          <button
            type="button"
            className={`notif-filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            className={`notif-filter-btn ${filter === 'unread' ? 'active' : ''}`}
            onClick={() => setFilter('unread')}
          >
            Unread ({unreadList.length})
          </button>
        </div>

        <div className="notif-list">
          {visible.length === 0 ? (
            <div className="notif-empty">
              {filter === 'unread' ? 'No unread notifications.' : 'You are all caught up.'}
            </div>
          ) : (
            visible.map((n) => (
              <div key={n._id} className={`notif-item ${n.read ? '' : 'unread'}`} onClick={() => handleOpen(n)}>
                <div className="notif-item-top">
                  <span className="notif-item-title-row">
                    {!n.read && <span className="notif-unread-dot" />}
                    <h5>{n.title}</h5>
                  </span>
                  {!n.read && (
                    <button
                      type="button"
                      className="notif-read-pill"
                      onClick={(e) => handleMarkReadOnly(e, n)}
                    >
                      Mark read
                    </button>
                  )}
                </div>
                <p>{n.message}</p>
                {n.createdAt && <small className="notif-time">{formatIstDateTime(n.createdAt)}</small>}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
