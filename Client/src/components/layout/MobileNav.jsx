'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  ClipboardCheck,
  FileText,
  Handshake,
  History,
  LayoutDashboard,
  MapPin,
  MessageSquarePlus,
  PhoneCall,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import './MobileNav.css';

const DEFAULT_ITEMS = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Prospects', href: '/prospects', icon: Users },
  { label: 'Leads', href: '/leads', icon: UserCheck },
  { label: 'Follow-ups', href: '/follow-ups', icon: PhoneCall },
  { label: 'Tracker', href: '/daily-tracker', icon: ClipboardCheck },
];

const PIPELINE_ITEMS = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Leads', href: '/leads', icon: UserCheck },
  { label: 'Follow-ups', href: '/follow-ups', icon: PhoneCall },
  { label: 'Meetings', href: '/meetings', icon: Video },
  { label: 'Visits', href: '/site-visits', icon: MapPin },
];

const PROSPECTS_ITEMS = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Prospects', href: '/prospects', icon: Users },
  { label: 'Follow-ups', href: '/follow-ups', icon: PhoneCall },
  { label: 'Meetings', href: '/meetings', icon: Video },
  { label: 'Visits', href: '/site-visits', icon: MapPin },
];

export default function MobileNav() {
  const pathname = usePathname() || '/dashboard';

  // 1. Lead Details Page (/leads/[id]) -> Lead-specific action bar
  if (/^\/leads\/[^/]+$/.test(pathname)) {
    const fire = (detail) => window.dispatchEvent(new CustomEvent('ret:lead-action', { detail }));
    const leadActions = [
      { label: 'Overview', icon: FileText, onClick: () => fire('overview') },
      { label: 'Follow-up', icon: PhoneCall, onClick: () => fire('followup') },
      { label: 'Meeting', icon: CalendarClock, onClick: () => fire('meeting') },
      { label: 'Site Visit', icon: MapPin, onClick: () => fire('sitevisit') },
      { label: 'Deal', icon: Handshake, onClick: () => fire('deal') },
    ];
    return (
      <nav className="mobile-bottom-nav context-mode" aria-label="Lead quick actions">
        {leadActions.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.label} type="button" className="mobile-nav-item" onClick={item.onClick}>
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    );
  }

  // 2. Prospect Details Page (/prospects/[id]) -> Prospect-specific action bar
  if (/^\/prospects\/[^/]+$/.test(pathname)) {
    const fire = (detail) => window.dispatchEvent(new CustomEvent('ret:prospect-action', { detail }));
    return (
      <nav className="mobile-bottom-nav context-mode" aria-label="Prospect quick actions">
        <Link href="/prospects" className="mobile-nav-item">
          <ArrowLeft size={18} />
          <span>Prospects</span>
        </Link>
        <button type="button" className="mobile-nav-item" onClick={() => fire('info')}>
          <FileText size={18} />
          <span>Info</span>
        </button>
        <button type="button" className="mobile-nav-item" onClick={() => fire('timeline')}>
          <History size={18} />
          <span>Timeline</span>
        </button>
        <button type="button" className="mobile-nav-item" onClick={() => fire('note')}>
          <MessageSquarePlus size={18} />
          <span>Add Note</span>
        </button>
        <button type="button" className="mobile-nav-item primary-action" onClick={() => fire('convert')}>
          <UserCheck size={18} />
          <span>Convert</span>
        </button>
      </nav>
    );
  }

  // 3. Prospects List Page -> Prospects + Follow-ups / Meetings / Site Visits
  let items = DEFAULT_ITEMS;
  if (pathname === '/prospects') {
    items = PROSPECTS_ITEMS;
  } else if (
    pathname === '/leads' ||
    pathname.startsWith('/follow-ups') ||
    pathname.startsWith('/meetings') ||
    pathname.startsWith('/site-visits') ||
    pathname.startsWith('/deals')
  ) {
    items = PIPELINE_ITEMS;
  }

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} className={`mobile-nav-item ${active ? 'active' : ''}`}>
            <Icon size={18} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
