'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Archive, Pencil, RotateCcw } from 'lucide-react';
import { prospectApi } from '../../../../services/api/prospectApi';
import { useToast } from '../../../../contexts/ToastContext';
import { PROSPECT_STATUSES } from '../../../../constants/options';
import StatusBadge from '../../../../components/common/StatusBadge';
import ActivityTimeline from '../../../../components/timeline/ActivityTimeline';
import LoadingSkeleton from '../../../../components/common/LoadingSkeleton';
import ClientRequirementModal from '../../../../components/forms/ClientRequirementModal';
import { formatIstDateTime, getInitials } from '../../../../utils/formatters';
import './prospect-detail.css';

export default function ProspectDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [quickStatus, setQuickStatus] = useState('New');
  const [statusResponse, setStatusResponse] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [addingNote, setAddingNote] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await prospectApi.getOne(id);
      setData(res.data);
      setQuickStatus(res.data?.prospect?.status || 'New');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onProspectAction = (e) => {
      const action = e.detail;
      if (action === 'info') {
        document.getElementById('prospect-info-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (action === 'timeline') {
        document.getElementById('prospect-timeline-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (action === 'note') {
        document.getElementById('prospect-note-input')?.focus();
      } else if (action === 'convert') {
        if (data?.prospect?.convertedLead) {
          router.push(`/leads/${data.prospect.convertedLead}`);
        } else if (data?.prospect) {
          handleConvert();
        }
      }
    };
    window.addEventListener('ret:prospect-action', onProspectAction);
    return () => window.removeEventListener('ret:prospect-action', onProspectAction);
  });

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!note.trim() || addingNote) return;
    setAddingNote(true);
    try {
      await prospectApi.addNote(id, note);
      setNote('');
      showToast('Note added to permanent timeline.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingNote(false);
    }
  };

  const handleQuickStatusUpdate = async (e) => {
    e.preventDefault();
    if (savingStatus) return;
    setSavingStatus(true);
    try {
      await prospectApi.update(id, {
        status: quickStatus,
        responseNote: statusResponse.trim(),
      });
      setStatusResponse('');
      showToast(
        quickStatus === 'Lost'
          ? 'Moved to Lost Clients & logged in timeline.'
          : `Status updated to ${quickStatus} & logged in timeline.`,
        'success'
      );
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleConvert = async () => {
    try {
      const res = await prospectApi.convertToLead(id, {
        leadType: data.prospect.temperature || 'Hot',
        qualificationReason: 'Qualified from client profile',
      });
      showToast(res.message, 'success');
      router.push(`/leads/${res.data.lead._id}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleMarkLost = async () => {
    const reason = window.prompt('Reason for marking Lost (optional):', '');
    if (reason === null) return;
    try {
      await prospectApi.markLost(id, reason);
      showToast('Moved to Lost Clients.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRestore = async () => {
    try {
      await prospectApi.restore(id);
      showToast('Restored back to active Prospects.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveRequirements = async (payload) => {
    await prospectApi.update(id, payload);
    showToast('Prospect & buyer requirements updated.', 'success');
    load();
  };

  if (loading) return <div className="card"><LoadingSkeleton rows={6} /></div>;
  if (!data?.prospect) return <p>Prospect not found.</p>;

  const p = data.prospect;
  const budgetText = p.budgetMin || p.budgetMax ? [p.budgetMin, p.budgetMax].filter(Boolean).join(' – ') : (p.budget || '—');
  const sizeText = p.sizeMin || p.sizeMax ? `${[p.sizeMin, p.sizeMax].filter(Boolean).join('–')} ${p.sizeUnit || 'Sq. Yd.'}` : (p.sizeRequirement || '—');

  return (
    <div className="detail-page">
      <Link href="/prospects" className="detail-back">← Back to Prospects</Link>

      <div className="card detail-header-card">
        <div className="detail-identity">
          <div className="detail-avatar">{getInitials(p.name)}</div>
          <div>
            <h1>{p.name} <StatusBadge value={p.status} /></h1>
            <div className="detail-meta">{p.prospectId} • {p.phone} {p.preferredLocation ? `• ${p.preferredLocation}` : ''}</div>
          </div>
        </div>
        <div className="detail-header-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}>
            <Pencil size={14} /> Edit &amp; Requirements
          </button>
          {p.status === 'Lost' || p.isLost ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleRestore}>
              <RotateCcw size={14} /> Restore to Prospects
            </button>
          ) : p.convertedLead ? (
            <Link href={`/leads/${p.convertedLead}`} className="btn btn-success btn-sm">
              View Lead ({p.convertedLeadId}) →
            </Link>
          ) : (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleMarkLost}>
                <Archive size={14} /> Mark Lost
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleConvert}>
                Convert to Lead
              </button>
            </>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <div id="prospect-info-card" className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Prospect &amp; Buyer Requirements</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}>Edit</button>
          </div>
          <form
            onSubmit={handleQuickStatusUpdate}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: '12px 0',
              marginBottom: 12,
              borderBottom: '1px solid var(--border-light)',
            }}
          >
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="select"
                value={quickStatus}
                onChange={(e) => setQuickStatus(e.target.value)}
                style={{ flex: '1 1 170px' }}
              >
                {PROSPECT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button type="submit" className="btn btn-primary btn-sm" disabled={savingStatus}>
                {savingStatus ? 'Saving...' : 'Update Status'}
              </button>
            </div>
            <input
              className="input"
              value={statusResponse}
              onChange={(e) => setStatusResponse(e.target.value)}
              placeholder="Client response / revert (saved to timeline)..."
            />
          </form>

          <dl className="detail-info-list">
            <dt>Prospect ID</dt><dd>{p.prospectId}</dd>
            <dt>Source</dt><dd>{p.source}</dd>
            <dt>Priority</dt><dd><StatusBadge value={p.temperature} /></dd>
            <dt>Current Residency</dt><dd>{p.currentResidency || '—'}</dd>
            <dt>Budget Range</dt><dd>{budgetText}</dd>
            <dt>Funding Mode</dt><dd>{p.fundingMode || 'Not Decided'}{p.loanPreApproved && p.loanPreApproved !== 'Not Applicable' ? ` (Loan: ${p.loanPreApproved})` : ''}</dd>
            <dt>Property Type</dt><dd>{p.propertyType || '—'}{p.bhkConfig ? ` • ${p.bhkConfig}` : ''}</dd>
            <dt>Size Preference</dt><dd>{sizeText}</dd>
            <dt>Target Project</dt><dd>{p.projectName || p.projectRef?.name || '—'}</dd>
            <dt>Preferred Location</dt><dd>{p.preferredLocation || '—'}</dd>
            <dt>Facing / Floor</dt><dd>{p.facingPreference || 'Any'} • {p.floorPreference || 'Any'}</dd>
            <dt>Possession</dt><dd>{p.possessionPreference || 'Any'}</dd>
            <dt>Buying Purpose</dt><dd>{p.buyingPurpose || '—'}</dd>
            <dt>Timeline</dt><dd>{p.purchaseTimeline || '—'}</dd>
            <dt>Added On</dt><dd>{formatIstDateTime(p.createdAt)}</dd>
            {(p.additionalRequirements || []).map((req, idx) => (
              <div key={idx} style={{ display: 'contents' }}>
                <dt>{req.label || 'Requirement'}</dt>
                <dd>{req.value || '—'}</dd>
              </div>
            ))}
          </dl>

          <form className="note-box" onSubmit={handleAddNote}>
            <input id="prospect-note-input" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add permanent timeline note..." />
            <button type="submit" className="btn btn-navy" disabled={addingNote}>{addingNote ? "Adding..." : "Add Note"}</button>
          </form>
        </div>

        <div id="prospect-timeline-card" className="card" style={{ padding: 16 }}>
          <h3 style={{ marginTop: 0 }}>Full Activity Timeline</h3>
          <ActivityTimeline items={data.activities || []} />
        </div>
      </div>

      <ClientRequirementModal
        open={editOpen}
        entityType="Prospect"
        initialData={p}
        onClose={() => setEditOpen(false)}
        onSave={handleSaveRequirements}
      />
    </div>
  );
}
