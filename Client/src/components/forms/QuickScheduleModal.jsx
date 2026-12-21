'use client';

import { useEffect, useState } from 'react';
import { leadApi } from '../../services/api/leadApi';
import { prospectApi } from '../../services/api/prospectApi';
import { followUpApi } from '../../services/api/followUpApi';
import { meetingApi } from '../../services/api/meetingApi';
import { siteVisitApi } from '../../services/api/siteVisitApi';
import { useToast } from '../../contexts/ToastContext';
import { FOLLOWUP_TYPES, MEETING_TYPES } from '../../constants/options';
import Modal from '../common/Modal';
import { toLocalDateTimeInput } from '../../utils/formatters';

export default function QuickScheduleModal({ open, mode = 'meeting', defaultDateKey = '', onClose, onSaved }) {
  const { showToast } = useToast();
  const [entityType, setEntityType] = useState('Lead');
  const [leads, setLeads] = useState([]);
  const [prospects, setProspects] = useState([]);
  const [saving, setSaving] = useState(false);

  const buildDefaultTime = (dk) => {
    if (dk && /^\d{4}-\d{2}-\d{2}$/.test(dk)) {
      return `${dk}T11:00`;
    }
    return toLocalDateTimeInput(new Date(Date.now() + 3600000));
  };

  const [form, setForm] = useState({
    entityRef: '',
    scheduledAt: buildDefaultTime(defaultDateKey),
    followUpType: 'Call',
    title: '',
    meetingType: 'In-Person',
    projectName: '',
    location: '',
    notes: '',
  });

  useEffect(() => {
    if (!open) return;
    setForm((prev) => ({
      ...prev,
      scheduledAt: buildDefaultTime(defaultDateKey),
      notes: '',
    }));
    Promise.all([leadApi.list({ limit: 100 }), prospectApi.list({ limit: 100 })])
      .then(([lRes, pRes]) => {
        const lItems = lRes.data.items || [];
        const pItems = pRes.data.items || [];
        setLeads(lItems);
        setProspects(pItems);
        if (lItems.length > 0) {
          setEntityType('Lead');
          setForm((prev) => ({
            ...prev,
            entityRef: prev.entityRef || lItems[0]._id,
            title: prev.title || `Meeting with ${lItems[0].name}`,
            projectName: prev.projectName || lItems[0].projectName || '',
            location: prev.location || lItems[0].preferredLocation || lItems[0].location || '',
          }));
        } else if (pItems.length > 0) {
          setEntityType('Prospect');
          setForm((prev) => ({
            ...prev,
            entityRef: prev.entityRef || pItems[0]._id,
            title: prev.title || `Meeting with ${pItems[0].name}`,
            projectName: prev.projectName || pItems[0].projectName || '',
            location: prev.location || pItems[0].preferredLocation || pItems[0].location || '',
          }));
        }
      })
      .catch(() => {});
  }, [open, defaultDateKey]);

  const activeList = entityType === 'Lead' ? leads : prospects;

  const handleClientChange = (newId) => {
    const picked = activeList.find((x) => x._id === newId);
    setForm((prev) => ({
      ...prev,
      entityRef: newId,
      title: picked ? `Meeting with ${picked.name}` : prev.title,
      projectName: picked?.projectName || prev.projectName,
      location: picked?.preferredLocation || picked?.location || prev.location,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.entityRef) {
      showToast(`Please select a ${entityType}.`, 'warning');
      return;
    }
    if (!form.scheduledAt) {
      showToast('Please select a valid date and time.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const isoDate = new Date(form.scheduledAt).toISOString();
      if (mode === 'followup') {
        await followUpApi.create({
          entityType,
          entityRef: form.entityRef,
          followUpType: form.followUpType,
          scheduledAt: isoDate,
          notes: form.notes,
        });
        showToast('Follow-up scheduled successfully.', 'success');
      } else if (mode === 'meeting') {
        await meetingApi.create({
          entityType,
          entityRef: form.entityRef,
          title: form.title || 'Client Discussion',
          meetingType: form.meetingType,
          location: form.location,
          scheduledAt: isoDate,
          notes: form.notes,
        });
        showToast('Meeting scheduled successfully.', 'success');
      } else if (mode === 'visit') {
        await siteVisitApi.create({
          entityType,
          entityRef: form.entityRef,
          projectName: form.projectName || 'Site Visit',
          location: form.location,
          scheduledAt: isoDate,
          notes: form.notes,
        });
        showToast('Site visit planned successfully.', 'success');
      }
      onSaved?.();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const heading =
    mode === 'followup' ? 'Schedule Follow-up' : mode === 'visit' ? 'Plan Site Visit' : 'Schedule Meeting';

  return (
    <Modal open={open} title={heading} onClose={onClose} width={540}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid-2">
          <div className="form-field">
            <label>Client Type</label>
            <select
              className="select"
              value={entityType}
              onChange={(e) => {
                const nextType = e.target.value;
                setEntityType(nextType);
                const list = nextType === 'Lead' ? leads : prospects;
                setForm((prev) => ({ ...prev, entityRef: list[0]?._id || '' }));
              }}
            >
              <option value="Lead">Lead</option>
              <option value="Prospect">Prospect</option>
            </select>
          </div>

          <div className="form-field">
            <label>Select {entityType} *</label>
            <select
              className="select"
              value={form.entityRef}
              onChange={(e) => handleClientChange(e.target.value)}
              required
            >
              <option value="">-- Choose {entityType} --</option>
              {activeList.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.leadId || c.prospectId})
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label>Date &amp; Time *</label>
            <input
              className="input"
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
              required
            />
          </div>

          {mode === 'followup' && (
            <div className="form-field">
              <label>Follow-up Type</label>
              <select
                className="select"
                value={form.followUpType}
                onChange={(e) => setForm({ ...form, followUpType: e.target.value })}
              >
                {FOLLOWUP_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}

          {mode === 'meeting' && (
            <>
              <div className="form-field">
                <label>Meeting Mode</label>
                <select
                  className="select"
                  value={form.meetingType}
                  onChange={(e) => setForm({ ...form, meetingType: e.target.value })}
                >
                  {MEETING_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Meeting Title</label>
                <input
                  className="input"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Project Discussion / Price Negotiation"
                />
              </div>
              <div className="form-field">
                <label>Location / Link</label>
                <input
                  className="input"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Office / Site / Google Meet"
                />
              </div>
            </>
          )}

          {mode === 'visit' && (
            <>
              <div className="form-field">
                <label>Project Name *</label>
                <input
                  className="input"
                  value={form.projectName}
                  onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                  placeholder="e.g. DLF SPR / Skymark City"
                  required
                />
              </div>
              <div className="form-field">
                <label>Site Location</label>
                <input
                  className="input"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Sector 76, Gurugram"
                />
              </div>
            </>
          )}
        </div>

        <div className="form-field">
          <label>Notes / Agenda</label>
          <textarea
            className="textarea"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Key discussion points, pickup details, brochure..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Scheduling...' : heading}
          </button>
        </div>
      </form>
    </Modal>
  );
}
