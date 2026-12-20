'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import { dealApi } from '../../../services/api/dealApi';
import { leadApi } from '../../../services/api/leadApi';
import { useToast } from '../../../contexts/ToastContext';
import { DEAL_STATUSES, PAYMENT_STATUSES } from '../../../constants/options';
import DataTable from '../../../components/tables/DataTable';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import { formatInrCompact, formatInrFull } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './deals.css';

export default function DealsPage() {
  const sp = useSearchParams();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({});
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('All');
  const [modalOpen, setModalOpen] = useState(sp.get('new') === '1');
  const [form, setForm] = useState({
    leadRef: '', projectName: '', unitDetails: '', dealValue: '',
    actualRevenueReceived: '', paymentStatus: 'Pending', status: 'In Progress', notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await dealApi.list({ status });
      setItems(res.data.items || []);
      setSummary(res.data.summary || {});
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
      await dealApi.create({
        ...form,
        dealValue: Number(form.dealValue) || 0,
        actualRevenueReceived: Number(form.actualRevenueReceived) || 0,
      });
      showToast('Deal recorded and linked to lead lifecycle.', 'success');
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'dealId', label: '#', render: (r) => <span className="table-code">{r.dealId}</span> },
    { key: 'clientName', label: 'Client', render: (r) => <div><strong>{r.clientName}</strong><div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.leadId}</div></div> },
    { key: 'projectName', label: 'Project' },
    { key: 'dealValue', label: 'Deal Value', render: (r) => formatInrFull(r.dealValue) },
    { key: 'actualRevenueReceived', label: 'Revenue', render: (r) => formatInrFull(r.actualRevenueReceived) },
    { key: 'paymentStatus', label: 'Payment', render: (r) => <StatusBadge value={r.paymentStatus} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <button type="button" className="icon-action-btn danger" onClick={async () => { await dealApi.remove(r._id); load(); }} title="Delete">
          <Trash2 size={14} />
        </button>
      ),
    },
  ];

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Deals &amp; Revenue</h1>
          <p>Track negotiations, bookings, closures, and actual brokerage revenue received.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16} /> Add Deal</button>
      </div>

      <div className="deals-grid">
        <div className="card">
          <div className="module-toolbar">
            {['All', 'Won', 'In Progress', 'Negotiation', 'Lost'].map((tab) => (
              <button key={tab} type="button" className={`btn btn-sm ${status === tab ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setStatus(tab)}>
                {tab}
              </button>
            ))}
          </div>
          <DataTable columns={columns} rows={items} loading={loading} emptyTitle="No deals recorded yet" emptyDescription="Link a qualified lead to create your first deal." />
        </div>

        <div className="card revenue-summary-card">
          <h3 style={{ margin: 0 }}>Revenue Summary</h3>
          <div>
            <div className="revenue-big">{formatInrCompact(summary.totalDealValue || 0)}</div>
            <small style={{ color: 'var(--text-muted)' }}>Total Closed Deal Value (Won)</small>
          </div>
          <div className="revenue-metric-row"><span>Actual Revenue Received</span><strong>{formatInrCompact(summary.totalRevenueReceived || 0)}</strong></div>
          <div className="revenue-metric-row"><span>Won Deals</span><strong>{summary.wonDeals || 0}</strong></div>
          <div className="revenue-metric-row"><span>In Progress</span><strong>{summary.inProgressDeals || 0}</strong></div>
          <div className="revenue-metric-row"><span>Lost</span><strong>{summary.lostDeals || 0}</strong></div>
        </div>
      </div>

      <Modal open={modalOpen} title="Create Deal" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field">
              <label>Qualified Lead *</label>
              <select className="select" value={form.leadRef} onChange={(e) => setForm({ ...form, leadRef: e.target.value })} required>
                <option value="">Select lead...</option>
                {leads.map((l) => <option key={l._id} value={l._id}>{l.leadId} — {l.name}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Project Name *</label>
              <input className="input" value={form.projectName} onChange={(e) => setForm({ ...form, projectName: e.target.value })} required />
            </div>
            <div className="form-field">
              <label>Deal Value (₹) *</label>
              <input className="input" type="number" min="0" value={form.dealValue} onChange={(e) => setForm({ ...form, dealValue: e.target.value })} required />
            </div>
            <div className="form-field">
              <label>Actual Revenue Received (₹)</label>
              <input className="input" type="number" min="0" value={form.actualRevenueReceived} onChange={(e) => setForm({ ...form, actualRevenueReceived: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Payment Status</label>
              <select className="select" value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}>
                {PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Deal Status</label>
              <select className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {DEAL_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="form-field">
            <label>Notes</label>
            <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Deal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
