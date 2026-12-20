'use client';
import './LoadingSkeleton.css';

export default function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="skeleton-wrap">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton-line" style={{ width: `${100 - (i % 3) * 14}%` }} />
      ))}
    </div>
  );
}
