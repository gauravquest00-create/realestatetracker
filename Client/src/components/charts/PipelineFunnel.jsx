'use client';

import Link from 'next/link';
import './PipelineFunnel.css';

export default function PipelineFunnel({ pipeline = {} }) {
  const stages = [
    { key: 'prospects', label: 'Prospects', val: pipeline.prospects || 0, cls: 'stage-prospects', href: '/prospects' },
    { key: 'leads', label: 'Leads', val: pipeline.leads || 0, cls: 'stage-leads', href: '/leads' },
    { key: 'meetings', label: 'Meetings', val: pipeline.meetings || 0, cls: 'stage-meetings', href: '/meetings' },
    { key: 'siteVisits', label: 'Site Visits', val: pipeline.siteVisits || 0, cls: 'stage-visits', href: '/site-visits' },
    { key: 'deals', label: 'Deals', val: pipeline.deals || 0, cls: 'stage-deals', href: '/deals' },
  ];

  return (
    <div className="funnel-grid">
      {stages.map((s) => (
        <Link key={s.key} href={s.href} className={`funnel-stage ${s.cls}`} title={`Open ${s.label}`}>
          <strong>{s.val}</strong>
          <span>{s.label}</span>
        </Link>
      ))}
    </div>
  );
}
