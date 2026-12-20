'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { meetingApi } from '../../../services/api/meetingApi';
import { leadApi } from '../../../services/api/leadApi';
import { useToast } from '../../../contexts/ToastContext';
import { MEETING_STATUSES, MEETING_TYPES } from '../../../constants/options';
import DataTable from '../../../components/tables/DataTable';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import { formatIstDateTime, toLocalDateTimeInput } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './meetings.css';

export default function MeetingsPage() {
  const sp = useSearchParams();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('All');
  const [modalOpen, setModalOpen] = useState(sp.get('new') === '1');
  const [form, setForm] = useState({
    title: '', entityType: 'Lead', entityRef: '', projectName: '',
    meetingType: 'In-Person', location: '', scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 7200000)), agenda: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await meetingApi.list({ status });
      setItems(res.data.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [status, showToast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (modalOpen) leadApi.list({ limit: 50 }).then((r) => setLeads(r.data.items || [])).catch(() => {});
  }, [modalOpen]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await meetingApi.create(form);
      showToast('Meeting scheduled.', 'success');
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const markStatus = async (id, nextStatus) => {
    try {
      await meetingApi.update(id, { status: nextStatus });
      showToast(`Meeting marked ${nextStatus}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'meetingId', label: '#', render: (r) => <span className="table-code">{r.meetingId}</span> },
    { key: 'title', label: 'Meeting', render: (r) => <div><strong>{r.title}</strong><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.projectName || r.location}</div></div> },
    { key: 'clientName', label: 'Client', render: (r) => r.clientName || 'Internal' },
    { key: 'meetingType', label: 'Format' },
    { key: 'scheduledAt', label: 'Date & Time', render: (r) => formatIstDateTime(r.scheduledAt) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="table-actions">
          {r.status !== 'Completed' && (
            <button type="button" className="icon-action-btn" onClick={() => markStatus(r._id, 'Completed')} title="Complete"><CheckCircle2 size={14} /></button>
          )}
          <button type="button" className="icon-action-btn danger" onClick={async () => { await meetingApi.remove(r._id); load(); }} title="Delete"><Trash2 size={14} /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="module-page meetings-grid">
      <div className="module-header">
        <div>
          <h1>Meetings</h1>
          <p>Manage client meetings, developer briefings, and project discussions.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16} /> Schedule Meeting</button>
      </div>

      <div className="card">
        <div className="module-toolbar">
          <select className="select toolbar-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All">All Statuses</option>
            {MEETING_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <DataTable columns={columns} rows={items} loading={loading} emptyTitle="No meetings scheduled" emptyDescription="Book your next client or developer meeting." />
      </div>

      <Modal open={modalOpen} title="Schedule Meeting" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field">
            <label>Meeting Title *</label>
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Project Discussion — DLF SPR" required />
          </div>
          <div className="form-grid-2">
            <div className="form-field">
              <label>Lead (Optional)</label>
              <select className="select" value={form.entityRef} onChange={(e) => setForm({ ...form, entityRef: e.target.value })}>
                <option value="">Internal / General</option>
                {leads.map((l) => <option key={l._id} value={l._id}>{l.leadId} — {l.name}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Format</label>
              <select className="select" value={form.meetingType} onChange={(e) => setForm({ ...form, meetingType: e.target.value })}>
                {MEETING_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Location / Venue</label>
              <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Date &amp; Time *</label>
              <input className="input" type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} required />
            </div>
          </div>
          <div className="form-field">
            <label>Agenda</label>
            <textarea className="textarea" value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Meeting</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
