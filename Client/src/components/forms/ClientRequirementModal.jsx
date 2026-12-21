'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Modal from '../common/Modal';
import { PROSPECT_SOURCES, TEMPERATURES } from '../../constants/options';
import './ClientRequirementModal.css';

const PROPERTY_TYPES = ['Plot', 'Apartment', 'Villa', 'Builder Floor', 'Commercial', 'SCO', 'Farmhouse', 'Other'];
const FUNDING_MODES = ['Not Decided', 'Self-Funded', 'Home Loan', 'Self + Loan', 'Investor / Cash', 'NRI Funding'];
const LOAN_STATUSES = ['Not Applicable', 'Yes', 'No', 'In Process'];
const SIZE_UNITS = ['Sq. Yd.', 'Sq. Ft.', 'Sq. Mtr.', 'Marla', 'Kanal', 'Acre', 'BHK'];
const BHK_OPTIONS = ['', '1 BHK', '2 BHK', '3 BHK', '3+1 BHK', '4 BHK', '4+ BHK', 'Plot Only', 'SCO / Shop', 'Office Space', 'Villa'];
const FACING_OPTIONS = ['Any', 'North', 'East', 'North-East', 'Park Facing', 'Corner', 'Main Road', 'South', 'West'];
const FLOOR_OPTIONS = ['Any', 'Ground Floor', 'Lower (1-4)', 'Mid (5-10)', 'High (11+)', 'Top / Penthouse', 'Stilt + 4'];
const POSSESSION_OPTIONS = ['Any', 'Ready to Move', 'Under Construction', 'New Launch', 'Resale'];
const PURPOSES = ['End Use', 'Investment', 'Both', 'Rental Income', 'Not Specified'];
const TIMELINES = ['', 'Immediate (0-1 Month)', '1-3 Months', '3-6 Months', '6-12 Months', '12+ Months'];

