'use client';

import Link from 'next/link';
import './KpiCard.css';

export default function KpiCard({ icon: Icon, label, value, subtext, positive = false, color = 'blue', progressPercent = null, href = '' }) {
  const inner = (
    <div className={`kpi-card tint-${color} ${href ? 'clickable' : ''}`}>
      <div className={`kpi-icon-circle ${color}`}>
        {Icon && <Icon size={20} />}
      </div>
      <div className="kpi-content">
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {subtext && <div className={`kpi-sub ${positive ? 'positive' : ''}`}>{subtext}</div>}
        {progressPercent !== null && (
          <div className="kpi-progress-track">
            <div className="kpi-progress-fill" style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }} />
          </div>
        )}
      </div>
    </div>
  );

  if (href) {
    return <Link href={href} style={{ display: 'block' }}>{inner}</Link>;
  }
  return inner;
}
