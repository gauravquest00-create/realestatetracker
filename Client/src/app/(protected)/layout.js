'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import { notificationApi } from '../../services/api/notificationApi';
import Sidebar from '../../components/layout/Sidebar';
import Topbar from '../../components/layout/Topbar';
import MobileNav from '../../components/layout/MobileNav';
import './protected-layout.css';

export default function ProtectedLayout({ children }) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { isOnline, pendingCount } = useOfflineQueue();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await notificationApi.list();
      setNotifications(res.data.items || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (user) {
      loadNotifications();
    }
  }, [user, loading, router, loadNotifications]);

  if (loading || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-canvas)' }}>
        <p style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Loading workspace...</p>
      </div>
    );
  }

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="app-main">
        <Topbar
          onOpenMobile={() => setMobileOpen(true)}
          notifications={notifications}
          unreadCount={unreadCount}
          onRefreshNotifications={loadNotifications}
          isOnline={isOnline}
          pendingCount={pendingCount}
        />
        <main className="app-content">{children}</main>
      </div>
      <MobileNav />
    </div>
  );
}
