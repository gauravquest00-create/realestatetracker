'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CalendarDays, Menu, Moon, Search, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { formatIstDate } from '../../utils/formatters';
import NotificationPanel from '../notifications/NotificationPanel';
import './Topbar.css';

export default function Topbar({ onOpenMobile, notifications = [], unreadCount = 0, onRefreshNotifications, isOnline, pendingCount }) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    router.push(`/prospects?search=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="topbar-menu-btn" onClick={onOpenMobile} aria-label="Open menu">
          <Menu size={18} />
        </button>
        <form className="topbar-search" onSubmit={handleSearch}>
          <Search size={16} className="topbar-search-icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clients, projects, or activities..."
          />
          <span className="topbar-kbd">Ctrl + K</span>
        </form>
      </div>

      <div className="topbar-right">
        {!isOnline && (
          <span className="topbar-offline-pill">
            Offline{pendingCount > 0 ? ` (${pendingCount} queued)` : ''}
          </span>
        )}

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="topbar-icon-btn"
            onClick={() => setShowNotif((s) => !s)}
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="topbar-notif-dot">{unreadCount}</span>}
          </button>
          {showNotif && (
            <NotificationPanel
              notifications={notifications}
              onClose={() => setShowNotif(false)}
              onUpdated={onRefreshNotifications}
            />
          )}
        </div>

        <button type="button" className="topbar-icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="topbar-date-pill">
          <CalendarDays size={15} />
          <span>{formatIstDate(new Date())}</span>
        </div>
      </div>
    </header>
  );
}
