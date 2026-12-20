'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRightCircle, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { prospectApi } from '../../../services/api/prospectApi';
import { useDebounce } from '../../../hooks/useDebounce';
import { useToast } from '../../../contexts/ToastContext';
import { BUYING_PURPOSES, PROPERTY_TYPES, PROSPECT_SOURCES, PROSPECT_STATUSES, TEMPERATURES } from '../../../constants/options';
import DataTable from '../../../components/tables/DataTable';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import './prospects.css';

const INITIAL_FORM = {
  name: '', phone: '', email: '', source: 'Website', location: '',
  preferredLocation: '', propertyType: 'Plot', sizeRequirement: '',
  budget: '', buyingPurpose: 'End Use', purchaseTimeline: '',
  temperature: 'Warm', status: 'New', notes: '',
};

export default function ProspectsPage() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [source, setSource] = useState('All');
  const [status, setStatus] = useState('All');
  const debouncedSearch = useDebounce(search, 300);

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [convertTarget, setConvertTarget] = useState(null);
  const [convertReason, setConvertReason] = useState('Verified budget and purchase timeline');
  const [convertType, setConvertType] = useState('Hot');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchProspects = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await prospectApi.list({ search: debouncedSearch, source, status, page, limit: 15 });
      setItems(res.data.items || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, source, status, showToast]);

  useEffect(() => {
    fetchProspects(1);
  }, [fetchProspects]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name || '', phone: row.phone || '', email: row.email || '',
      source: row.source || 'Website', location: row.location || '',
      preferredLocation: row.preferredLocation || '', propertyType: row.propertyType || 'Plot',
      sizeRequirement: row.sizeRequirement || '', budget: row.budget || '',
      buyingPurpose: row.buyingPurpose || 'End Use', purchaseTimeline: row.purchaseTimeline || '',
      temperature: row.temperature || 'Warm', status: row.status || 'New', notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e, allowDuplicate = false) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await prospectApi.update(editing._id, form);
        showToast('Prospect updated successfully.', 'success');
      } else {
        await prospectApi.create({ ...form, allowDuplicate });
        showToast('Prospect added successfully.', 'success');
      }
      setModalOpen(false);
      fetchProspects(pagination.page);
    } catch (err) {
      if (err.status === 409 && window.confirm(`${err.message}

Create anyway?`)) {
        return handleSave(null, true);
      }
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async () => {
    if (!convertTarget) return;
    setSaving(true);
    try {
      const res = await prospectApi.convertToLead(convertTarget._id, {
        leadType: convertType,
        qualificationReason: convertReason,
      });
      showToast(res.message, 'success');
      setConvertTarget(null);
      fetchProspects(pagination.page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await prospectApi.remove(deleteTarget._id);
      showToast('Prospect deleted.', 'success');
      setDeleteTarget(null);
      fetchProspects(pagination.page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'prospectId', label: '#', render: (r) => <Link href={`/prospects/${r._id}`} className="table-code">{r.prospectId}</Link> },
    { key: 'name', label: 'Name', render: (r) => <Link href={`/prospects/${r._id}`} style={{ fontWeight: 600 }}>{r.name}</Link> },
    { key: 'phone', label: 'Phone' },
    { key: 'preferredLocation', label: 'Location', render: (r) => r.preferredLocation || r.location || '—' },
    { key: 'propertyType', label: 'Requirement', render: (r) => `${r.propertyType}${r.sizeRequirement ? ` (${r.sizeRequirement})` : ''}` },
    { key: 'source', label: 'Source', render: (r) => <StatusBadge value={r.source} /> },
    { key: 'temperature', label: 'Priority', render: (r) => <StatusBadge value={r.temperature} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="table-actions">
          <Link href={`/prospects/${r._id}`} className="icon-action-btn" title="View History"><Eye size={14} /></Link>
          <button type="button" className="icon-action-btn" onClick={() => openEdit(r)} title="Edit"><Pencil size={14} /></button>
          {r.status !== 'Converted' && (
            <button type="button" className="icon-action-btn" onClick={() => setConvertTarget(r)} title="Convert to Lead">
              <ArrowRightCircle size={14} />
            </button>
          )}
          {r.status !== 'Converted' && (
            <button type="button" className="icon-action-btn danger" onClick={() => setDeleteTarget(r)} title="Delete">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Prospects</h1>
          <p>Manage all new prospects, requirements, and qualification conversions.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Add Prospect
        </button>
      </div>

      <div className="card">
        <div className="module-toolbar">
          <input
            className="input toolbar-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, location, or ID..."
          />
          <select className="select toolbar-select" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="All">All Sources</option>
            {PROSPECT_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="select toolbar-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All">All Statuses</option>
            {PROSPECT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={items}
          loading={loading}
          emptyTitle="No prospects found"
          emptyDescription="Add your first real estate prospect or import from CSV/Excel."
          emptyAction={<button type="button" className="btn btn-primary" onClick={openCreate}>+ Add Prospect</button>}
        />

        <div className="pagination-bar">
          <span>Showing {items.length} of {pagination.total} prospects</span>
          <div className="pagination-btns">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page <= 1}
              onClick={() => fetchProspects(pagination.page - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchProspects(pagination.page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        wide
        title={editing ? `Edit Prospect ${editing.prospectId}` : 'Add New Prospect'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field">
              <label>Client Name *</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-field">
              <label>Phone Number *</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </div>
            <div className="form-field">
              <label>Email</label>
              <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Source</label>
              <select className="select" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {PROSPECT_SOURCES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Property Type</label>
              <select className="select" value={form.propertyType} onChange={(e) => setForm({ ...form, propertyType: e.target.value })}>
                {PROPERTY_TYPES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Budget Range</label>
              <input className="input" placeholder="e.g. ₹40–50 Lakh" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Preferred Location</label>
              <input className="input" placeholder="e.g. SPR, New Gurugram" value={form.preferredLocation} onChange={(e) => setForm({ ...form, preferredLocation: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Size Requirement</label>
              <input className="input" placeholder="e.g. 120–150 sq yd" value={form.sizeRequirement} onChange={(e) => setForm({ ...form, sizeRequirement: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Buying Purpose</label>
              <select className="select" value={form.buyingPurpose} onChange={(e) => setForm({ ...form, buyingPurpose: e.target.value })}>
                {BUYING_PURPOSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Purchase Timeline</label>
              <input className="input" placeholder="e.g. Immediate / 3 Months" value={form.purchaseTimeline} onChange={(e) => setForm({ ...form, purchaseTimeline: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Priority</label>
              <select className="select" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })}>
                {TEMPERATURES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Status</label>
              <select className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {PROSPECT_STATUSES.filter((s) => s !== 'Converted').map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="form-field">
            <label>Notes</label>
            <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Prospect'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(convertTarget)}
        title={`Convert ${convertTarget?.prospectId || ''} to Qualified Lead`}
        onClose={() => setConvertTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConvertTarget(null)}>Cancel</button>
            <button type="button" className="btn btn-success" onClick={handleConvert} disabled={saving}>
              {saving ? 'Converting...' : 'Confirm Conversion'}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            This preserves <strong>{convertTarget?.prospectId}</strong> permanently, records exact IST conversion timestamp and weekday, and inherits all previous prospect history into the new Lead timeline.
          </p>
          <div className="form-field">
            <label>Lead Priority</label>
            <select className="select" value={convertType} onChange={(e) => setConvertType(e.target.value)}>
              {TEMPERATURES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label>Qualification Reason</label>
            <textarea className="textarea" value={convertReason} onChange={(e) => setConvertReason(e.target.value)} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title="Delete Prospect"
        message={`Remove prospect ${deleteTarget?.name} (${deleteTarget?.prospectId})? Converted prospects cannot be deleted.`}
        confirmLabel="Delete"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
