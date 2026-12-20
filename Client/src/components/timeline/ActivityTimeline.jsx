'use client';

import { formatIstDateTime } from '../../utils/formatters';
import './ActivityTimeline.css';

export default function ActivityTimeline({ items = [] }) {
  if (items.length === 0) {
    return <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No activity history recorded yet.</p>;
  }

  return (
    <ul className="timeline-list">
      {items.map((act) => {
        const dotCls = act.eventType?.includes('CONVERTED') || act.eventType?.includes('DEAL')
          ? 'green'
          : act.eventType?.includes('MEETING') || act.eventType?.includes('VISIT')
          ? 'purple'
          : '';
        return (
          <li key={act._id || `${act.entityId}_${act.occurredAt}`} className="timeline-item">
            <span className={`timeline-dot ${dotCls}`} />
            <div className="timeline-title">{act.title}</div>
            <div className="timeline-time">{act.formattedTimestamp || formatIstDateTime(act.occurredAt)}</div>
            {act.description && <div className="timeline-desc">{act.description}</div>}
          </li>
        );
      })}
    </ul>
  );
}
