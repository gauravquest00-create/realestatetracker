'use client';

import './TrendChart.css';

export default function TrendChart({ data = [] }) {
  const days = data.length > 0
    ? data
    : [
        { weekday: 'Tue', prospects: 0, leads: 0 },
        { weekday: 'Wed', prospects: 0, leads: 0 },
        { weekday: 'Thu', prospects: 0, leads: 0 },
        { weekday: 'Fri', prospects: 0, leads: 0 },
        { weekday: 'Sat', prospects: 0, leads: 0 },
        { weekday: 'Sun', prospects: 0, leads: 0 },
      ];

  const maxVal = Math.max(8, ...days.map((d) => Math.max(d.prospects || 0, d.leads || 0)));
  const w = 360;
  const h = 165;
  const padX = 28;
  const padY = 20;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2 - 14;

  const getX = (i) => padX + (days.length > 1 ? (i / (days.length - 1)) * plotW : plotW / 2);
  const getY = (v) => padY + plotH - ((v || 0) / maxVal) * plotH;

  const prospectPts = days.map((d, i) => `${getX(i)},${getY(d.prospects)}`).join(' ');
  const leadPts = days.map((d, i) => `${getX(i)},${getY(d.leads)}`).join(' ');
  const areaPts = `${padX},${padY + plotH} ${prospectPts} ${getX(days.length - 1)},${padY + plotH}`;

  return (
    <div className="trend-chart-box">
      <div className="trend-legend">
        <span><i className="trend-dot" style={{ background: '#2563eb' }} />Prospects</span>
        <span><i className="trend-dot" style={{ background: '#8b5cf6' }} />Leads</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="trend-svg">
        <defs>
          <linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = padY + plotH * (1 - ratio);
          return (
            <g key={idx}>
              <line x1={padX} y1={y} x2={w - padX} y2={y} stroke="var(--border-light)" strokeDasharray="3 3" />
              <text x="4" y={y + 4} fontSize="10" fill="var(--text-muted)">{Math.round(maxVal * ratio)}</text>
            </g>
          );
        })}
        <polygon points={areaPts} fill="url(#trendArea)" />
        <polyline fill="none" stroke="#2563eb" strokeWidth="2.5" points={prospectPts} />
        <polyline fill="none" stroke="#8b5cf6" strokeWidth="2.2" points={leadPts} />
        {days.map((d, i) => (
          <g key={d.dateKey || i}>
            <circle cx={getX(i)} cy={getY(d.prospects)} r="4" fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
            <circle cx={getX(i)} cy={getY(d.leads)} r="3.5" fill="#8b5cf6" stroke="#fff" strokeWidth="1.5" />
            <text x={getX(i)} y={h - 4} textAnchor="middle" fontSize="10.5" fill="var(--text-muted)">
              {d.weekday}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
