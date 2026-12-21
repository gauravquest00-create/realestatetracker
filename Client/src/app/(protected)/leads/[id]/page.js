'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CalendarPlus, Eye, Handshake, Pencil, Plus } from 'lucide-react';
import { leadApi } from '../../../../services/api/leadApi';
import { dealApi } from '../../../../services/api/dealApi';
import { useToast } from '../../../../contexts/ToastContext';
import {
  DEAL_STATUSES, FOLLOWUP_TYPES, LEAD_STATUSES,
  MEETING_TYPES, PAYMENT_STATUSES, TEMPERATURES,
} from '../../../../constants/options';
import StatusBadge from '../../../../components/common/StatusBadge';
import ActivityTimeline from '../../../../components/timeline/ActivityTimeline';
import LoadingSkeleton from '../../../../components/common/LoadingSkeleton';
import Modal from '../../../../components/common/Modal';
import ClientRequirementModal from '../../../../components/forms/ClientRequirementModal';
import { formatInrCompact, formatIstDateTime, getInitials, toLocalDateTimeInput } from '../../../../utils/formatters';
import '../../prospects/[id]/prospect-detail.css';
import './lead-detail.css';

const SCHEDULE_STAGES = ['Follow-up', 'Meeting Scheduled', 'Site Visit'];

