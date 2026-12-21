'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, LayoutGrid, List, RotateCcw, Trash2 } from 'lucide-react';
import { prospectApi } from '../../../services/api/prospectApi';
import { useDebounce } from '../../../hooks/useDebounce';
import { useToast } from '../../../contexts/ToastContext';
import DataTable from '../../../components/tables/DataTable';
import StatusBadge from '../../../components/common/StatusBadge';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { formatIstDateTime } from '../../../utils/formatters';
import '../prospects/prospects.css';

export default function LostClientsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('gallery');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const debouncedSearch = useDebounce(search, 300);

  const loadLost = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await prospectApi.list({ search: debouncedSearch, lostOnly: 'true', page, limit: 20 });
      setItems(res.data.items || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, showToast]);

  useEffect(() => {
    loadLost(1);
  }, [loadLost]);

  const handleRestore = async (row) => {
    setBusyId(row._id);
    try {
      const res = await prospectApi.restore(row._id);
      showToast(res.message || `${row.name} restored to active Prospects.`, 'success');
      loadLost(pagination.page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget._id);
    try {
      await prospectApi.remove(deleteTarget._id);
      showToast('Lost client record permanently deleted.', 'success');
      setDeleteTarget(null);
      loadLost(pagination.page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    { key: 'prospectId', label: '#', render: (r) => <Link href={`/prospects/${r._id}`} className="table-code">{r.prospectId}</Link> },
    { key: 'name', label: 'Client', render: (r) => <Link href={`/prospects/${r._id}`} style={{ fontWeight: 600 }}>{r.name}</Link> },
    { key: 'phone', label: 'Phone' },
    { key: 'lostReason', label: 'Lost Reason', render: (r) => r.lostReason || '—' },
    { key: 'lostAt', label: 'Moved On', render: (r) => formatIstDateTime(r.lostAt || r.updatedAt) },
    { key: 'previousStatus', label: 'Previous Status', render: (r) => <StatusBadge value={r.previousStatus || 'New'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busyId === r._id}
            onClick={() => handleRestore(r)}
            title="Restore to Active Prospects"
          >
            <RotateCcw size={13} /> Restore
          </button>
          <Link href={`/prospects/${r._id}`} className="icon-action-btn" title="View Details"><Eye size={14} /></Link>
          <button type="button" className="icon-action-btn danger" onClick={() => setDeleteTarget(r)} title="Delete Forever">
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Lost Clients (Recycle Bin)</h1>
          <p>Lost prospects stored safely here — restore any client back into active Prospects anytime.</p>
        </div>
        <Link href="/prospects" className="btn btn-secondary">← Active Prospects</Link>
      </div>

      <div className="card">
        <div className="module-toolbar">
          <input
            className="input toolbar-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lost clients by name, phone, ID, or reason..."
          />
          <div className="view-toggle-group" role="group" aria-label="View mode">
            <button type="button" className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`} onClick={() => setViewMode('table')}>
              <List size={14} /> Table
            </button>
            <button type="button" className={`view-toggle-btn ${viewMode === 'gallery' ? 'active' : ''}`} onClick={() => setViewMode('gallery')}>
              <LayoutGrid size={14} /> Gallery
            </button>
          </div>
        </div>

        {viewMode === 'gallery' ? (
          loading ? (
            <div style={{ padding: 20, color: 'var(--text-muted)' }}>Loading lost clients...</div>
          ) : items.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
              No lost clients in recycle bin.
            </div>
          ) : (
            <div className="crm-gallery-grid">
              {items.map((r) => (
                <div key={r._id} className="crm-gallery-card">
                  <div className="crm-gallery-top">
                    <div style={{ minWidth: 0 }}>
                      <Link href={`/prospects/${r._id}`} className="table-code" style={{ fontSize: 11.5 }}>{r.prospectId}</Link>
                      <div>
                        <Link href={`/prospects/${r._id}`} className="crm-gallery-title">{r.name}</Link>
                      </div>
                    </div>
                    <StatusBadge value="Lost" />
                  </div>
                  <div className="crm-gallery-meta">
                    <div><small>Phone</small><span>{r.phone || '—'}</span></div>
                    <div><small>Prev Status</small><span>{r.previousStatus || 'New'}</span></div>
                    <div><small>Location</small><span>{r.preferredLocation || r.location || '—'}</span></div>
                    <div><small>Moved On</small><span>{formatIstDateTime(r.lostAt || r.updatedAt)}</span></div>
                  </div>
                  {r.lostReason && (
                    <div style={{ fontSize: 12, color: '#991b1b', background: '#fef2f2', padding: '6px 9px', borderRadius: 8 }}>
                      <strong>Reason:</strong> {r.lostReason}
                    </div>
                  )}
                  <div className="crm-gallery-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === r._id}
                      onClick={() => handleRestore(r)}
                    >
                      <RotateCcw size={13} /> Restore to Prospect
                    </button>
                    <div className="table-actions">
                      <Link href={`/prospects/${r._id}`} className="icon-action-btn" title="View Details"><Eye size={14} /></Link>
                      <button type="button" className="icon-action-btn danger" onClick={() => setDeleteTarget(r)} title="Delete Forever">
                        <Trash2 size={14} />
                      </button>
                    </div>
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
            emptyTitle="No lost clients"
            emptyDescription="Any prospect marked as Lost will be moved here so you can recycle them later."
          />
        )}

        <div className="pagination-bar">
          <span>Showing {items.length} of {pagination.total} lost clients</span>
          <div className="pagination-btns">
            <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page <= 1} onClick={() => loadLost(pagination.page - 1)}>Previous</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => loadLost(pagination.page + 1)}>Next</button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Lost Client Permanently"
        message={`This will permanently remove ${deleteTarget?.name || 'this client'} from the database.`}
        confirmLabel="Delete Forever"
        loading={Boolean(busyId)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
