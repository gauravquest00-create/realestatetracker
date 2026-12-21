'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, LayoutGrid, List } from 'lucide-react';
import { leadApi } from '../../../services/api/leadApi';
import { useDebounce } from '../../../hooks/useDebounce';
import { useToast } from '../../../contexts/ToastContext';
import { LEAD_STATUSES } from '../../../constants/options';
import DataTable from '../../../components/tables/DataTable';
import StatusBadge from '../../../components/common/StatusBadge';
import { formatIstDateTime } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './leads.css';

export default function LeadsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [tabCounts, setTabCounts] = useState({ All: 0, Hot: 0, Warm: 0, Cold: 0 });
  const [leadType, setLeadType] = useState('All');
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table');
  const [loading, setLoading] = useState(true);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('ret_leads_view');
      if (saved === 'table' || saved === 'gallery') setViewMode(saved);
    } catch {}
  }, []);

  const changeViewMode = (mode) => {
    setViewMode(mode);
    try { window.localStorage.setItem('ret_leads_view', mode); } catch {}
  };

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await leadApi.list({ leadType, status, search: debouncedSearch });
      setItems(res.data.items || []);
      setTabCounts(res.data.tabCounts || { All: 0, Hot: 0, Warm: 0, Cold: 0 });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [leadType, status, debouncedSearch, showToast]);

  useEffect(() => { loadLeads(); }, [loadLeads]);

  const columns = [
    { key: 'leadId', label: '#', render: (r) => <Link href={`/leads/${r._id}`} className="table-code">{r.leadId}</Link> },
    { key: 'name', label: 'Name', render: (r) => <Link href={`/leads/${r._id}`} style={{ fontWeight: 600 }}>{r.name}</Link> },
    { key: 'prospectId', label: 'Converted From', render: (r) => <span className="table-code">{r.prospectId}</span> },
    { key: 'convertedAt', label: 'Since', render: (r) => formatIstDateTime(r.convertedAt) },
    { key: 'budget', label: 'Budget' },
    { key: 'leadType', label: 'Priority', render: (r) => <StatusBadge value={r.leadType} /> },
    { key: 'status', label: 'Stage', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <Link href={`/leads/${r._id}`} className="icon-action-btn" title="Open Lead Workspace">
          <Eye size={14} />
        </Link>
      ),
    },
  ];

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Leads</h1>
          <p>Track and nurture qualified leads with inherited prospect lifecycle history.</p>
        </div>
        <Link href="/prospects" className="btn btn-primary">Convert from Prospects</Link>
      </div>

      <div className="card">
        <div className="leads-tabs">
          {['All', 'Hot', 'Warm', 'Cold'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`leads-tab ${leadType === tab ? 'active' : ''}`}
              onClick={() => setLeadType(tab)}
            >
              {tab} ({tabCounts[tab] || 0})
            </button>
          ))}
        </div>

        <div className="module-toolbar">
          <input
            className="input toolbar-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search leads by name, ID, phone, or location..."
          />
          <select className="select toolbar-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All">All Stages</option>
            {LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <div className="view-toggle-group" role="group" aria-label="View mode">
            <button type="button" className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`} onClick={() => changeViewMode('table')}>
              <List size={14} /> Table
            </button>
            <button type="button" className={`view-toggle-btn ${viewMode === 'gallery' ? 'active' : ''}`} onClick={() => changeViewMode('gallery')}>
              <LayoutGrid size={14} /> Gallery
            </button>
          </div>
        </div>

        {viewMode === 'gallery' ? (
          loading ? (
            <div style={{ padding: 20, color: 'var(--text-muted)' }}>Loading leads...</div>
          ) : items.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
              No qualified leads yet. Convert an interested prospect into a lead to start nurturing.
            </div>
          ) : (
            <div className="crm-gallery-grid">
              {items.map((r) => (
                <div key={r._id} className="crm-gallery-card">
                  <div className="crm-gallery-top">
                    <div style={{ minWidth: 0 }}>
                      <Link href={`/leads/${r._id}`} className="table-code" style={{ fontSize: 11.5 }}>{r.leadId} ← {r.prospectId}</Link>
                      <div>
                        <Link href={`/leads/${r._id}`} className="crm-gallery-title">{r.name}</Link>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <StatusBadge value={r.status} />
                      <StatusBadge value={r.leadType} />
                    </div>
                  </div>
                  <div className="crm-gallery-meta">
                    <div><small>Phone</small><span>{r.phone || '—'}</span></div>
                    <div><small>Budget</small><span>{r.budget || '—'}</span></div>
                    <div><small>Location</small><span>{r.preferredLocation || r.location || '—'}</span></div>
                    <div><small>Converted</small><span>{formatIstDateTime(r.convertedAt)}</span></div>
                  </div>
                  <div className="crm-gallery-actions">
                    <Link href={`/leads/${r._id}`} className="btn btn-primary btn-sm">
                      <Eye size={13} /> Open Workspace
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <DataTable
            columns={columns}
            rows={items}
            loading={loading}
            emptyTitle="No qualified leads yet"
            emptyDescription="Convert an interested prospect into a lead to start nurturing."
          />
        )}
      </div>
    </div>
  );
}
