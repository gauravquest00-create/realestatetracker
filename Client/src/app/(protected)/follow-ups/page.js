'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CalendarClock, CheckCircle2, Eye, Plus, Trash2 } from 'lucide-react';
import { followUpApi } from '../../../services/api/followUpApi';
import { prospectApi } from '../../../services/api/prospectApi';
import { leadApi } from '../../../services/api/leadApi';
import { useToast } from '../../../contexts/ToastContext';
import { FOLLOWUP_STATUSES, FOLLOWUP_TYPES } from '../../../constants/options';
import DataTable from '../../../components/tables/DataTable';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { formatIstDateTime, toLocalDateTimeInput } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './follow-ups.css';

export default function FollowUpsPage() {
  const sp = useSearchParams();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState('all');
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(sp.get('new') === '1');
  const [prospects, setProspects] = useState([]);
  const [leads, setLeads] = useState([]);
  const [form, setForm] = useState({
    entityType: 'Lead', entityRef: '', followUpType: 'Call',
    scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 3600000)), notes: '',
  });

  // Proper Complete Modal (no window.prompt!)
  const [completeTarget, setCompleteTarget] = useState(null);
  const [completeForm, setCompleteForm] = useState({ outcome: '', notes: '' });

  // Proper Reschedule Modal (no window.prompt / window.confirm!)
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({ scheduledAt: '', followUpType: 'Call', notes: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await followUpApi.list({ scope: scope === 'all' ? '' : scope, status, search });
      setItems(res.data.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [scope, status, search, showToast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!createOpen) return;
    Promise.all([prospectApi.list({ limit: 50 }), leadApi.list({ limit: 50 })])
      .then(([pRes, lRes]) => {
        setProspects(pRes.data.items || []);
        setLeads(lRes.data.items || []);
      })
      .catch(() => {});
  }, [createOpen]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await followUpApi.create(form);
      showToast('Follow-up scheduled.', 'success');
      setCreateOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openCompleteModal = (row) => {
    setCompleteTarget(row);
    setCompleteForm({ outcome: row.outcome || '', notes: row.notes || '' });
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await followUpApi.update(completeTarget._id, {
        status: 'Completed',
        outcome: completeForm.outcome,
        notes: completeForm.notes,
      });
      showToast('Follow-up marked completed.', 'success');
      setCompleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openRescheduleModal = (row) => {
    setRescheduleTarget(row);
    setRescheduleForm({
      scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 24 * 3600000)),
      followUpType: row.followUpType || 'Call',
      notes: row.notes || '',
    });
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await followUpApi.update(rescheduleTarget._id, {
        status: 'Rescheduled',
        scheduledAt: rescheduleForm.scheduledAt,
        followUpType: rescheduleForm.followUpType,
        notes: rescheduleForm.notes,
      });
      showToast('Follow-up rescheduled.', 'success');
      setRescheduleTarget(null);
      load();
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
      await followUpApi.remove(deleteTarget._id);
      showToast('Follow-up deleted.', 'success');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const targetOptions = form.entityType === 'Lead' ? leads : prospects;

  const columns = [
    { key: 'followUpId', label: '#', render: (r) => <Link href={`/follow-ups/${r._id}`} className="table-code">{r.followUpId}</Link> },
    {
      key: 'clientName',
      label: 'Client',
      render: (r) => (
        <div>
          <Link href={r.entityType === 'Lead' ? `/leads/${r.entityRef}` : `/prospects/${r.entityRef}`} style={{ fontWeight: 700 }}>
            {r.clientName}
          </Link>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.entityCode} • {r.clientPhone}</div>
        </div>
      ),
    },
    { key: 'followUpType', label: 'Channel' },
    { key: 'scheduledAt', label: 'Date & Time (IST)', render: (r) => formatIstDateTime(r.scheduledAt) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'notes', label: 'Notes / Outcome', render: (r) => r.outcome || r.notes || '—' },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="table-actions">
          <Link href={`/follow-ups/${r._id}`} className="icon-action-btn" title="View Details"><Eye size={14} /></Link>
          {r.status !== 'Completed' && (
            <>
              <button type="button" className="icon-action-btn" onClick={() => openCompleteModal(r)} title="Complete Follow-up">
                <CheckCircle2 size={14} />
              </button>
              <button type="button" className="icon-action-btn" onClick={() => openRescheduleModal(r)} title="Reschedule">
                <CalendarClock size={14} />
              </button>
            </>
          )}
          <button type="button" className="icon-action-btn danger" onClick={() => setDeleteTarget(r)} title="Delete">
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
          <h1>Follow-ups Management</h1>
          <p>Detailed follow-up tracking with structured completion, rescheduling, and individual detail pages.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} /> Add Follow-up
        </button>
      </div>

      <div className="card">
        <div className="module-toolbar">
          <div className="fu-scope-pills">
            {['all', 'upcoming', 'overdue'].map((s) => (
              <button key={s} type="button" className={`fu-pill ${scope === s ? 'active' : ''}`} onClick={() => setScope(s)}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          <input className="input toolbar-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search client, ID, or notes..." />
          <select className="select toolbar-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All">All Statuses</option>
            {FOLLOWUP_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <DataTable columns={columns} rows={items} loading={loading} emptyTitle="No follow-ups scheduled" emptyDescription="Schedule a follow-up for any prospect or lead." />
      </div>

      {/* Create Modal */}
      <Modal open={createOpen} title="Schedule Follow-up" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field">
              <label>Client Type</label>
              <select className="select" value={form.entityType} onChange={(e) => setForm({ ...form, entityType: e.target.value, entityRef: '' })}>
                <option value="Lead">Lead</option>
                <option value="Prospect">Prospect</option>
              </select>
            </div>
            <div className="form-field">
              <label>Select Client *</label>
              <select className="select" value={form.entityRef} onChange={(e) => setForm({ ...form, entityRef: e.target.value })} required>
                <option value="">Choose client...</option>
                {targetOptions.map((c) => (
                  <option key={c._id} value={c._id}>{c.leadId || c.prospectId} — {c.name} ({c.phone})</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Channel</label>
              <select className="select" value={form.followUpType} onChange={(e) => setForm({ ...form, followUpType: e.target.value })}>
                {FOLLOWUP_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Date &amp; Time (IST) *</label>
              <input className="input" type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} required />
            </div>
          </div>
          <div className="form-field">
            <label>Notes</label>
            <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Schedule'}</button>
          </div>
        </form>
      </Modal>

      {/* Proper Complete Modal */}
      <Modal open={Boolean(completeTarget)} title={`Complete Follow-up ${completeTarget?.followUpId || ''}`} onClose={() => setCompleteTarget(null)}>
        <form onSubmit={handleCompleteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field">
            <label>Call / Follow-up Outcome *</label>
            <input className="input" value={completeForm.outcome} onChange={(e) => setCompleteForm({ ...completeForm, outcome: e.target.value })} placeholder="e.g. Client interested, requested brochure" required />
          </div>
          <div className="form-field">
            <label>Detailed Remarks</label>
            <textarea className="textarea" value={completeForm.notes} onChange={(e) => setCompleteForm({ ...completeForm, notes: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCompleteTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-success" disabled={saving}>{saving ? 'Saving...' : 'Mark Completed'}</button>
          </div>
        </form>
      </Modal>

      {/* Proper Reschedule Modal */}
      <Modal open={Boolean(rescheduleTarget)} title={`Reschedule Follow-up ${rescheduleTarget?.followUpId || ''}`} onClose={() => setRescheduleTarget(null)}>
        <form onSubmit={handleRescheduleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field">
              <label>New Date &amp; Time (IST) *</label>
              <input className="input" type="datetime-local" value={rescheduleForm.scheduledAt} onChange={(e) => setRescheduleForm({ ...rescheduleForm, scheduledAt: e.target.value })} required />
            </div>
            <div className="form-field">
              <label>Channel</label>
              <select className="select" value={rescheduleForm.followUpType} onChange={(e) => setRescheduleForm({ ...rescheduleForm, followUpType: e.target.value })}>
                {FOLLOWUP_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="form-field">
            <label>Reschedule Reason / Notes</label>
            <textarea className="textarea" value={rescheduleForm.notes} onChange={(e) => setRescheduleForm({ ...rescheduleForm, notes: e.target.value })} placeholder="Client asked to call back tomorrow evening" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRescheduleTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Updating...' : 'Save New Schedule'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title="Delete Follow-up"
        message={`Delete follow-up ${deleteTarget?.followUpId} for ${deleteTarget?.clientName}?`}
        confirmLabel="Delete"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
