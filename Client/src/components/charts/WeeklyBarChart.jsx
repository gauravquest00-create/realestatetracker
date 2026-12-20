'use client';

import './WeeklyBarChart.css';

export default function WeeklyBarChart({ items = [] }) {
  const maxVal = Math.max(10, ...items.map((i) => Math.max(i.prospects || 0, i.leads || 0)));

  return (
    <div className="wbar-wrap">
      {items.map((item, idx) => (
        <div key={item.label || idx} className="wbar-col">
          <div className="wbar-bars">
            <div
              className="wbar-bar prospects"
              style={{ height: `${Math.round(((item.prospects || 0) / maxVal) * 100)}%` }}
              title={`Prospects: ${item.prospects || 0}`}
            />
            <div
              className="wbar-bar leads"
              style={{ height: `${Math.round(((item.leads || 0) / maxVal) * 100)}%` }}
              title={`Leads: ${item.leads || 0}`}
            />
          </div>
          <span className="wbar-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
