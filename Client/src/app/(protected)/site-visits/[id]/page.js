'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CalendarClock, CheckCircle2, UserCheck } from 'lucide-react';
import { siteVisitApi } from '../../../../services/api/siteVisitApi';
import { useToast } from '../../../../contexts/ToastContext';
import StatusBadge from '../../../../components/common/StatusBadge';
import ActivityTimeline from '../../../../components/timeline/ActivityTimeline';
import LoadingSkeleton from '../../../../components/common/LoadingSkeleton';
import Modal from '../../../../components/common/Modal';
import { formatIstDateTime, toLocalDateTimeInput } from '../../../../utils/formatters';
import '../../prospects/[id]/prospect-detail.css';
import './site-visit-detail.css';

export default function SiteVisitDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeForm, setCompleteForm] = useState({ feedback: '', clientInterestLevel: 'High', nextAction: '' });
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleForm, setRescheduleForm] = useState({ scheduledAt: '', confirmed: false, nextAction: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await siteVisitApi.getOne(id);
      setData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="card"><LoadingSkeleton rows={6} /></div>;
  if (!data?.siteVisit) return <p>Site visit not found.</p>;

  const v = data.siteVisit;
  const clientHref = v.entityType === 'Lead' ? `/leads/${v.entityRef}` : `/prospects/${v.entityRef}`;

  const handleComplete = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await siteVisitApi.update(v._id, { status: 'Completed', ...completeForm });
      showToast('Site visit marked completed.', 'success');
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
      await siteVisitApi.update(v._id, { status: 'Rescheduled', ...rescheduleForm });
      showToast('Site visit rescheduled.', 'success');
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
      <Link href="/site-visits" className="detail-back">← Back to Site Visits</Link>

      <div className="card detail-header-card">
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
            {v.visitId} — {v.projectName} <StatusBadge value={v.status} />
          </h1>
          <div className="detail-meta">{v.clientName} ({v.entityCode}) • {v.clientPhone} • {v.location || 'Site Location'}</div>
        </div>
        <div className="sv-detail-actions">
          <Link href={clientHref} className="btn btn-secondary btn-sm"><UserCheck size={14} /> Open {v.entityType} Profile</Link>
          {v.status !== 'Completed' && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setRescheduleForm({ scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 86400000)), confirmed: v.confirmed, nextAction: v.nextAction || '' });
                  setRescheduleOpen(true);
                }}
              >
                <CalendarClock size={14} /> Reschedule
              </button>
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={() => {
                  setCompleteForm({ feedback: v.feedback || '', clientInterestLevel: v.clientInterestLevel === 'Pending' ? 'High' : v.clientInterestLevel, nextAction: v.nextAction || '' });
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
          <h3 style={{ marginTop: 0 }}>Site Visit Details</h3>
          <dl className="detail-info-list">
            <dt>Visit ID</dt><dd>{v.visitId}</dd>
            <dt>Client</dt><dd><Link href={clientHref} style={{ color: 'var(--blue-600)' }}>{v.clientName} ({v.entityCode})</Link></dd>
            <dt>Project</dt><dd>{v.projectName}</dd>
            <dt>Location</dt><dd>{v.location || '—'}</dd>
            <dt>Scheduled (IST)</dt><dd>{formatIstDateTime(v.scheduledAt)}</dd>
            <dt>Weekend Visit</dt><dd>{v.isWeekendVisit ? 'Yes' : 'Weekday'}</dd>
            <dt>Confirmed</dt><dd>{v.confirmed ? 'Confirmed' : 'Pending Confirmation'}</dd>
            <dt>Interest Level</dt><dd>{v.clientInterestLevel || 'Pending'}</dd>
            <dt>Feedback</dt><dd>{v.feedback || '—'}</dd>
            <dt>Next Action</dt><dd>{v.nextAction || '—'}</dd>
          </dl>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>Visit Timeline</h3>
          <ActivityTimeline items={data.activities || []} />
        </div>
      </div>

      <Modal open={completeOpen} title={`Complete ${v.visitId}`} onClose={() => setCompleteOpen(false)}>
        <form onSubmit={handleComplete} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field">
            <label>Interest Level</label>
            <select className="select" value={completeForm.clientInterestLevel} onChange={(e) => setCompleteForm({ ...completeForm, clientInterestLevel: e.target.value })}>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div className="form-field"><label>Feedback *</label><textarea className="textarea" value={completeForm.feedback} onChange={(e) => setCompleteForm({ ...completeForm, feedback: e.target.value })} required /></div>
          <div className="form-field"><label>Next Action</label><input className="input" value={completeForm.nextAction} onChange={(e) => setCompleteForm({ ...completeForm, nextAction: e.target.value })} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCompleteOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-success" disabled={saving}>Mark Completed</button>
          </div>
        </form>
      </Modal>

      <Modal open={rescheduleOpen} title={`Reschedule ${v.visitId}`} onClose={() => setRescheduleOpen(false)}>
        <form onSubmit={handleReschedule} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field"><label>New Date &amp; Time *</label><input className="input" type="datetime-local" value={rescheduleForm.scheduledAt} onChange={(e) => setRescheduleForm({ ...rescheduleForm, scheduledAt: e.target.value })} required /></div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            <input type="checkbox" checked={rescheduleForm.confirmed} onChange={(e) => setRescheduleForm({ ...rescheduleForm, confirmed: e.target.checked })} />
            <span>Confirmed with client</span>
          </label>
          <div className="form-field"><label>Notes</label><textarea className="textarea" value={rescheduleForm.nextAction} onChange={(e) => setRescheduleForm({ ...rescheduleForm, nextAction: e.target.value })} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRescheduleOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Save New Schedule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
