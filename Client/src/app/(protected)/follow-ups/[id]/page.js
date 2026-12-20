'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CalendarClock, CheckCircle2, UserCheck } from 'lucide-react';
import { followUpApi } from '../../../../services/api/followUpApi';
import { useToast } from '../../../../contexts/ToastContext';
import { FOLLOWUP_TYPES } from '../../../../constants/options';
import StatusBadge from '../../../../components/common/StatusBadge';
import ActivityTimeline from '../../../../components/timeline/ActivityTimeline';
import LoadingSkeleton from '../../../../components/common/LoadingSkeleton';
import Modal from '../../../../components/common/Modal';
import { formatIstDateTime, toLocalDateTimeInput } from '../../../../utils/formatters';
import '../../prospects/[id]/prospect-detail.css';
import './follow-up-detail.css';

export default function FollowUpDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeForm, setCompleteForm] = useState({ outcome: '', notes: '' });
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleForm, setRescheduleForm] = useState({ scheduledAt: '', followUpType: 'Call', notes: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await followUpApi.getOne(id);
      setData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="card"><LoadingSkeleton rows={6} /></div>;
  if (!data?.followUp) return <p>Follow-up not found.</p>;

  const f = data.followUp;
  const clientHref = f.entityType === 'Lead' ? `/leads/${f.entityRef}` : `/prospects/${f.entityRef}`;

  const handleComplete = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await followUpApi.update(f._id, { status: 'Completed', ...completeForm });
      showToast('Follow-up marked completed.', 'success');
      setCompleteOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await followUpApi.update(f._id, { status: 'Rescheduled', ...rescheduleForm });
      showToast('Follow-up rescheduled.', 'success');
      setRescheduleOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="detail-page">
      <Link href="/follow-ups" className="detail-back">← Back to Follow-ups</Link>

      <div className="card detail-header-card">
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
            {f.followUpId} — {f.clientName} <StatusBadge value={f.status} />
          </h1>
          <div className="detail-meta">{f.entityCode} • {f.clientPhone} • {f.followUpType}</div>
        </div>
        <div className="fu-detail-actions">
          <Link href={clientHref} className="btn btn-secondary btn-sm"><UserCheck size={14} /> Open {f.entityType} Profile</Link>
          {f.status !== 'Completed' && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setRescheduleForm({ scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 86400000)), followUpType: f.followUpType, notes: f.notes || '' });
                  setRescheduleOpen(true);
                }}
              >
                <CalendarClock size={14} /> Reschedule
              </button>
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={() => {
                  setCompleteForm({ outcome: f.outcome || '', notes: f.notes || '' });
                  setCompleteOpen(true);
                }}
              >
                <CheckCircle2 size={14} /> Mark Completed
              </button>
            </>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>Follow-up Details</h3>
          <dl className="detail-info-list">
            <dt>Follow-up ID</dt><dd>{f.followUpId}</dd>
            <dt>Client</dt><dd><Link href={clientHref} style={{ color: 'var(--blue-600)' }}>{f.clientName} ({f.entityCode})</Link></dd>
            <dt>Phone</dt><dd>{f.clientPhone || '—'}</dd>
            <dt>Channel</dt><dd>{f.followUpType}</dd>
            <dt>Scheduled (IST)</dt><dd>{formatIstDateTime(f.scheduledAt)}</dd>
            <dt>Status</dt><dd><StatusBadge value={f.status} /></dd>
            <dt>Outcome</dt><dd>{f.outcome || '—'}</dd>
            <dt>Notes</dt><dd>{f.notes || '—'}</dd>
          </dl>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>Follow-up History</h3>
          <ActivityTimeline items={data.activities || []} />
        </div>
      </div>

      <Modal open={completeOpen} title={`Complete ${f.followUpId}`} onClose={() => setCompleteOpen(false)}>
        <form onSubmit={handleComplete} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field"><label>Outcome *</label><input className="input" value={completeForm.outcome} onChange={(e) => setCompleteForm({ ...completeForm, outcome: e.target.value })} required /></div>
          <div className="form-field"><label>Notes</label><textarea className="textarea" value={completeForm.notes} onChange={(e) => setCompleteForm({ ...completeForm, notes: e.target.value })} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCompleteOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-success" disabled={saving}>Mark Completed</button>
          </div>
        </form>
      </Modal>

      <Modal open={rescheduleOpen} title={`Reschedule ${f.followUpId}`} onClose={() => setRescheduleOpen(false)}>
        <form onSubmit={handleReschedule} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field"><label>New Date &amp; Time *</label><input className="input" type="datetime-local" value={rescheduleForm.scheduledAt} onChange={(e) => setRescheduleForm({ ...rescheduleForm, scheduledAt: e.target.value })} required /></div>
            <div className="form-field"><label>Channel</label><select className="select" value={rescheduleForm.followUpType} onChange={(e) => setRescheduleForm({ ...rescheduleForm, followUpType: e.target.value })}>{FOLLOWUP_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
          </div>
          <div className="form-field"><label>Reason / Notes</label><textarea className="textarea" value={rescheduleForm.notes} onChange={(e) => setRescheduleForm({ ...rescheduleForm, notes: e.target.value })} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRescheduleOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Update Schedule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
