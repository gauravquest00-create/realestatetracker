'use client';

import { Inbox } from 'lucide-react';
import './EmptyState.css';

export default function EmptyState({ title = 'No records yet', description = 'Add your first item to get started.', action }) {
  return (
    <div className="empty-state">
      <Inbox size={34} strokeWidth={1.6} />
      <h4>{title}</h4>
      <p>{description}</p>
      {action}
    </div>
  );
}
