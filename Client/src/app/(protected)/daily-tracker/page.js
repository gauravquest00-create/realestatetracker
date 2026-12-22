'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { reportApi } from '../../../services/api/reportApi';
import { useToast } from '../../../contexts/ToastContext';
import StatusBadge from '../../../components/common/StatusBadge';
import '../prospects/prospects.css';
import './daily-tracker.css';

const PROPERTY_TYPES = ['Plot', 'Apartment', 'Villa', 'Builder Floor', 'Commercial', 'SCO', 'Farmhouse', 'Other'];
const SOURCES = ['Cold Call', 'Website', 'Reference', 'Ads', 'Walk-in', 'Broker Network', 'Portal', 'Other'];
const FOLLOWUP_TYPES = ['Call', 'WhatsApp', 'Meeting', 'Site Visit', 'Email'];

function toLocalDateTimeInput(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function createEmptyProspect() {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    phone: '',
    propertyType: 'Plot',
    projectName: '',
    location: '',
    budget: '',
    source: 'Cold Call',
    nextFollowUpAt: '',
    followUpType: 'Call',
    notes: '',
    isLead: false,
    leadType: 'Hot',
    prospectRef: null,
    prospectId: '',
    leadRef: null,
    leadId: '',
    followUpRef: null,
    followUpId: '',
  };
}

