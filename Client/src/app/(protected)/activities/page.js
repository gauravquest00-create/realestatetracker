'use client';

import { useCallback, useEffect, useState } from 'react';
import { activityApi } from '../../../services/api/activityApi';
import ActivityTimeline from '../../../components/timeline/ActivityTimeline';
import LoadingSkeleton from '../../../components/common/LoadingSkeleton';
import '../prospects/prospects.css';
import './activities.css';

export default function ActivitiesPage() {
  const [items, setItems] = useState([]);
  const [entityType, setEntityType] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await activityApi.list({ entityType, search, limit: 50 });
      setItems(res.data.items || []);
    } finally {
      setLoading(false);
    }
  }, [entityType, search]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Activity History</h1>
          <p>Permanent chronological audit log across prospects, leads, site visits, deals, and cron runs.</p>
        </div>
      </div>

      <div className="card">
        <div className="module-toolbar">
          <input className="input toolbar-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by client code (P-001, L-001), event, or keyword..." />
          <select className="select toolbar-select" value={entityType} onChange={(e) => setEntityType(e.target.value)}>
            {['All', 'Prospect', 'Lead', 'FollowUp', 'Meeting', 'SiteVisit', 'Deal', 'DailyReport', 'Import', 'System'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="act-card">
          {loading ? <LoadingSkeleton rows={6} /> : <ActivityTimeline items={items} />}
        </div>
      </div>
    </div>
  );
}
