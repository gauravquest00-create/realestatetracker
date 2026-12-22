'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Users, UserCheck, Calendar, PhoneCall, Briefcase,
  MapPin, Handshake, ClipboardCheck, TrendingUp, History, Building2,
  ArrowLeftRight, Settings, ChevronLeft, ChevronRight, LogOut, X, ArchiveRestore, PhoneOutgoing,
} from 'lucide-react';
import { NAV_ITEMS } from '../../constants/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { getInitials } from '../../utils/formatters';
import './Sidebar.css';

const ICON_MAP = {
  LayoutDashboard, Users, UserCheck, Calendar, PhoneCall, Briefcase,
  MapPin, Handshake, ClipboardCheck, TrendingUp, History, Building2,
  ArrowLeftRight, Settings, ArchiveRestore, PhoneOutgoing,
};

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile, badges = {} }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const isCollapsed = collapsed && !mobileOpen;

  return (
    <>
      {mobileOpen && <div className="sidebar-backdrop" onClick={onCloseMobile} />}
      <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <Link href="/dashboard" className="sidebar-brand" onClick={onCloseMobile}>
            <img src="/logo/logo.svg" alt="Real Estate Tracker" />
            {!isCollapsed && (
              <div className="sidebar-brand-text">
                <h2>Real Estate Tracker</h2>
                <span>Plan • Track • Grow</span>
              </div>
            )}
          </Link>
          {mobileOpen ? (
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
            >
              <X size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={onToggleCollapse}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          )}
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.icon] || LayoutDashboard;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const badgeCount = item.badgeKey ? badges[item.badgeKey] || 0 : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-link ${active ? 'active' : ''}`}
                title={isCollapsed ? item.label : undefined}
                onClick={onCloseMobile}
              >
                <Icon size={18} />
                {!isCollapsed && <span>{item.label}</span>}
                {!isCollapsed && badgeCount > 0 && <span className="sidebar-badge">{badgeCount}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{getInitials(user?.name || 'GK')}</div>
            {!isCollapsed && (
              <div className="sidebar-user-meta">
                <strong>{user?.name || 'Consultant'}</strong>
                <small>{user?.roleTitle || 'Real Estate Consultant'}</small>
              </div>
            )}
          </div>
          <button type="button" className="sidebar-logout-btn" onClick={logout} title="Sign Out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>
    </>
  );
}