export default function DailyTrackerPage() {
  const { showToast } = useToast();
  const [dateKey, setDateKey] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [calls, setCalls] = useState(0);
  const [callsTarget, setCallsTarget] = useState(15);
  const [totalProspects, setTotalProspects] = useState(0);
  const [prospectEntries, setProspectEntries] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [tomorrowsPlan, setTomorrowsPlan] = useState('');
  const [checklist, setChecklist] = useState({
    dailyCallsDone: false,
    newProspectsAdded: false,
    followUpsCompleted: false,
    meetingsScheduled: false,
    siteVisitsDone: false,
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [countViaTodayCreation, setCountViaTodayCreation] = useState(false);
  const [createdTodayList, setCreatedTodayList] = useState([]);

  const load = useCallback(async () => {
    try {
      const [repRes, histRes] = await Promise.all([reportApi.getDaily(dateKey), reportApi.history(14)]);
      const r = repRes.data;
      setReport(r);
      setCalls(r.metrics?.calls || 0);
      setCallsTarget(r.callsTarget || 15);
      const savedEntries = Array.isArray(r.prospectEntries)
        ? r.prospectEntries.map((item, idx) => ({
            localKey: item._id || `saved-${idx}`,
            name: item.name || '',
            phone: item.phone || '',
            propertyType: item.propertyType || 'Plot',
            projectName: item.projectName || '',
            location: item.location || '',
            budget: item.budget || '',
            source: item.source || 'Cold Call',
            nextFollowUpAt: toLocalDateTimeInput(item.nextFollowUpAt),
            followUpType: item.followUpType || 'Call',
            notes: item.notes || '',
            isLead: Boolean(item.isLead || item.leadId),
            leadType: item.leadType || 'Hot',
            prospectRef: item.prospectRef || null,
            prospectId: item.prospectId || '',
            leadRef: item.leadRef || null,
            leadId: item.leadId || '',
            followUpRef: item.followUpRef || null,
            followUpId: item.followUpId || '',
          }))
        : [];
      setProspectEntries(savedEntries);
      const createdList = Array.isArray(r.createdTodayProspects) ? r.createdTodayProspects : [];
      setCreatedTodayList(createdList);
      setTotalProspects(r.reportedTotalProspects ?? (savedEntries.length || createdList.length));
      setRemarks(r.dailyRemarks || '');
      setTomorrowsPlan(r.tomorrowsPlan || '');
      setChecklist({
        dailyCallsDone: Boolean(r.checklist?.dailyCallsDone || (r.metrics?.calls || 0) >= (r.callsTarget || 15)),
        newProspectsAdded: Boolean(r.checklist?.newProspectsAdded || (r.metrics?.newProspects || 0) >= (r.prospectTargetMin || 4)),
        followUpsCompleted: Boolean(r.checklist?.followUpsCompleted),
        meetingsScheduled: Boolean(r.checklist?.meetingsScheduled),
        siteVisitsDone: Boolean(r.checklist?.siteVisitsDone),
      });
      setFormError('');
      setHistory(histRes.data.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [dateKey, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddProspectRow = () => {
    setFormError('');
    setProspectEntries((prev) => [...prev, createEmptyProspect()]);
  };

  const handleAddMissingRows = (count) => {
    setFormError('');
    const extras = Array.from({ length: count }, () => createEmptyProspect());
    setProspectEntries((prev) => [...prev, ...extras]);
  };

  const handleRemoveProspectRow = (localKey) => {
    setFormError('');
    setProspectEntries((prev) => prev.filter((item) => item.localKey !== localKey));
  };

  const handleEntryChange = (localKey, field, value) => {
    setFormError('');
    setProspectEntries((prev) =>
      prev.map((item) => (item.localKey === localKey ? { ...item, [field]: value } : item))
    );
  };

  const handleSyncTodayCreated = () => {
    setFormError('');
    setCountViaTodayCreation(true);
    setProspectEntries((prev) => {
      const existingIds = new Set(prev.map((p) => String(p.prospectRef || '')));
      const additions = createdTodayList
        .filter((p) => !existingIds.has(String(p._id)))
        .map((p) => ({
          localKey: `created-${p._id}`,
          name: p.name || '',
          phone: p.phone || '',
          propertyType: p.propertyType || 'Plot',
          projectName: p.projectName || '',
          location: p.preferredLocation || p.location || '',
          budget: p.budget || '',
          source: p.source || 'Cold Call',
          nextFollowUpAt: '',
          followUpType: 'Call',
          notes: p.notes || '',
          isLead: Boolean(p.convertedLead || p.convertedLeadId),
          leadType: p.temperature || 'Warm',
          prospectRef: p._id,
          prospectId: p.prospectId || '',
          leadRef: p.convertedLead || null,
          leadId: p.convertedLeadId || '',
          followUpRef: null,
          followUpId: '',
        }));
      const merged = [...prev, ...additions];
      setTotalProspects(merged.length);
      return merged;
    });
    showToast(`Synced ${createdTodayList.length} prospect(s) created on ${dateKey}. Calls remain manual.`, 'success');
  };

  const expectedProspects = Math.max(0, Number(totalProspects) || 0);
  const addedCount = prospectEntries.length;
  const isOverCount = !countViaTodayCreation && addedCount > expectedProspects;
  const isUnderCount = !countViaTodayCreation && addedCount < expectedProspects;
  const hasCountMismatch = isOverCount || isUnderCount;

  const newLeadsPlanned = prospectEntries.filter((p) => p.isLead && !p.leadRef).length;
  const newFollowUpsPlanned = prospectEntries.filter((p) => p.nextFollowUpAt && !p.followUpRef).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (isOverCount) {
      const msg = `Missing element: You entered Total Prospects as ${expectedProspects}, but added ${addedCount} prospect(s). Please update Total Prospects to ${addedCount} or remove ${addedCount - expectedProspects} prospect(s).`;
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }

    if (isUnderCount) {
      const msg = `Missing prospect entries: You entered Total Prospects as ${expectedProspects}, but added only ${addedCount} prospect(s). Please add ${expectedProspects - addedCount} more prospect(s) or set Total Prospects to ${addedCount}.`;
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }

    for (let i = 0; i < prospectEntries.length; i += 1) {
      const row = prospectEntries[i];
      if (!row.name.trim()) {
        const msg = `Prospect #${i + 1}: Please enter Prospect Name.`;
        setFormError(msg);
        showToast(msg, 'error');
        return;
      }
      if (!row.phone.trim()) {
        const msg = `Prospect #${i + 1} (${row.name}): Please enter Contact / Phone Number.`;
        setFormError(msg);
        showToast(msg, 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await reportApi.submitDaily({
        dateKey,
        calls: Number(calls) || 0,
        callsTarget: Number(callsTarget) || 15,
        countViaTodayCreation,
        totalProspects: countViaTodayCreation ? Math.max(createdTodayList.length, addedCount) : expectedProspects,
        prospectEntries: prospectEntries.map((row) => ({
          name: row.name.trim(),
          phone: row.phone.trim(),
          propertyType: row.propertyType,
          projectName: row.projectName.trim(),
          location: row.location.trim(),
          budget: row.budget.trim(),
          source: row.source,
          nextFollowUpAt: row.nextFollowUpAt ? new Date(row.nextFollowUpAt).toISOString() : null,
          followUpType: row.followUpType,
          notes: row.notes.trim(),
          isLead: Boolean(row.isLead),
          leadType: row.leadType,
          prospectRef: row.prospectRef || null,
          leadRef: row.leadRef || null,
          followUpRef: row.followUpRef || null,
        })),
        checklist,
        dailyRemarks: remarks,
        tomorrowsPlan,
      });

      const summary = res.data?.syncSummary;
      if (summary && (summary.prospectsCreated || summary.leadsConverted || summary.followUpsCreated)) {
        showToast(
          `Daily report submitted! Added ${summary.prospectsCreated} prospect(s), converted ${summary.leadsConverted} lead(s), scheduled ${summary.followUpsCreated} follow-up(s).`,
          'success'
        );
      } else {
        showToast('Daily tracker report submitted.', 'success');
      }
      load();
    } catch (err) {
      setFormError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const m = report?.metrics || {};
  const prospectMin = report?.prospectTargetMin || 4;
  const effectiveProspects = Math.max(m.newProspects || 0, addedCount);
  const prospectPct = Math.min(100, Math.round((effectiveProspects / prospectMin) * 100));
  const callsPct = Math.min(100, Math.round(((Number(calls) || 0) / Math.max(1, Number(callsTarget) || 15)) * 100));
  const checkedCount = Object.values(checklist).filter(Boolean).length;
  const checklistPct = Math.round((checkedCount / 5) * 100);

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Daily Tracker &amp; Daily Report</h1>
          <p>Log Total Calls, Total Prospects ({prospectMin}–{report?.prospectTargetMax || 5} target), add prospects directly, auto-convert Leads, and schedule Follow-ups on submit.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input className="input" type="date" value={dateKey} onChange={(e) => setDateKey(e.target.value)} style={{ width: 165 }} />
          {report && <StatusBadge value={report.status} />}
        </div>
      </div>

      {/* Execution Strength Meter */}
      <div className="card dt-strength-card">
        <div className="dt-progress-block">
          <div className="dt-progress-top">
            <span>Daily Prospects Progress</span>
            <span>{effectiveProspects} / {prospectMin} ({prospectPct}%)</span>
          </div>
          <div className="dt-progress-track">
            <div className="dt-progress-fill green" style={{ width: `${prospectPct}%` }} />
          </div>
        </div>
        <div className="dt-progress-block">
          <div className="dt-progress-top">
            <span>Daily Calls Progress</span>
            <span>{calls} / {callsTarget} ({callsPct}%)</span>
          </div>
          <div className="dt-progress-track">
            <div className="dt-progress-fill" style={{ width: `${callsPct}%` }} />
          </div>
        </div>
        <div className="dt-progress-block">
          <div className="dt-progress-top">
            <span>Checklist Discipline</span>
            <span>{checkedCount} / 5 ({checklistPct}%)</span>
          </div>
          <div className="dt-progress-track">
            <div className="dt-progress-fill purple" style={{ width: `${checklistPct}%` }} />
          </div>
        </div>
      </div>

      <div className="dt-metrics">
        <div className="dt-tile"><strong>{m.newProspects || 0}</strong><span>Prospects</span></div>
        <div className="dt-tile"><strong>{calls}</strong><span>Total Calls</span></div>
        <div className="dt-tile"><strong>{m.leadConversions || 0}</strong><span>Leads</span></div>
        <div className="dt-tile"><strong>{m.followUpsCompleted || 0}</strong><span>Follow-ups</span></div>
        <div className="dt-tile"><strong>{m.meetingsCompleted || 0}</strong><span>Meetings</span></div>
        <div className="dt-tile"><strong>{m.dealsClosed || 0}</strong><span>Deals</span></div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Main Daily Report Builder: Total Calls + Total Prospects + Dynamic Add Prospect */}
        <div className="card dt-report-builder">
          <div className="dt-builder-header">
            <div>
              <h2>Daily Report Entry</h2>
              <p>Enter Total Calls and Total Prospects, then add matching prospect details below. Marking a prospect as Lead or adding Next Follow-up syncs automatically when you submit.</p>
            </div>
            <div className="dt-builder-actions">
              <span className={`dt-count-pill ${hasCountMismatch ? 'mismatch' : 'matched'}`}>
                Prospects Added: {addedCount} / {expectedProspects}
              </span>
              <button type="button" className="btn btn-primary" onClick={handleAddProspectRow}>
                + Add Prospect
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              padding: '10px 12px',
              borderRadius: 10,
              background: countViaTodayCreation ? '#eff6ff' : 'var(--bg-subtle)',
              border: `1px solid ${countViaTodayCreation ? '#93c5fd' : 'var(--border-light)'}`,
              marginBottom: 12,
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={countViaTodayCreation}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setCountViaTodayCreation(checked);
                  if (checked) {
                    setTotalProspects(Math.max(createdTodayList.length, prospectEntries.length));
                    setFormError('');
                  }
                }}
              />
              Count prospects via today&apos;s creation ({createdTodayList.length} created on {dateKey}) — calls remain manual
            </label>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSyncTodayCreated}>
              Sync Today&apos;s Created Prospects ({createdTodayList.length})
            </button>
          </div>

          <div className="dt-top-controls">
            <div className="form-field">
              <label>Total Calls Today</label>
              <input
                className="input"
                type="number"
                min="0"
                value={calls}
                onChange={(e) => setCalls(e.target.value)}
                placeholder="e.g. 20"
              />
            </div>
            <div className="form-field">
              <label>Daily Calls Target</label>
              <input
                className="input"
                type="number"
                min="1"
                value={callsTarget}
                onChange={(e) => setCallsTarget(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Total Prospects Today</label>
              <input
                className={`input ${hasCountMismatch ? 'dt-input-error' : ''}`}
                type="number"
                min="0"
                value={totalProspects}
                onChange={(e) => {
                  setFormError('');
                  setTotalProspects(e.target.value);
                }}
                placeholder="e.g. 4"
              />
            </div>
          </div>

          {/* Count Mismatch Warning Banner */}
          {isOverCount && (
            <div className="dt-mismatch-banner error">
              <div>
                <strong>Missing Element / Count Mismatch:</strong> You filled <strong>Total Prospects = {expectedProspects}</strong>, but added <strong>{addedCount} prospect(s)</strong>. Please fill the Total Prospects number according to the added prospects ({addedCount}) or remove {addedCount - expectedProspects} entry.
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setTotalProspects(addedCount);
                  setFormError('');
                }}
              >
                Set Total Prospects to {addedCount}
              </button>
            </div>
          )}

          {isUnderCount && (
            <div className="dt-mismatch-banner warn">
              <div>
                <strong>Missing Prospect Details:</strong> You filled <strong>Total Prospects = {expectedProspects}</strong>, but added only <strong>{addedCount} prospect(s)</strong>. Add {expectedProspects - addedCount} more prospect(s) or adjust Total Prospects to {addedCount}.
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleAddMissingRows(expectedProspects - addedCount)}
                >
                  + Add {expectedProspects - addedCount} Prospect{expectedProspects - addedCount > 1 ? 's' : ''}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setTotalProspects(addedCount);
                    setFormError('');
                  }}
                >
                  Set Total to {addedCount}
                </button>
              </div>
            </div>
          )}

          {formError && !hasCountMismatch && (
            <div className="dt-mismatch-banner error">
              <div><strong>Validation Error:</strong> {formError}</div>
            </div>
          )}

          {/* Added Prospects List */}
          {prospectEntries.length === 0 ? (
            <div className="dt-empty-prospects">
              <p>No prospects added to this daily report yet. Click <strong>+ Add Prospect</strong> to log today’s prospects, mark qualified ones as Leads, and set Next Follow-ups.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleAddProspectRow}>
                + Add First Prospect
              </button>
            </div>
          ) : (
            <div className="dt-prospect-list">
              {prospectEntries.map((item, idx) => {
                const isSynced = Boolean(item.prospectRef);
                return (
                  <div key={item.localKey} className={`dt-prospect-card ${item.isLead ? 'is-lead' : ''}`}>
                    <div className="dt-prospect-card-head">
                      <div className="dt-prospect-title">
                        <span className="dt-prospect-index">Prospect #{idx + 1}</span>
                        {item.prospectId && (
                          <Link href={`/prospects/${item.prospectRef}`} className="dt-sync-badge prospect">
                            {item.prospectId}
                          </Link>
                        )}
                        {item.leadId ? (
                          <Link href={`/leads/${item.leadRef}`} className="dt-sync-badge lead">
                            Lead {item.leadId}
                          </Link>
                        ) : item.isLead ? (
                          <span className="dt-sync-badge pending-lead">Will Convert to Lead</span>
                        ) : null}
                        {item.followUpId ? (
                          <Link href={`/follow-ups/${item.followUpRef}`} className="dt-sync-badge followup">
                            Follow-up {item.followUpId}
                          </Link>
                        ) : item.nextFollowUpAt ? (
                          <span className="dt-sync-badge pending-followup">Will Add Follow-up</span>
                        ) : null}
                      </div>

                      {!isSynced && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRemoveProspectRow(item.localKey)}
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="dt-prospect-grid">
                      <div className="form-field">
                        <label>Prospect Name *</label>
                        <input
                          className="input"
                          value={item.name}
                          onChange={(e) => handleEntryChange(item.localKey, 'name', e.target.value)}
                          placeholder="Client full name"
                          disabled={isSynced}
                        />
                      </div>

                      <div className="form-field">
                        <label>Contact / Phone *</label>
                        <input
                          className="input"
                          value={item.phone}
                          onChange={(e) => handleEntryChange(item.localKey, 'phone', e.target.value)}
                          placeholder="+91 98765 43210"
                          disabled={isSynced}
                        />
                      </div>

                      <div className="form-field">
                        <label>Property Type</label>
                        <select
                          className="select"
                          value={item.propertyType}
                          onChange={(e) => handleEntryChange(item.localKey, 'propertyType', e.target.value)}
                          disabled={isSynced}
                        >
                          {PROPERTY_TYPES.map((pt) => (
                            <option key={pt} value={pt}>{pt}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>Project Name</label>
                        <input
                          className="input"
                          value={item.projectName}
                          onChange={(e) => handleEntryChange(item.localKey, 'projectName', e.target.value)}
                          placeholder="e.g. DLF SPR / Skymark"
                          disabled={isSynced}
                        />
                      </div>

                      <div className="form-field">
                        <label>Location</label>
                        <input
                          className="input"
                          value={item.location}
                          onChange={(e) => handleEntryChange(item.localKey, 'location', e.target.value)}
                          placeholder="e.g. SPR, Gurugram"
                          disabled={isSynced}
                        />
                      </div>

                      <div className="form-field">
                        <label>Budget</label>
                        <input
                          className="input"
                          value={item.budget}
                          onChange={(e) => handleEntryChange(item.localKey, 'budget', e.target.value)}
                          placeholder="e.g. ₹60L - ₹80L"
                          disabled={isSynced}
                        />
                      </div>

                      <div className="form-field">
                        <label>Source</label>
                        <select
                          className="select"
                          value={item.source}
                          onChange={(e) => handleEntryChange(item.localKey, 'source', e.target.value)}
                          disabled={isSynced}
                        >
                          {SOURCES.map((src) => (
                            <option key={src} value={src}>{src}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>Next Follow-up (Date &amp; Time)</label>
                        <input
                          className="input"
                          type="datetime-local"
                          value={item.nextFollowUpAt}
                          onChange={(e) => handleEntryChange(item.localKey, 'nextFollowUpAt', e.target.value)}
                          disabled={Boolean(item.followUpRef)}
                        />
                      </div>

                      {item.nextFollowUpAt && (
                        <div className="form-field">
                          <label>Follow-up Mode</label>
                          <select
                            className="select"
                            value={item.followUpType}
                            onChange={(e) => handleEntryChange(item.localKey, 'followUpType', e.target.value)}
                            disabled={Boolean(item.followUpRef)}
                          >
                            {FOLLOWUP_TYPES.map((ft) => (
                              <option key={ft} value={ft}>{ft}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="form-field">
                        <label>Notes / Requirement</label>
                        <input
                          className="input"
                          value={item.notes}
                          onChange={(e) => handleEntryChange(item.localKey, 'notes', e.target.value)}
                          placeholder="Plot size, timeline, remarks..."
                          disabled={isSynced}
                        />
                      </div>
                    </div>

                    {/* This is a Lead toggle row */}
                    <div className="dt-lead-row">
                      <label className="dt-lead-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(item.isLead)}
                          onChange={(e) => handleEntryChange(item.localKey, 'isLead', e.target.checked)}
                          disabled={Boolean(item.leadRef)}
                        />
                        <span>
                          <strong>This is a Lead</strong>
                          <small> — Automatically convert Prospect to Lead on Daily Report submit</small>
                        </span>
                      </label>

                      {item.isLead && (
                        <div className="dt-lead-temp">
                          <span>Lead Type:</span>
                          <select
                            className="select"
                            value={item.leadType}
                            onChange={(e) => handleEntryChange(item.localKey, 'leadType', e.target.value)}
                            disabled={Boolean(item.leadRef)}
                            style={{ width: 110 }}
                          >
                            <option value="Hot">Hot</option>
                            <option value="Warm">Warm</option>
                            <option value="Cold">Cold</option>
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddProspectRow}>
                  + Add Another Prospect
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Checklist + Remarks */}
        <div className="dt-body">
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>Daily Checklist (Calls + Prospects + CRM Tasks)</h3>
            <div className="dt-checklist">
              {[
                ['dailyCallsDone', 'Daily Calls Target Completed', `${calls}/${callsTarget} calls`],
                ['newProspectsAdded', 'Daily Prospects Target Added', `${effectiveProspects}/${prospectMin} prospects`],
                ['followUpsCompleted', 'Follow-ups Completed', `${m.followUpsCompleted || 0} done`],
                ['meetingsScheduled', 'Meetings Held / Scheduled', `${m.meetingsCompleted || 0} meetings`],
                ['siteVisitsDone', 'Site Visits Done', `${m.siteVisitsCompleted || 0} visits`],
              ].map(([key, label, countText]) => (
                <label key={key} className="dt-check-item">
                  <span className="dt-check-left">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[key])}
                      onChange={(e) => setChecklist({ ...checklist, [key]: e.target.checked })}
                    />
                    <span>{label}</span>
                  </span>
                  <small style={{ color: 'var(--text-muted)' }}>{countText}</small>
                </label>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0 }}>Remarks &amp; Tomorrow’s Plan</h3>
            <div className="form-field">
              <label>Daily Remarks</label>
              <textarea
                className="textarea"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Key wins, hot client feedback, blockers..."
              />
            </div>
            <div className="form-field">
              <label>Tomorrow’s Plan</label>
              <textarea
                className="textarea"
                value={tomorrowsPlan}
                onChange={(e) => setTomorrowsPlan(e.target.value)}
                placeholder="Priority callbacks, meetings, site visits..."
              />
            </div>
            <button type="submit" className="btn btn-navy" disabled={submitting}>
              {submitting
                ? 'Submitting & Syncing CRM...'
                : `Submit Daily Report${addedCount > 0 ? ` (${addedCount} Prospect${addedCount > 1 ? 's' : ''}${newLeadsPlanned ? ` • ${newLeadsPlanned} Lead${newLeadsPlanned > 1 ? 's' : ''}` : ''}${newFollowUpsPlanned ? ` • ${newFollowUpsPlanned} Follow-up${newFollowUpsPlanned > 1 ? 's' : ''}` : ''})` : ''}`}
            </button>
          </div>
        </div>
      </form>

      <div className="card" style={{ padding: 18 }}>
        <h3 style={{ marginTop: 0 }}>Recent Daily Reports</h3>
        {history.map((h) => (
          <div
            key={h._id}
            onClick={() => setDateKey(h.dateKey)}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '10px 8px',
              borderBottom: '1px solid var(--border-light)',
              fontSize: 13,
              flexWrap: 'wrap',
              gap: 8,
              cursor: 'pointer',
              borderRadius: 8,
            }}
            className="dt-history-row"
          >
            <div>
              <strong>{h.dateKey} ({h.weekday})</strong> — {h.metrics?.newProspects || 0}/{h.prospectTargetMin || 4} prospects • {h.metrics?.calls || 0}/{h.callsTarget || 15} calls • {h.metrics?.leadConversions || 0} leads
              {h.prospectEntries?.length ? ` • ${h.prospectEntries.length} logged in report` : ''}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <StatusBadge value={h.dailyTargetAchieved ? 'Completed' : 'Pending'} />
              <StatusBadge value={h.status} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
