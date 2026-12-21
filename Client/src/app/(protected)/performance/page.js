'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Calendar, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { performanceApi } from '../../../services/api/performanceApi';
import { useToast } from '../../../contexts/ToastContext';
import DonutScore from '../../../components/charts/DonutScore';
import WeeklyBarChart from '../../../components/charts/WeeklyBarChart';
import StatusBadge from '../../../components/common/StatusBadge';
import ActivityTimeline from '../../../components/timeline/ActivityTimeline';
import { formatInrCompact, formatIstTime } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './performance.css';

function shiftDateKey(dateKey, deltaDays) {
  const base = new Date(`${dateKey}T12:00:00+05:30`);
  if (Number.isNaN(base.getTime())) return dateKey;
  base.setDate(base.getDate() + deltaDays);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function PerformancePage() {
  const { showToast } = useToast();
  const [viewMode, setViewMode] = useState('thisWeek'); // thisWeek | lastWeek | monthly | dayRecap
  const [weekDate, setWeekDate] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [dayRecap, setDayRecap] = useState(null);
  const [loadingDay, setLoadingDay] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const recapRef = useRef(null);

  const loadAnalytics = useCallback(async () => {
    try {
      const params = {
        range: viewMode === 'monthly' ? 'monthly' : 'weekly',
        cycle: viewMode === 'lastWeek' ? 'previous' : 'current',
        weekDate: viewMode === 'thisWeek' && weekDate ? weekDate : '',
      };
      const res = await performanceApi.getAnalytics(params);
      setData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [viewMode, weekDate, showToast]);

  const loadDayRecap = useCallback(async (dateKey) => {
    setLoadingDay(true);
    try {
      const res = await performanceApi.getDayRecap(dateKey);
      setDayRecap(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingDay(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (viewMode !== 'dayRecap') {
      loadAnalytics();
    }
  }, [viewMode, loadAnalytics]);

  useEffect(() => {
    if (viewMode === 'dayRecap') {
      loadDayRecap(selectedDate);
    }
  }, [viewMode, selectedDate, loadDayRecap]);

  const openSpecificDay = (dateKey) => {
    setSelectedDate(dateKey);
    setViewMode('dayRecap');
    setTimeout(() => {
      recapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const openSpecificWeek = (startKey) => {
    setWeekDate(startKey);
    setViewMode('thisWeek');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuditNow = async () => {
    setAuditing(true);
    try {
      await performanceApi.triggerWeeklyAudit();
      showToast('Weekly audit snapshot updated.', 'success');
      loadAnalytics();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAuditing(false);
    }
  };

  const cw = data?.currentWeek;
  const w = data?.weights || { prospectGeneration: 30, followUpDiscipline: 20, meetingsAndVisits: 20, dealsAndRevenue: 20, reportingDiscipline: 10 };
  const s = cw?.scores || {};

  const barItems = (data?.history || []).map((h, i) => ({
    label: `W${i + 1}`,
    prospects: h.totals?.prospects || 0,
    leads: h.totals?.leadsConverted || 0,
  }));

  const weightRows = [
    { label: `Prospect Generation (${w.prospectGeneration}%)`, score: s.prospectGeneration || 0, color: '#22c55e' },
    { label: `Follow-up Discipline (${w.followUpDiscipline}%)`, score: s.followUpDiscipline || 0, color: '#2563eb' },
    { label: `Meetings & Site Visits (${w.meetingsAndVisits}%)`, score: s.meetingsAndVisits || 0, color: '#8b5cf6' },
    { label: `Deals & Revenue (${w.dealsAndRevenue}%)`, score: s.dealsAndRevenue || 0, color: '#f59e0b' },
    { label: `Reporting Discipline (${w.reportingDiscipline}%)`, score: s.reportingDiscipline || 0, color: '#10b981' },
  ];

  return (
    <div className="perf-wide-wrap">
      <div className="module-header">
        <div>
          <h1>Performance &amp; Deep Analytics</h1>
          <p>Inspect This Week, Last Week (Tue–Sun), Monthly trends, or pick any exact date for a complete Day Recap.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-navy btn-sm" onClick={handleAuditNow} disabled={auditing}>
            {auditing ? 'Running...' : 'Run Weekly Audit'}
          </button>
        </div>
      </div>

      {/* Mode Switcher + Exact Date Picker Bar */}
      <div className="card perf-filter-bar">
        <div className="perf-mode-tabs">
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'thisWeek' && !weekDate ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setWeekDate(''); setViewMode('thisWeek'); }}
          >
            This Week
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'lastWeek' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setWeekDate(''); setViewMode('lastWeek'); }}
          >
            Last Week (Tue–Sun)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'monthly' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setWeekDate(''); setViewMode('monthly'); }}
          >
            Monthly
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'dayRecap' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('dayRecap')}
          >
            <Calendar size={14} /> Single Day Recap
          </button>
        </div>

        <div className="perf-date-picker-group">
          <button
            type="button"
            className="icon-action-btn"
            title="Previous Day"
            onClick={() => openSpecificDay(shiftDateKey(selectedDate, -1))}
          >
            <ChevronLeft size={16} />
          </button>
          <input
            type="date"
            className="input perf-date-input"
            value={selectedDate}
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              setSelectedDate(val);
              setViewMode('dayRecap');
            }}
          />
          <button
            type="button"
            className="icon-action-btn"
            title="Next Day"
            onClick={() => openSpecificDay(shiftDateKey(selectedDate, 1))}
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => openSpecificWeek(selectedDate)}
            title="View the Tue–Sun operating week containing this date"
          >
            Week of Date
          </button>
        </div>
      </div>

      {/* SINGLE DAY DETAILED RECAP VIEW */}
      {viewMode === 'dayRecap' ? (
        <div ref={recapRef} className="perf-day-recap" style={{ scrollMarginTop: 76 }}>
          {loadingDay || !dayRecap ? (
            <div className="card" style={{ padding: 24 }}>Loading recap for {selectedDate}...</div>
          ) : (
            <>
              <div className="card perf-day-hero">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0 }}>{dayRecap.weekday}, {dayRecap.dateKey}</h2>
                    <StatusBadge value={dayRecap.isMondayReview ? 'Review Day' : dayRecap.summary.dailyProspectAchieved ? 'Completed' : 'Pending'} />
                    <StatusBadge value={dayRecap.summary.reportStatus} />
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                    Complete daily activity breakdown — prospects added, leads converted, calls, follow-ups, meetings, site visits, and deals.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openSpecificWeek(dayRecap.dateKey)}>
                    View This Date’s Week (Tue–Sun)
                  </button>
                  <Link href="/daily-tracker" className="btn btn-primary btn-sm">
                    Open Daily Tracker
                  </Link>
                </div>
              </div>

              <div className="perf-kpi-strip">
                <div className="perf-kpi-box">
                  <small>Prospects Added</small>
                  <strong>{dayRecap.summary.prospectsCount} / {dayRecap.targets.dailyProspectMin}</strong>
                  <span>{dayRecap.summary.dailyProspectAchieved ? 'Daily Target Hit' : `Target: ${dayRecap.targets.dailyProspectMin}–${dayRecap.targets.dailyProspectMax}`}</span>
                </div>
                <div className="perf-kpi-box">
                  <small>Calls Logged</small>
                  <strong>{dayRecap.summary.callsCount} / {dayRecap.targets.dailyCallsTarget}</strong>
                  <span>{dayRecap.summary.dailyCallsAchieved ? 'Calls Target Hit' : 'From Daily Report'}</span>
                </div>
                <div className="perf-kpi-box">
                  <small>Leads Converted</small>
                  <strong>{dayRecap.summary.leadsCount}</strong>
                  <span>Qualified on {dayRecap.shortWeekday}</span>
                </div>
                <div className="perf-kpi-box">
                  <small>Follow-ups / Visits</small>
                  <strong>{dayRecap.summary.followUpsCompleted}/{dayRecap.summary.followUpsTotal}</strong>
                  <span>{dayRecap.summary.meetingsCount} Mtgs • {dayRecap.summary.siteVisitsCount} Visits</span>
                </div>
                <div className="perf-kpi-box">
                  <small>Deals &amp; Revenue</small>
                  <strong>{dayRecap.summary.dealsCount} Deals</strong>
                  <span>{formatInrCompact(dayRecap.summary.revenue || 0)}</span>
                </div>
              </div>

              {(dayRecap.summary.dailyRemarks || dayRecap.summary.tomorrowsPlan) && (
                <div className="card" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                  <div>
                    <small style={{ color: 'var(--text-muted)', fontWeight: 700 }}>DAILY REMARKS</small>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>{dayRecap.summary.dailyRemarks || '—'}</p>
                  </div>
                  <div>
                    <small style={{ color: 'var(--text-muted)', fontWeight: 700 }}>NEXT DAY PLAN</small>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>{dayRecap.summary.tomorrowsPlan || '—'}</p>
                  </div>
                </div>
              )}

              <div className="perf-day-sections">
                {/* Prospects Added */}
                <div className="card perf-day-card">
                  <h3>Prospects Added ({dayRecap.prospects.length})</h3>
                  {dayRecap.prospects.length === 0 ? (
                    <p className="perf-empty">No prospects added on {dayRecap.dateKey}.</p>
                  ) : (
                    dayRecap.prospects.map((p) => (
                      <Link key={p._id} href={`/prospects/${p._id}`} className="perf-recap-item">
                        <div>
                          <strong>{p.prospectId} — {p.name}</strong>
                          <small>{p.phone} • {p.propertyType}{p.projectName ? ` • ${p.projectName}` : ''}{p.budget ? ` • ${p.budget}` : ''}</small>
                        </div>
                        <StatusBadge value={p.status} />
                      </Link>
                    ))
                  )}
                </div>

                {/* Leads Converted */}
                <div className="card perf-day-card">
                  <h3>Leads Converted ({dayRecap.leads.length})</h3>
                  {dayRecap.leads.length === 0 ? (
                    <p className="perf-empty">No leads converted on {dayRecap.dateKey}.</p>
                  ) : (
                    dayRecap.leads.map((l) => (
                      <Link key={l._id} href={`/leads/${l._id}`} className="perf-recap-item">
                        <div>
                          <strong>{l.leadId} — {l.name}</strong>
                          <small>From {l.prospectId} • {l.phone}{l.budget ? ` • ${l.budget}` : ''}</small>
                        </div>
                        <StatusBadge value={l.status} />
                      </Link>
                    ))
                  )}
                </div>

                {/* Follow-ups */}
                <div className="card perf-day-card">
                  <h3>Follow-ups ({dayRecap.followUps.length})</h3>
                  {dayRecap.followUps.length === 0 ? (
                    <p className="perf-empty">No follow-ups scheduled or completed on {dayRecap.dateKey}.</p>
                  ) : (
                    dayRecap.followUps.map((f) => (
                      <Link key={f._id} href={`/follow-ups/${f._id}`} className="perf-recap-item">
                        <div>
                          <strong>{f.followUpId} — {f.clientName} ({f.followUpType})</strong>
                          <small>{formatIstTime(f.scheduledAt)}{f.outcome ? ` • Outcome: ${f.outcome}` : f.notes ? ` • ${f.notes}` : ''}</small>
                        </div>
                        <StatusBadge value={f.status} />
                      </Link>
                    ))
                  )}
                </div>

                {/* Meetings & Site Visits */}
                <div className="card perf-day-card">
                  <h3>Meetings &amp; Site Visits ({dayRecap.meetings.length + dayRecap.siteVisits.length})</h3>
                  {dayRecap.meetings.length + dayRecap.siteVisits.length === 0 ? (
                    <p className="perf-empty">No meetings or site visits on {dayRecap.dateKey}.</p>
                  ) : (
                    <>
                      {dayRecap.meetings.map((m) => (
                        <Link
                          key={m._id}
                          href={m.entityType === 'Lead' && m.entityRef ? `/leads/${m.entityRef}` : '/meetings'}
                          className="perf-recap-item"
                        >
                          <div>
                            <strong>Meeting: {m.title}</strong>
                            <small>{formatIstTime(m.scheduledAt)} • {m.clientName || m.location} ({m.meetingType})</small>
                          </div>
                          <StatusBadge value={m.status} />
                        </Link>
                      ))}
                      {dayRecap.siteVisits.map((v) => (
                        <Link key={v._id} href={`/site-visits/${v._id}`} className="perf-recap-item">
                          <div>
                            <strong>Site Visit: {v.projectName}</strong>
                            <small>{formatIstTime(v.scheduledAt)} • {v.clientName}{v.feedback ? ` • ${v.feedback}` : ''}</small>
                          </div>
                          <StatusBadge value={v.status} />
                        </Link>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {/* Full Day Timeline */}
              <div className="card" style={{ padding: 16 }}>
                <h3 style={{ marginTop: 0 }}>Activity Log on {dayRecap.dateKey} ({dayRecap.activities.length})</h3>
                <ActivityTimeline items={dayRecap.activities} />
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Active Week Context Banner */}
          {cw && (
            <div className="perf-week-banner">
              <div>
                <strong>Showing Operating Week:</strong> {cw.weekStartKey} (Tue) → {cw.weekEndKey} (Sun)
                {data?.isMondayReviewDay && viewMode === 'thisWeek' && !weekDate && (
                  <span style={{ marginLeft: 8, color: 'var(--blue-600)', fontWeight: 700 }}>
                    • Today is Monday Review Day — review & publish this completed week before 11:00 PM IST (auto-publishes at 11 PM).
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <StatusBadge value={cw.status} />
                <Link href={`/performance/${cw.weekKey}`} className="btn btn-primary btn-sm">
                  {cw.status === 'Pending Publish' ? 'Review & Publish →' : 'Open Weekly Report Details →'}
                </Link>
              </div>
            </div>
          )}

          {/* 5-Column Wide KPI Summary */}
          <div className="perf-kpi-strip">
            <div className="perf-kpi-box">
              <small>Weekly Prospects</small>
              <strong>{cw?.totals?.prospects || 0} / {cw?.targets?.weeklyStretch || 30}</strong>
              <span>{cw?.targets?.weeklyMinAchieved ? `Min (${cw?.targets?.weeklyMin}) Achieved` : `Need ${Math.max(0, (cw?.targets?.weeklyMin || 24) - (cw?.totals?.prospects || 0))} for Min`}</span>
            </div>
            <div className="perf-kpi-box">
              <small>Daily Consistency</small>
              <strong>{cw?.targets?.daysAchievedCount || 0} / 6 Days</strong>
              <span>Separate from Weekly Target</span>
            </div>
            <div className="perf-kpi-box">
              <small>Follow-ups Completed</small>
              <strong>{cw?.totals?.followUpsCompleted || 0} / {cw?.totals?.followUpsTotal || 0}</strong>
              <span>Discipline: {s.followUpDiscipline || 0}%</span>
            </div>
            <div className="perf-kpi-box">
              <small>Meetings &amp; Site Visits</small>
              <strong>{(cw?.totals?.meetings || 0) + (cw?.totals?.siteVisits || 0)}</strong>
              <span>{cw?.totals?.meetings || 0} Mtgs • {cw?.totals?.siteVisits || 0} Visits</span>
            </div>
            <div className="perf-kpi-box">
              <small>Conversion &amp; Revenue</small>
              <strong>{data?.overall?.conversionRate || 0}%</strong>
              <span>{formatInrCompact(data?.overall?.totalRevenue || 0)} Revenue</span>
            </div>
          </div>

          {/* 3-Column Analytical Charts & Weighted Score Breakdown */}
          <div className="perf-top-grid">
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ marginTop: 0 }}>Week-by-Week Trend (Prospects vs Leads)</h3>
              <WeeklyBarChart items={barItems.length > 0 ? barItems : [{ label: 'Current', prospects: cw?.totals?.prospects || 0, leads: cw?.totals?.leadsConverted || 0 }]} />
            </div>

            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ marginTop: 0 }}>Weighted Score Progress</h3>
              <div className="perf-weight-list">
                {weightRows.map((row) => (
                  <div key={row.label} className="perf-weight-row">
                    <div className="perf-weight-top">
                      <span>{row.label}</span>
                      <strong>{row.score}%</strong>
                    </div>
                    <div className="perf-weight-track">
                      <div className="perf-weight-fill" style={{ width: `${row.score}%`, background: row.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <h3 style={{ marginTop: 0 }}>Overall Score</h3>
              <DonutScore score={s.overallScore || 0} delta={data?.scoreDelta || 0} />
            </div>
          </div>

          {/* Day-by-Day Operating Week Deep Analysis Table (Clickable Rows -> Day Recap!) */}
          {cw && (
            <div className="card perf-table-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 style={{ margin: 0 }}>Day-by-Day Analysis ({cw.weekStartKey} to {cw.weekEndKey})</h3>
                  <small style={{ color: 'var(--text-muted)' }}>
                    Click any day row to open that day’s complete detailed recap.
                  </small>
                </div>
                <StatusBadge value={cw.targets?.weeklyMinAchieved ? 'Completed' : 'Pending'} />
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="perf-analysis-table">
                  <thead>
                    <tr>
                      <th>Day &amp; Date</th>
                      <th>Prospects</th>
                      <th>Daily Target</th>
                      <th>Calls</th>
                      <th>Leads</th>
                      <th>Follow-ups</th>
                      <th>Meetings</th>
                      <th>Site Visits</th>
                      <th>Daily Report</th>
                      <th>Recap</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(cw.dailyBreakdown || []).map((d) => (
                      <tr key={d.dateKey} className="perf-row-clickable" onClick={() => openSpecificDay(d.dateKey)}>
                        <td><strong>{d.weekday}</strong> <span style={{ color: 'var(--text-muted)' }}>({d.dateKey})</span></td>
                        <td><strong>{d.prospects}</strong> / {d.dailyTargetMin}</td>
                        <td><StatusBadge value={d.dailyTargetAchieved ? 'Completed' : 'Pending'} /></td>
                        <td>{d.calls || 0}</td>
                        <td>{d.leads || 0}</td>
                        <td>{d.followUpsDone || 0} / {d.followUps || 0}</td>
                        <td>{d.meetings || 0}</td>
                        <td>{d.siteVisits || 0}</td>
                        <td><StatusBadge value={d.reportSubmitted ? 'Submitted' : 'Pending'} /></td>
                        <td>
                          <span className="perf-open-link">
                            View <ExternalLink size={12} />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Week-by-Week Historical Snapshots (Clickable Rows -> Load That Week!) */}
          <div className="card perf-table-card">
            <h3 style={{ marginTop: 0 }}>Week-by-Week Historical Snapshots</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="perf-analysis-table">
                <thead>
                  <tr>
                    <th>Operating Week</th>
                    <th>Prospects</th>
                    <th>Weekly Target</th>
                    <th>Leads</th>
                    <th>Meetings + Visits</th>
                    <th>Deals Won</th>
                    <th>Revenue</th>
                    <th>Score</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.history || []).map((h) => (
                    <tr key={h.weekKey} className="perf-row-clickable">
                      <td>
                        <Link href={`/performance/${h.weekKey}`} style={{ color: 'var(--blue-600)', fontWeight: 700, textDecoration: 'none' }}>
                          {h.weekStartKey} → {h.weekEndKey} (Review Mon: {h.reviewMondayKey}) →
                        </Link>
                      </td>
                      <td><strong>{h.totals?.prospects || 0}</strong> / {h.targets?.weeklyMin || 24}</td>
                      <td><StatusBadge value={h.targets?.weeklyMinAchieved ? 'Completed' : 'Pending'} /></td>
                      <td>{h.totals?.leadsConverted || 0}</td>
                      <td>{(h.totals?.meetings || 0) + (h.totals?.siteVisits || 0)}</td>
                      <td>{h.totals?.dealsClosed || 0}</td>
                      <td>{formatInrCompact(h.totals?.revenue || 0)}</td>
                      <td><strong>{h.scores?.overallScore || 0}%</strong></td>
                      <td><StatusBadge value={h.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
