'use client';

import './DonutScore.css';

export default function DonutScore({ score = 0, label = 'Overall Score', delta = 0 }) {
  const safeScore = Math.min(100, Math.max(0, Number(score) || 0));
  const r = 54;
  const c = 2 * Math.PI * r;
  const offset = c - (safeScore / 100) * c;

  return (
    <div className="donut-wrap">
      <div className="donut-svg-box">
        <svg viewBox="0 0 136 136" width="136" height="136">
          <circle cx="68" cy="68" r={r} fill="none" stroke="var(--border-light)" strokeWidth="12" />
          <circle
            cx="68"
            cy="68"
            r={r}
            fill="none"
            stroke="#16a34a"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            transform="rotate(-90 68 68)"
          />
        </svg>
        <div className="donut-center">
          <strong>{safeScore}%</strong>
          <span>{label}</span>
        </div>
      </div>
      <span className={`donut-delta ${delta < 0 ? 'negative' : ''}`}>
        {delta >= 0 ? `↑ +${delta}% vs last week` : `↓ ${delta}% vs last week`}
      </span>
    </div>
  );
}
