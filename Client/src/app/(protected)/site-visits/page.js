'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CalendarClock, CheckCircle2, Eye, Plus, Trash2 } from 'lucide-react';
import { siteVisitApi } from '../../../services/api/siteVisitApi';
import { leadApi } from '../../../services/api/leadApi';
import { useToast } from '../../../contexts/ToastContext';
import { SITE_VISIT_STATUSES } from '../../../constants/options';
import DataTable from '../../../components/tables/DataTable';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { formatIstDateTime, toLocalDateTimeInput } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './site-visits.css';

export default function SiteVisitsPage() {
  const sp = useSearchParams();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('All');

  const [createOpen, setCreateOpen] = useState(sp.get('new') === '1');
  const [form, setForm] = useState({
    entityType: 'Lead', entityRef: '', projectName: '', location: '',
    scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 86400000)), confirmed: false, nextAction: '',
  });

  // Proper Complete & Reschedule Modals (no window.prompt / window.confirm!)
  const [completeTarget, setCompleteTarget] = useState(null);
  const [completeForm, setCompleteForm] = useState({ feedback: '', clientInterestLevel: 'High', nextAction: '' });
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({ scheduledAt: '', confirmed: false, nextAction: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await siteVisitApi.list({ status });
      setItems(res.data.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [status, showToast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (createOpen) leadApi.list({ limit: 50 }).then((r) => setLeads(r.data.items || [])).catch(() => {});
  }, [createOpen]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await siteVisitApi.create(form);
      showToast('Site visit scheduled.', 'success');
      setCreateOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await siteVisitApi.update(completeTarget._id, {
        status: 'Completed',
        feedback: completeForm.feedback,
        clientInterestLevel: completeForm.clientInterestLevel,
        nextAction: completeForm.nextAction,
      });
      showToast('Site visit marked completed.', 'success');
      setCompleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await siteVisitApi.update(rescheduleTarget._id, {
        status: 'Rescheduled',
        scheduledAt: rescheduleForm.scheduledAt,
        confirmed: rescheduleForm.confirmed,
        nextAction: rescheduleForm.nextAction,
      });
      showToast('Site visit rescheduled.', 'success');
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
      await siteVisitApi.remove(deleteTarget._id);
      showToast('Site visit deleted.', 'success');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'visitId', label: '#', render: (r) => <Link href={`/site-visits/${r._id}`} className="table-code">{r.visitId}</Link> },
    {
      key: 'clientName',
      label: 'Client',
      render: (r) => (
        <Link href={r.entityType === 'Lead' ? `/leads/${r.entityRef}` : `/prospects/${r.entityRef}`} style={{ fontWeight: 700 }}>
          {r.clientName}
        </Link>
      ),
    },
    {
      key: 'projectName',
      label: 'Project',
      render: (r) => (
        <span>
          {r.projectName}
          {r.isWeekendVisit && <span className="visit-weekend-tag">Weekend</span>}
        </span>
      ),
    },
    { key: 'scheduledAt', label: 'Schedule', render: (r) => formatIstDateTime(r.scheduledAt) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'feedback', label: 'Feedback / Next Action', render: (r) => r.feedback || r.nextAction || '—' },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="table-actions">
          <Link href={`/site-visits/${r._id}`} className="icon-action-btn" title="View Visit Details"><Eye size={14} /></Link>
          {r.status !== 'Completed' && (
            <>
              <button
                type="button"
                className="icon-action-btn"
                onClick={() => {
                  setCompleteTarget(r);
                  setCompleteForm({ feedback: r.feedback || '', clientInterestLevel: 'High', nextAction: r.nextAction || '' });
                }}
                title="Complete Visit"
              >
                <CheckCircle2 size={14} />
              </button>
              <button
                type="button"
                className="icon-action-btn"
                onClick={() => {
                  setRescheduleTarget(r);
                  setRescheduleForm({ scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 86400000)), confirmed: false, nextAction: r.nextAction || '' });
                }}
                title="Reschedule Visit"
              >
                <CalendarClock size={14} />
              </button>
            </>
          )}
          <button type="button" className="icon-action-btn danger" onClick={() => setDeleteTarget(r)} title="Delete"><Trash2 size={14} /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Site Visits</h1>
          <p>Plan, confirm, reschedule, and log client feedback with dedicated visit detail pages.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> Schedule Visit</button>
      </div>

      <div className="card">
        <div className="module-toolbar">
          <select className="select toolbar-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All">All Statuses</option>
            {SITE_VISIT_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <DataTable columns={columns} rows={items} loading={loading} emptyTitle="No site visits planned" emptyDescription="Schedule your next weekend or weekday site visit." />
      </div>

      {/* Create Modal */}
      <Modal open={createOpen} title="Schedule Site Visit" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field">
              <label>Select Lead *</label>
              <select className="select" value={form.entityRef} onChange={(e) => setForm({ ...form, entityRef: e.target.value })} required>
                <option value="">Choose lead...</option>
                {leads.map((l) => <option key={l._id} value={l._id}>{l.leadId} — {l.name}</option>)}
              </select>
            </div>
            <div className="form-field"><label>Project Name *</label><input className="input" value={form.projectName} onChange={(e) => setForm({ ...form, projectName: e.target.value })} required /></div>
            <div className="form-field"><label>Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div className="form-field"><label>Date &amp; Time *</label><input className="input" type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} required /></div>
          </div>
          <div className="form-field"><label>Next Action / Notes</label><input className="input" value={form.nextAction} onChange={(e) => setForm({ ...form, nextAction: e.target.value })} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Schedule Visit'}</button>
          </div>
        </form>
      </Modal>

      {/* Complete Visit Modal */}
      <Modal open={Boolean(completeTarget)} title={`Complete Site Visit ${completeTarget?.visitId || ''}`} onClose={() => setCompleteTarget(null)}>
        <form onSubmit={handleCompleteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field">
            <label>Client Interest Level</label>
            <select className="select" value={completeForm.clientInterestLevel} onChange={(e) => setCompleteForm({ ...completeForm, clientInterestLevel: e.target.value })}>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div className="form-field">
            <label>Client Feedback *</label>
            <textarea className="textarea" value={completeForm.feedback} onChange={(e) => setCompleteForm({ ...completeForm, feedback: e.target.value })} placeholder="Client liked layout, asking for corner plot payment plan" required />
          </div>
          <div className="form-field">
            <label>Next Action</label>
            <input className="input" value={completeForm.nextAction} onChange={(e) => setCompleteForm({ ...completeForm, nextAction: e.target.value })} placeholder="Share revised price sheet tomorrow" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCompleteTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-success" disabled={saving}>Mark Completed</button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Visit Modal */}
      <Modal open={Boolean(rescheduleTarget)} title={`Reschedule Site Visit ${rescheduleTarget?.visitId || ''}`} onClose={() => setRescheduleTarget(null)}>
        <form onSubmit={handleRescheduleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field">
            <label>New Date &amp; Time (IST) *</label>
            <input className="input" type="datetime-local" value={rescheduleForm.scheduledAt} onChange={(e) => setRescheduleForm({ ...rescheduleForm, scheduledAt: e.target.value })} required />
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            <input type="checkbox" checked={rescheduleForm.confirmed} onChange={(e) => setRescheduleForm({ ...rescheduleForm, confirmed: e.target.checked })} />
            <span>Confirmed with client</span>
          </label>
          <div className="form-field">
            <label>Reschedule Notes</label>
            <textarea className="textarea" value={rescheduleForm.nextAction} onChange={(e) => setRescheduleForm({ ...rescheduleForm, nextAction: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRescheduleTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Save New Schedule</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title="Delete Site Visit"
        message={`Delete site visit ${deleteTarget?.visitId} (${deleteTarget?.projectName})?`}
        confirmLabel="Delete"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
