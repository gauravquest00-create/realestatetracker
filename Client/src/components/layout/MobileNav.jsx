'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Users, UserCheck, PhoneCall, ClipboardCheck } from 'lucide-react';
import './MobileNav.css';

const ITEMS = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Prospects', href: '/prospects', icon: Users },
  { label: 'Leads', href: '/leads', icon: UserCheck },
  { label: 'Follow-ups', href: '/follow-ups', icon: PhoneCall },
  { label: 'Tracker', href: '/daily-tracker', icon: ClipboardCheck },
];

export default function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
      {ITEMS.map((item) => {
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