export default function LeadDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Overview');
  const [note, setNote] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  // Mandatory Date & Time Schedule Modal for Follow-up / Meeting Scheduled / Site Visit
  const [scheduleStageModal, setScheduleStageModal] = useState(null);
  const [stageForm, setStageForm] = useState({
    scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 3600000)),
    followUpType: 'Call',
    title: '',
    meetingType: 'In-Person',
    projectName: '',
    location: '',
    confirmed: false,
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Deal creation modal right from Lead's Deals tab
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [dealForm, setDealForm] = useState({
    projectName: '', unitDetails: '', dealValue: '', actualRevenueReceived: '',
    paymentStatus: 'Pending', status: 'In Progress', notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await leadApi.getOne(id);
      setData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onBottomAction = (e) => {
      const action = e.detail;
      if (action === 'overview') {
        setActiveTab('Overview');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'followup') {
        setActiveTab('Follow-ups');
        openScheduleModal('Follow-up');
      } else if (action === 'meeting') {
        setActiveTab('Meetings');
        openScheduleModal('Meeting Scheduled');
      } else if (action === 'sitevisit') {
        setActiveTab('Site Visits');
        openScheduleModal('Site Visit');
      } else if (action === 'deal') {
        setActiveTab('Deals');
        setDealModalOpen(true);
      }
    };
    window.addEventListener('ret:lead-action', onBottomAction);
    return () => window.removeEventListener('ret:lead-action', onBottomAction);
  });

  const openScheduleModal = (targetStatus) => {
    const lead = data?.lead;
    setStageForm({
      scheduledAt: toLocalDateTimeInput(new Date(Date.now() + 3600000)),
      followUpType: 'Call',
      title: `Meeting with ${lead?.name || 'Client'}`,
      meetingType: 'In-Person',
      projectName: lead?.projectRef?.name || '',
      location: lead?.preferredLocation || lead?.location || '',
      confirmed: false,
      notes: '',
    });
    setScheduleStageModal(targetStatus);
  };

  const handleStatusChange = async (nextStatus) => {
    if (SCHEDULE_STAGES.includes(nextStatus)) {
      openScheduleModal(nextStatus);
      return;
    }
    try {
      await leadApi.update(id, { status: nextStatus });
      showToast(`Lead stage updated to ${nextStatus}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleScheduleStageSubmit = async (e) => {
    e.preventDefault();
    if (!stageForm.scheduledAt) {
      showToast('Please select a valid date and time.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await leadApi.scheduleStage(id, {
        targetStatus: scheduleStageModal,
        ...stageForm,
      });
      showToast(`Scheduled & updated lead stage to ${scheduleStageModal}.`, 'success');
      setScheduleStageModal(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveRequirements = async (payload) => {
    await leadApi.update(id, payload);
    showToast('Lead & buyer requirements updated.', 'success');
    load();
  };

  const handlePriorityChange = async (leadType) => {
    try {
      await leadApi.update(id, { leadType });
      showToast('Lead priority updated.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      await leadApi.addNote(id, note);
      setNote('');
      showToast('Note saved to lead timeline.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateDeal = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await dealApi.create({
        leadRef: id,
        ...dealForm,
        dealValue: Number(dealForm.dealValue) || 0,
        actualRevenueReceived: Number(dealForm.actualRevenueReceived) || 0,
      });
      showToast('Deal created and linked to this lead.', 'success');
      setDealModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="card"><LoadingSkeleton rows={6} /></div>;
  if (!data?.lead) return <p>Lead not found.</p>;

  const l = data.lead;
  const followUps = data.followUps || [];
  const meetings = data.meetings || [];
  const siteVisits = data.siteVisits || [];
  const deals = data.deals || [];
  const activities = data.activities || [];

  const tabs = [
    { key: 'Overview', label: 'Overview' },
    { key: 'Timeline', label: `Timeline (${activities.length})` },
    { key: 'Follow-ups', label: `Follow-ups (${followUps.length})` },
    { key: 'Meetings', label: `Meetings (${meetings.length})` },
    { key: 'Site Visits', label: `Site Visits (${siteVisits.length})` },
    { key: 'Deals', label: `Deals (${deals.length})` },
  ];

  return (
    <div className="detail-page">
      <Link href="/leads" className="detail-back">← Back to Leads</Link>

      <div className="card detail-header-card">
        <div className="detail-identity">
          <div className="detail-avatar">{getInitials(l.name)}</div>
          <div>
            <h1>{l.name} <StatusBadge value={l.status} /></h1>
            <div className="detail-meta">
              {l.leadId} (from {l.prospectId}) • {l.phone} • {l.preferredLocation || l.location || 'India'}
            </div>
          </div>
        </div>
        <div className="detail-header-actions">
          <select className="select" style={{ width: 120 }} value={l.leadType} onChange={(e) => handlePriorityChange(e.target.value)}>
            {TEMPERATURES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select className="select" style={{ width: 175 }} value={l.status} onChange={(e) => handleStatusChange(e.target.value)}>
            {LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}>
            <Pencil size={14} /> Edit &amp; Requirements
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openScheduleModal('Follow-up')}>
            <CalendarPlus size={14} /> Schedule Follow-up
          </button>
        </div>
      </div>

      <div className="card lead-tabs-sticky">
        <div className="lead-tabs">
          {tabs.map((t) => (
            <button key={t.key} type="button" className={`lead-tab-btn ${activeTab === t.key ? 'active' : ''}`} onClick={() => setActiveTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'Overview' && (
        <div className="detail-grid">
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Lead &amp; Buyer Requirements</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}>Edit</button>
            </div>
            <dl className="detail-info-list">
              <dt>Lead ID</dt><dd>{l.leadId}</dd>
              <dt>From Prospect</dt><dd>{l.prospectId}</dd>
              <dt>Converted On</dt><dd>{formatIstDateTime(l.convertedAt)} ({l.convertedWeekday})</dd>
              <dt>Lead Priority</dt><dd><StatusBadge value={l.leadType} /></dd>
              <dt>Current Residency</dt><dd>{l.currentResidency || '—'}</dd>
              <dt>Budget Range</dt><dd>{l.budgetMin || l.budgetMax ? [l.budgetMin, l.budgetMax].filter(Boolean).join(' – ') : (l.budget || '—')}</dd>
              <dt>Funding Mode</dt><dd>{l.fundingMode || 'Not Decided'}{l.loanPreApproved && l.loanPreApproved !== 'Not Applicable' ? ` (Loan: ${l.loanPreApproved})` : ''}</dd>
              <dt>Property Type</dt><dd>{l.propertyType || '—'}{l.bhkConfig ? ` • ${l.bhkConfig}` : ''}</dd>
              <dt>Size Preference</dt><dd>{l.sizeMin || l.sizeMax ? `${[l.sizeMin, l.sizeMax].filter(Boolean).join('–')} ${l.sizeUnit || 'Sq. Yd.'}` : (l.sizeRequirement || '—')}</dd>
              <dt>Target Project</dt><dd>{l.projectName || l.projectRef?.name || '—'}</dd>
              <dt>Preferred Location</dt><dd>{l.preferredLocation || '—'}</dd>
              <dt>Facing / Floor</dt><dd>{l.facingPreference || 'Any'} • {l.floorPreference || 'Any'}</dd>
              <dt>Possession</dt><dd>{l.possessionPreference || 'Any'}</dd>
              <dt>Buying Purpose</dt><dd>{l.buyingPurpose || '—'}</dd>
              <dt>Timeline</dt><dd>{l.purchaseTimeline || '—'}</dd>
              <dt>Next Follow-up</dt><dd>{l.nextFollowUpAt ? formatIstDateTime(l.nextFollowUpAt) : 'Not scheduled'}</dd>
              <dt>Qualification</dt><dd>{l.qualificationReason || '—'}</dd>
              {(l.additionalRequirements || []).map((req, idx) => (
                <div key={idx} style={{ display: 'contents' }}>
                  <dt>{req.label || 'Requirement'}</dt>
                  <dd>{req.value || '—'}</dd>
                </div>
              ))}
            </dl>
            <form className="note-box" onSubmit={handleAddNote}>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add note to permanent lead timeline..." />
              <button type="submit" className="btn btn-navy">Add Note</button>
            </form>
          </div>

          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>Recent Activity Timeline</h3>
            <ActivityTimeline items={activities.slice(0, 8)} />
          </div>
        </div>
      )}

      {activeTab === 'Timeline' && (
        <div className="card lead-tab-panel">
          <div className="lead-tab-head">
            <h3>Complete Lifecycle History ({l.prospectId} → {l.leadId})</h3>
          </div>
          <ActivityTimeline items={activities} />
        </div>
      )}

      {activeTab === 'Follow-ups' && (
        <div className="card lead-tab-panel">
          <div className="lead-tab-head">
            <h3>Follow-ups ({followUps.length})</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openScheduleModal('Follow-up')}>
              <Plus size={14} /> Schedule Follow-up
            </button>
          </div>
          <div className="lead-record-list">
            {followUps.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No follow-ups scheduled for this lead yet.</p>
            ) : (
              followUps.map((f) => (
                <div key={f._id} className="lead-record-row">
                  <div>
                    <strong>{f.followUpId} • {f.followUpType}</strong>
                    <div className="lead-record-meta">{formatIstDateTime(f.scheduledAt)} • {f.outcome || f.notes || 'No notes'}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <StatusBadge value={f.status} />
                    <Link href={`/follow-ups/${f._id}`} className="icon-action-btn" title="Open Follow-up Details"><Eye size={14} /></Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'Meetings' && (
        <div className="card lead-tab-panel">
          <div className="lead-tab-head">
            <h3>Meetings ({meetings.length})</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openScheduleModal('Meeting Scheduled')}>
              <Plus size={14} /> Schedule Meeting
            </button>
          </div>
          <div className="lead-record-list">
            {meetings.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No meetings scheduled for this lead yet.</p>
            ) : (
              meetings.map((m) => (
                <div key={m._id} className="lead-record-row">
                  <div>
                    <strong>{m.meetingId} • {m.title}</strong>
                    <div className="lead-record-meta">{formatIstDateTime(m.scheduledAt)} • {m.meetingType} {m.location ? `• ${m.location}` : ''}</div>
                  </div>
                  <StatusBadge value={m.status} />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'Site Visits' && (
        <div className="card lead-tab-panel">
          <div className="lead-tab-head">
            <h3>Site Visits ({siteVisits.length})</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openScheduleModal('Site Visit')}>
              <Plus size={14} /> Plan Site Visit
            </button>
          </div>
          <div className="lead-record-list">
            {siteVisits.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No site visits planned for this lead yet.</p>
            ) : (
              siteVisits.map((v) => (
                <div key={v._id} className="lead-record-row">
                  <div>
                    <strong>{v.visitId} • {v.projectName}</strong>
                    <div className="lead-record-meta">{formatIstDateTime(v.scheduledAt)} • {v.feedback || v.nextAction || v.location || 'Scheduled'}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <StatusBadge value={v.status} />
                    <Link href={`/site-visits/${v._id}`} className="icon-action-btn" title="Open Site Visit Details"><Eye size={14} /></Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'Deals' && (
        <div className="card lead-tab-panel">
          <div className="lead-tab-head">
            <h3>Linked Deals ({deals.length})</h3>
            <button type="button" className="btn btn-success btn-sm" onClick={() => setDealModalOpen(true)}>
              <Handshake size={14} /> Create Deal
            </button>
          </div>
          <div className="lead-record-list">
            {deals.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No deals created for this lead yet.</p>
            ) : (
              deals.map((d) => (
                <div key={d._id} className="lead-record-row">
                  <div>
                    <strong>{d.dealId} • {d.projectName}</strong>
                    <div className="lead-record-meta">Deal Value: {formatInrCompact(d.dealValue)} • Revenue: {formatInrCompact(d.actualRevenueReceived)} • Payment: {d.paymentStatus}</div>
                  </div>
                  <StatusBadge value={d.status} />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Mandatory Date & Time Modal for Follow-up / Meeting Scheduled / Site Visit */}
      <Modal
        open={Boolean(scheduleStageModal)}
        title={`Schedule ${scheduleStageModal || ''} (Date & Time Required)`}
        onClose={() => setScheduleStageModal(null)}
      >
        <form onSubmit={handleScheduleStageSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="lead-stage-notice">
            Lead status cannot be updated to <strong>{scheduleStageModal}</strong> without a confirmed date and time. Saving will create the scheduled activity and update this lead automatically.
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label>Date &amp; Time (IST) *</label>
              <input
                className="input"
                type="datetime-local"
                value={stageForm.scheduledAt}
                onChange={(e) => setStageForm({ ...stageForm, scheduledAt: e.target.value })}
                required
              />
            </div>

            {scheduleStageModal === 'Follow-up' && (
              <div className="form-field">
                <label>Follow-up Channel</label>
                <select className="select" value={stageForm.followUpType} onChange={(e) => setStageForm({ ...stageForm, followUpType: e.target.value })}>
                  {FOLLOWUP_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
            )}

            {scheduleStageModal === 'Meeting Scheduled' && (
              <>
                <div className="form-field">
                  <label>Meeting Format</label>
                  <select className="select" value={stageForm.meetingType} onChange={(e) => setStageForm({ ...stageForm, meetingType: e.target.value })}>
                    {MEETING_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>Meeting Title *</label>
                  <input className="input" value={stageForm.title} onChange={(e) => setStageForm({ ...stageForm, title: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Location / Venue</label>
                  <input className="input" value={stageForm.location} onChange={(e) => setStageForm({ ...stageForm, location: e.target.value })} />
                </div>
              </>
            )}

            {scheduleStageModal === 'Site Visit' && (
              <>
                <div className="form-field">
                  <label>Project Name *</label>
                  <input className="input" value={stageForm.projectName} onChange={(e) => setStageForm({ ...stageForm, projectName: e.target.value })} placeholder="e.g. Skymark City" required />
                </div>
                <div className="form-field">
                  <label>Site Location</label>
                  <input className="input" value={stageForm.location} onChange={(e) => setStageForm({ ...stageForm, location: e.target.value })} />
                </div>
              </>
            )}
          </div>

          <div className="form-field">
            <label>Notes / Agenda</label>
            <textarea className="textarea" value={stageForm.notes} onChange={(e) => setStageForm({ ...stageForm, notes: e.target.value })} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setScheduleStageModal(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Scheduling...' : `Confirm & Mark ${scheduleStageModal}`}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Deal Modal */}
      <Modal open={dealModalOpen} title={`Create Deal for ${l.name}`} onClose={() => setDealModalOpen(false)}>
        <form onSubmit={handleCreateDeal} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field"><label>Project Name *</label><input className="input" value={dealForm.projectName} onChange={(e) => setDealForm({ ...dealForm, projectName: e.target.value })} required /></div>
            <div className="form-field"><label>Unit Details</label><input className="input" value={dealForm.unitDetails} onChange={(e) => setDealForm({ ...dealForm, unitDetails: e.target.value })} /></div>
            <div className="form-field"><label>Deal Value (₹) *</label><input className="input" type="number" min="0" value={dealForm.dealValue} onChange={(e) => setDealForm({ ...dealForm, dealValue: e.target.value })} required /></div>
            <div className="form-field"><label>Revenue Received (₹)</label><input className="input" type="number" min="0" value={dealForm.actualRevenueReceived} onChange={(e) => setDealForm({ ...dealForm, actualRevenueReceived: e.target.value })} /></div>
            <div className="form-field"><label>Payment Status</label><select className="select" value={dealForm.paymentStatus} onChange={(e) => setDealForm({ ...dealForm, paymentStatus: e.target.value })}>{PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div className="form-field"><label>Status</label><select className="select" value={dealForm.status} onChange={(e) => setDealForm({ ...dealForm, status: e.target.value })}>{DEAL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setDealModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-success" disabled={submitting}>{submitting ? 'Saving...' : 'Create Deal'}</button>
          </div>
        </form>
      </Modal>
      <ClientRequirementModal
        open={editOpen}
        entityType="Lead"
        initialData={l}
        onClose={() => setEditOpen(false)}
        onSave={handleSaveRequirements}
      />
    </div>
  );
}