export default function ClientRequirementModal({ open, entityType = 'Prospect', initialData, onClose, onSave }) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});
  const [customReqs, setCustomReqs] = useState([]);

  useEffect(() => {
    if (!open || !initialData) return;
    setForm({
      name: initialData.name || '',
      phone: initialData.phone || '',
      email: initialData.email || '',
      source: initialData.source || 'Website',
      currentResidency: initialData.currentResidency || '',
      temperature: initialData.temperature || initialData.leadType || 'Warm',
      budgetMin: initialData.budgetMin || '',
      budgetMax: initialData.budgetMax || '',
      budget: initialData.budget || '',
      fundingMode: initialData.fundingMode || 'Not Decided',
      loanPreApproved: initialData.loanPreApproved || 'Not Applicable',
      propertyType: initialData.propertyType || 'Plot',
      bhkConfig: initialData.bhkConfig || '',
      sizeMin: initialData.sizeMin || '',
      sizeMax: initialData.sizeMax || '',
      sizeUnit: initialData.sizeUnit || 'Sq. Yd.',
      sizeRequirement: initialData.sizeRequirement || '',
      projectName: initialData.projectName || '',
      preferredLocation: initialData.preferredLocation || initialData.location || '',
      facingPreference: initialData.facingPreference || 'Any',
      floorPreference: initialData.floorPreference || 'Any',
      possessionPreference: initialData.possessionPreference || 'Any',
      buyingPurpose: initialData.buyingPurpose || 'End Use',
      purchaseTimeline: initialData.purchaseTimeline || '',
      notes: initialData.notes || '',
    });
    setCustomReqs(
      Array.isArray(initialData.additionalRequirements) && initialData.additionalRequirements.length > 0
        ? initialData.additionalRequirements.map((r, i) => ({ id: `${i}-${Date.now()}`, label: r.label || '', value: r.value || '' }))
        : []
    );
  }, [open, initialData]);

  const setField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const addCustomReq = () => {
    setCustomReqs((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, label: '', value: '' }]);
  };

  const updateCustomReq = (id, key, val) => {
    setCustomReqs((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: val } : r)));
  };

  const removeCustomReq = (id) => {
    setCustomReqs((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const autoBudget =
        form.budgetMin || form.budgetMax
          ? [form.budgetMin, form.budgetMax].filter(Boolean).join(' – ')
          : form.budget;
      const autoSize =
        form.sizeMin || form.sizeMax
          ? `${[form.sizeMin, form.sizeMax].filter(Boolean).join('–')} ${form.sizeUnit}`
          : form.sizeRequirement;

      const payload = {
        ...form,
        budget: autoBudget,
        sizeRequirement: autoSize,
        location: form.preferredLocation || initialData.location || '',
        additionalRequirements: customReqs
          .filter((r) => r.label.trim() || r.value.trim())
          .map((r) => ({ label: r.label.trim(), value: r.value.trim() })),
      };
      if (entityType === 'Lead') {
        payload.leadType = form.temperature;
      }
      await onSave(payload);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={`Edit ${entityType} & Full Requirements`} onClose={onClose} width={720}>
      <form onSubmit={handleSubmit} className="crm-req-form">
        <div className="crm-req-section">
          <h4>Client Details &amp; Residency</h4>
          <div className="crm-req-grid">
            <div className="form-field">
              <label>Client Name *</label>
              <input className="input" value={form.name || ''} onChange={(e) => setField('name', e.target.value)} required />
            </div>
            <div className="form-field">
              <label>Phone *</label>
              <input className="input" value={form.phone || ''} onChange={(e) => setField('phone', e.target.value)} required />
            </div>
            <div className="form-field">
              <label>Email</label>
              <input className="input" type="email" value={form.email || ''} onChange={(e) => setField('email', e.target.value)} placeholder="client@email.com" />
            </div>
            <div className="form-field">
              <label>Current Residency / City</label>
              <input className="input" value={form.currentResidency || ''} onChange={(e) => setField('currentResidency', e.target.value)} placeholder="e.g. Sector 45, Gurugram / NRI" />
            </div>
            <div className="form-field">
              <label>Priority</label>
              <select className="select" value={form.temperature || 'Warm'} onChange={(e) => setField('temperature', e.target.value)}>
                {TEMPERATURES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            {entityType === 'Prospect' && (
              <div className="form-field">
                <label>Source</label>
                <select className="select" value={form.source || 'Website'} onChange={(e) => setField('source', e.target.value)}>
                  {PROSPECT_SOURCES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="crm-req-section">
          <h4>Budget &amp; Funding Preference</h4>
          <div className="crm-req-grid">
            <div className="form-field">
              <label>Min Budget</label>
              <input className="input" value={form.budgetMin || ''} onChange={(e) => setField('budgetMin', e.target.value)} placeholder="e.g. ₹60 Lakh" />
            </div>
            <div className="form-field">
              <label>Max Budget</label>
              <input className="input" value={form.budgetMax || ''} onChange={(e) => setField('budgetMax', e.target.value)} placeholder="e.g. ₹95 Lakh" />
            </div>
            <div className="form-field">
              <label>Funding Mode</label>
              <select className="select" value={form.fundingMode || 'Not Decided'} onChange={(e) => setField('fundingMode', e.target.value)}>
                {FUNDING_MODES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Loan Pre-Approved</label>
              <select className="select" value={form.loanPreApproved || 'Not Applicable'} onChange={(e) => setField('loanPreApproved', e.target.value)}>
                {LOAN_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="crm-req-section">
          <h4>Property, Size &amp; Location Preferences</h4>
          <div className="crm-req-grid">
            <div className="form-field">
              <label>Property Type</label>
              <select className="select" value={form.propertyType || 'Plot'} onChange={(e) => setField('propertyType', e.target.value)}>
                {PROPERTY_TYPES.map((pt) => <option key={pt}>{pt}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Configuration (BHK / Type)</label>
              <select className="select" value={form.bhkConfig || ''} onChange={(e) => setField('bhkConfig', e.target.value)}>
                {BHK_OPTIONS.map((b) => <option key={b || 'none'} value={b}>{b || '-- Select --'}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Min Size</label>
              <input className="input" value={form.sizeMin || ''} onChange={(e) => setField('sizeMin', e.target.value)} placeholder="e.g. 150" />
            </div>
            <div className="form-field">
              <label>Max Size</label>
              <input className="input" value={form.sizeMax || ''} onChange={(e) => setField('sizeMax', e.target.value)} placeholder="e.g. 250" />
            </div>
            <div className="form-field">
              <label>Size Unit</label>
              <select className="select" value={form.sizeUnit || 'Sq. Yd.'} onChange={(e) => setField('sizeUnit', e.target.value)}>
                {SIZE_UNITS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Preferred Location / Sector</label>
              <input className="input" value={form.preferredLocation || ''} onChange={(e) => setField('preferredLocation', e.target.value)} placeholder="e.g. SPR / Dwarka Expwy" />
            </div>
            <div className="form-field">
              <label>Target Project Name</label>
              <input className="input" value={form.projectName || ''} onChange={(e) => setField('projectName', e.target.value)} placeholder="e.g. DLF / Skymark" />
            </div>
            <div className="form-field">
              <label>Facing Preference</label>
              <select className="select" value={form.facingPreference || 'Any'} onChange={(e) => setField('facingPreference', e.target.value)}>
                {FACING_OPTIONS.map((f) => <option key={f}>{f}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Floor Preference</label>
              <select className="select" value={form.floorPreference || 'Any'} onChange={(e) => setField('floorPreference', e.target.value)}>
                {FLOOR_OPTIONS.map((fl) => <option key={fl}>{fl}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Possession Status</label>
              <select className="select" value={form.possessionPreference || 'Any'} onChange={(e) => setField('possessionPreference', e.target.value)}>
                {POSSESSION_OPTIONS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Buying Purpose</label>
              <select className="select" value={form.buyingPurpose || 'End Use'} onChange={(e) => setField('buyingPurpose', e.target.value)}>
                {PURPOSES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Purchase Timeline</label>
              <select className="select" value={form.purchaseTimeline || ''} onChange={(e) => setField('purchaseTimeline', e.target.value)}>
                {TIMELINES.map((tl) => <option key={tl || 'any'} value={tl}>{tl || '-- Select Timeline --'}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="crm-req-section">
          <div className="crm-req-head-row">
            <h4>Other Custom Requirements (Vastu, Parking, School, etc.)</h4>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomReq}>
              <Plus size={14} /> Add Requirement
            </button>
          </div>
          {customReqs.length === 0 ? (
            <p className="crm-req-empty">No extra custom requirements added yet.</p>
          ) : (
            <div className="crm-custom-list">
              {customReqs.map((row) => (
                <div key={row.id} className="crm-custom-row">
                  <input
                    className="input"
                    value={row.label}
                    onChange={(e) => updateCustomReq(row.id, 'label', e.target.value)}
                    placeholder="Requirement (e.g. Vastu / Parking)"
                  />
                  <input
                    className="input"
                    value={row.value}
                    onChange={(e) => updateCustomReq(row.id, 'value', e.target.value)}
                    placeholder="Preference (e.g. North-East / 2 Covered)"
                  />
                  <button type="button" className="icon-action-btn danger" onClick={() => removeCustomReq(row.id)} aria-label="Remove">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="form-field">
          <label>Additional Notes</label>
          <textarea className="textarea" value={form.notes || ''} onChange={(e) => setField('notes', e.target.value)} placeholder="Decision makers, family preferences, payment terms..." />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : `Save ${entityType} Requirements`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
