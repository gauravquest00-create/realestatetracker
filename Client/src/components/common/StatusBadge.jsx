'use client';

import './StatusBadge.css';

const CLASS_MAP = {
  hot: 'badge-hot',
  overdue: 'badge-overdue',
  lost: 'badge-lost',
  cancelled: 'badge-cancelled',
  'not interested': 'badge-red',
  warm: 'badge-warm',
  pending: 'badge-pending',
  rescheduled: 'badge-rescheduled',
  'in progress': 'badge-amber',
  partial: 'badge-amber',
  cold: 'badge-cold',
  new: 'badge-new',
  scheduled: 'badge-scheduled',
  planned: 'badge-planned',
  contacted: 'badge-blue',
  won: 'badge-won',
  completed: 'badge-completed',
  confirmed: 'badge-confirmed',
  active: 'badge-active',
  'active lead': 'badge-active',
  converted: 'badge-converted',
  interested: 'badge-green',
  submitted: 'badge-submitted',
  received: 'badge-received',
  negotiation: 'badge-purple',
  'site visit': 'badge-purple',
  booked: 'badge-green',
  published: 'badge-green',
  finalized: 'badge-green',
  'pending publish': 'badge-amber',
  'review day': 'badge-blue',
  'follow-up': 'badge-amber',
  'call back': 'badge-blue',
  busy: 'badge-amber',
  'switch off / unreachable': 'badge-red',
  'no response': 'badge-neutral',
  'visit scheduled': 'badge-purple',
  'meeting scheduled': 'badge-purple',
};

export default function StatusBadge({ value }) {
  const label = value || '—';
  const cls = CLASS_MAP[String(label).toLowerCase()] || 'badge-neutral';
  return <span className={`status-badge ${cls}`}>{label}</span>;
}
