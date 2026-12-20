'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { prospectApi } from '../../../../services/api/prospectApi';
import { useToast } from '../../../../contexts/ToastContext';
import StatusBadge from '../../../../components/common/StatusBadge';
import ActivityTimeline from '../../../../components/timeline/ActivityTimeline';
import LoadingSkeleton from '../../../../components/common/LoadingSkeleton';
import { formatIstDateTime, getInitials } from '../../../../utils/formatters';
import './prospect-detail.css';

export default function ProspectDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await prospectApi.getOne(id);
      setData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => { load(); }, [load]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      await prospectApi.addNote(id, note);
      setNote('');
      showToast('Note added to permanent timeline.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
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

  if (loading) return <div className="card"><LoadingSkeleton rows={6} /></div>;
  if (!data?.prospect) return <p>Prospect not found.</p>;

  const p = data.prospect;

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
        <div style={{ display: 'flex', gap: 10 }}>
          {p.convertedLead ? (
            <Link href={`/leads/${p.convertedLead}`} className="btn btn-success">
              View Converted Lead ({p.convertedLeadId}) →
            </Link>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleConvert}>
              Convert to Lead
            </button>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>Prospect Information</h3>
          <dl className="detail-info-list">
            <dt>Prospect ID</dt><dd>{p.prospectId}</dd>
            <dt>Source</dt><dd>{p.source}</dd>
            <dt>Priority</dt><dd><StatusBadge value={p.temperature} /></dd>
            <dt>Property Type</dt><dd>{p.propertyType || '—'}</dd>
            <dt>Size Requirement</dt><dd>{p.sizeRequirement || '—'}</dd>
            <dt>Budget</dt><dd>{p.budget || '—'}</dd>
            <dt>Preferred Location</dt><dd>{p.preferredLocation || '—'}</dd>
            <dt>Buying Purpose</dt><dd>{p.buyingPurpose || '—'}</dd>
            <dt>Timeline</dt><dd>{p.purchaseTimeline || '—'}</dd>
            <dt>Added On</dt><dd>{formatIstDateTime(p.createdAt)}</dd>
          </dl>

          <form className="note-box" onSubmit={handleAddNote}>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add permanent timeline note..." />
            <button type="submit" className="btn btn-navy">Add Note</button>
          </form>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>Full Activity Timeline</h3>
          <ActivityTimeline items={data.activities || []} />
        </div>
      </div>
    </div>
  );
}
