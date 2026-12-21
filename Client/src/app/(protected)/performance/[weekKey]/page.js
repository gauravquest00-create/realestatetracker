'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarDays, CheckCircle2, Clock, Send } from 'lucide-react';
import { performanceApi } from '../../../../services/api/performanceApi';
import { useToast } from '../../../../contexts/ToastContext';
import DonutScore from '../../../../components/charts/DonutScore';
import StatusBadge from '../../../../components/common/StatusBadge';
import ActivityTimeline from '../../../../components/timeline/ActivityTimeline';
import LoadingSkeleton from '../../../../components/common/LoadingSkeleton';
import { formatInrCompact, formatIstDateTime, formatIstTime } from '../../../../utils/formatters';
import '../performance.css';
import './week-detail.css';

export default function WeeklyReportDetailPage() {
  const { weekKey } = useParams();
  const { showToast } = useToast();
  const [report, setReport] = useState(null);
  const [weights, setWeights] = useState(null);
  const [selectedDayKey, setSelectedDayKey] = useState('');
  const [dayRecap, setDayRecap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingDay, setLoadingDay] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishNote, setPublishNote] = useState('');
  const dayPanelRef = useRef(null);

  useEffect(() => {
    setLoading(true);
    performanceApi
      .getWeekDetail(weekKey)
      .then((res) => {
        setReport(res.data.report);
        setWeights(res.data.weights);
        const firstDay = res.data.initialDayRecap?.dateKey || res.data.report?.weekStartKey || '';
        setSelectedDayKey(firstDay);
        setDayRecap(res.data.initialDayRecap || null);
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [weekKey, showToast]);

  const handleSelectDay = useCallback(
    async (dateKey, shouldScroll = false) => {
      setSelectedDayKey(dateKey);
      setLoadingDay(true);
      try {
        const res = await performanceApi.getDayRecap(dateKey);
        setDayRecap(res.data);
        if (shouldScroll) {
          setTimeout(() => {
            dayPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 60);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoadingDay(false);
      }
    },
    [showToast]
  );

  const handlePublish = async () => {
    if (!report) return;
    setPublishing(true);
    try {
      const res = await performanceApi.publishWeek(report.weekKey, publishNote);
      setReport(res.data.report);
      showToast(res.message || 'Weekly report published!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPublishing(false);
    }
  };

  if (loading) return <div className="card" style={{ padding: 20 }}><LoadingSkeleton rows={6} /></div>;
  if (!report) return <div className="card" style={{ padding: 20 }}>Weekly report not found.</div>;

  const w = weights || {
    prospectGeneration: 30,
    followUpDiscipline: 20,
    meetingsAndVisits: 20,
    dealsAndRevenue: 20,
    reportingDiscipline: 10,
  };
  const s = report.scores || {};

  const weightRows = [
    { label: `Prospect Generation (${w.prospectGeneration}%)`, score: s.prospectGeneration || 0, color: '#22c55e' },
    { label: `Follow-up Discipline (${w.followUpDiscipline}%)`, score: s.followUpDiscipline || 0, color: '#2563eb' },
    { label: `Meetings & Site Visits (${w.meetingsAndVisits}%)`, score: s.meetingsAndVisits || 0, color: '#8b5cf6' },
    { label: `Deals & Revenue (${w.dealsAndRevenue}%)`, score: s.dealsAndRevenue || 0, color: '#f59e0b' },
    { label: `Reporting Discipline (${w.reportingDiscipline}%)`, score: s.reportingDiscipline || 0, color: '#10b981' },
  ];

  return (
    <div className="week-detail-wrap">
      <Link href="/performance" className="week-back-link">
        <ArrowLeft size={15} /> Back to Performance &amp; Weekly Reports
      </Link>

      {/* Weekly Report Header */}
      <div className="card week-hero-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1>Weekly Report: {report.weekStartKey} → {report.weekEndKey}</h1>
            <StatusBadge value={report.status} />
            <StatusBadge value={report.targets?.weeklyMinAchieved ? 'Completed' : 'Pending'} />
          </div>
          <p className="week-hero-sub">
            Operating Cycle: <strong>Tue ({report.weekStartKey}) – Sun ({report.weekEndKey})</strong> • Review Monday: <strong>{report.reviewMondayKey}</strong>
          </p>
        </div>
        <div className="week-hero-score">
          <DonutScore score={s.overallScore || 0} delta={0} />
        </div>
      </div>

      {/* Publish Control / Status Bar */}
      {report.status === 'Published' || report.status === 'Finalized' || report.immutableSnapshot ? (
        <div className="card" style={{ padding: '14px 18px', background: '#f0fdf4', border: '1px solid #bbf7d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <strong style={{ color: '#15803d', fontSize: 13.5 }}>
              {report.publishMode === 'manual'
                ? '✓ Manually Published'
                : '✓ Auto-Published (Monday 11:00 PM IST)'}
            </strong>
            <span style={{ display: 'block', fontSize: 12.5, color: '#166534', marginTop: 2 }}>
              {report.publishedAt ? `Stored on ${formatIstDateTime(report.publishedAt)}` : 'Immutable weekly report stored in database.'}
              {report.publishNote ? ` • Note: “${report.publishNote}”` : ''}
            </span>
          </div>
          <StatusBadge value="Published" />
        </div>
      ) : (
        <div className="card" style={{ padding: '14px 18px', background: '#fffbeb', border: '1px solid #fde68a', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <strong style={{ color: '#b45309', fontSize: 13.5 }}>
                {report.status === 'Pending Publish' ? 'Ready to Publish (Monday Review Day)' : 'Active Week — In Progress'}
              </strong>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#92400e' }}>
                If not published manually on Monday <strong>{report.reviewMondayKey}</strong>, the system will automatically publish and store this report at <strong>11:00 PM IST</strong>.
              </p>
            </div>
            <StatusBadge value={report.status} />
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              className="input"
              style={{ flex: '1 1 240px', maxWidth: 420, background: '#fff' }}
              placeholder="Optional Monday review remark (e.g. Strong follow-ups, focus on plots next week)"
              value={publishNote}
              onChange={(e) => setPublishNote(e.target.value)}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={handlePublish} disabled={publishing}>
              <Send size={14} /> {publishing ? 'Publishing...' : 'Publish Weekly Report'}
            </button>
          </div>
        </div>
      )}

      {/* 5-KPI Weekly Summary */}
      <div className="perf-kpi-strip">
        <div className="perf-kpi-box">
          <small>Total Prospects</small>
          <strong>{report.totals?.prospects || 0} / {report.targets?.weeklyStretch || 30}</strong>
          <span>Min Target: {report.targets?.weeklyMin || 24}</span>
        </div>
        <div className="perf-kpi-box">
          <small>Total Calls Logged</small>
          <strong>{report.totals?.calls || 0}</strong>
          <span>{report.totals?.reportsSubmitted || 0}/6 Reports Submitted</span>
        </div>
        <div className="perf-kpi-box">
          <small>Daily Consistency</small>
          <strong>{report.targets?.daysAchievedCount || 0} / 6 Days</strong>
          <span>{report.targets?.daysMissedCount || 0} Day(s) Below Min</span>
        </div>
        <div className="perf-kpi-box">
          <small>Leads &amp; Activity</small>
          <strong>{report.totals?.leadsConverted || 0} Leads</strong>
          <span>{report.totals?.meetings || 0} Mtgs • {report.totals?.siteVisits || 0} Visits</span>
        </div>
        <div className="perf-kpi-box">
          <small>Deals &amp; Revenue</small>
          <strong>{report.totals?.dealsClosed || 0} Won</strong>
          <span>{formatInrCompact(report.totals?.revenue || 0)}</span>
        </div>
      </div>

      {/* Weighted Breakdown + 6-Day Summary Table */}
      <div className="week-mid-grid">
        <div className="card" style={{ padding: 18 }}>
          <h3 style={{ marginTop: 0 }}>Weighted Score Breakdown</h3>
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

        <div className="card" style={{ padding: 18, overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0 }}>6-Day Operating Summary (Tap any day for full recap)</h3>
          <table className="perf-analysis-table">
            <thead>
              <tr>
                <th>Day &amp; Date</th>
                <th>Prospects</th>
                <th>Calls</th>
                <th>Leads</th>
                <th>Follow-ups</th>
                <th>Mtgs / Visits</th>
                <th>Report</th>
              </tr>
            </thead>
            <tbody>
              {(report.dailyBreakdown || []).map((d) => (
                <tr
                  key={d.dateKey}
                  className={`perf-row-clickable ${selectedDayKey === d.dateKey ? 'week-row-selected' : ''}`}
                  onClick={() => handleSelectDay(d.dateKey, true)}
                >
                  <td><strong>{d.weekday}</strong> ({d.dateKey})</td>
                  <td><strong>{d.prospects}</strong>/{d.dailyTargetMin}</td>
                  <td>{d.calls || 0}</td>
                  <td>{d.leads || 0}</td>
                  <td>{d.followUpsDone || 0}/{d.followUps || 0}</td>
                  <td>{d.meetings || 0} / {d.siteVisits || 0}</td>
                  <td><StatusBadge value={d.reportSubmitted ? 'Submitted' : 'Pending'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive 6-Day Date Picker Pills inside this Week */}
      <div ref={dayPanelRef} className="card week-day-switcher" style={{ scrollMarginTop: 76 }}>
        <div className="week-day-switcher-head">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarDays size={18} color="#2563eb" /> Day-by-Day Detailed Recap Inside This Week
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Select any date from {report.weekStartKey} to {report.weekEndKey} to inspect every prospect, lead, call, follow-up, meeting, and site visit.
            </p>
          </div>
        </div>

        <div className="week-day-pills">
          {(report.dailyBreakdown || []).map((d) => {
            const active = selectedDayKey === d.dateKey;
            return (
              <button
                key={d.dateKey}
                type="button"
                className={`week-day-pill ${active ? 'active' : ''}`}
                onClick={() => handleSelectDay(d.dateKey, false)}
              >
                <span className="week-pill-top">
                  <strong>{d.weekday}</strong>
                  {d.dailyTargetAchieved ? <CheckCircle2 size={13} color="#16a34a" /> : <Clock size={13} color="#d97706" />}
                </span>
                <span className="week-pill-date">{d.dateKey}</span>
                <small>{d.prospects}P • {d.calls || 0}C • {d.leads || 0}L</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Full Recap */}
      {loadingDay || !dayRecap ? (
        <div className="card" style={{ padding: 20 }}>Loading recap for {selectedDayKey}...</div>
      ) : (
        <div className="perf-day-recap">
          <div className="card perf-day-hero">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0 }}>{dayRecap.weekday}, {dayRecap.dateKey}</h3>
                <StatusBadge value={dayRecap.summary.dailyProspectAchieved ? 'Completed' : 'Pending'} />
                <StatusBadge value={dayRecap.summary.reportStatus} />
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Prospects: <strong>{dayRecap.summary.prospectsCount}/{dayRecap.targets.dailyProspectMin}</strong> • Calls: <strong>{dayRecap.summary.callsCount}/{dayRecap.targets.dailyCallsTarget}</strong> • Leads: <strong>{dayRecap.summary.leadsCount}</strong> • Follow-ups: <strong>{dayRecap.summary.followUpsCompleted}/{dayRecap.summary.followUpsTotal}</strong> • Meetings: <strong>{dayRecap.summary.meetingsCount}</strong> • Site Visits: <strong>{dayRecap.summary.siteVisitsCount}</strong>
              </p>
            </div>
          </div>

          {(dayRecap.summary.dailyRemarks || dayRecap.summary.tomorrowsPlan) && (
            <div className="card" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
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

            <div className="card perf-day-card">
              <h3>Follow-ups ({dayRecap.followUps.length})</h3>
              {dayRecap.followUps.length === 0 ? (
                <p className="perf-empty">No follow-ups on {dayRecap.dateKey}.</p>
              ) : (
                dayRecap.followUps.map((f) => (
                  <Link key={f._id} href={`/follow-ups/${f._id}`} className="perf-recap-item">
                    <div>
                      <strong>{f.followUpId} — {f.clientName} ({f.followUpType})</strong>
                      <small>{formatIstTime(f.scheduledAt)}{f.outcome ? ` • ${f.outcome}` : f.notes ? ` • ${f.notes}` : ''}</small>
                    </div>
                    <StatusBadge value={f.status} />
                  </Link>
                ))
              )}
            </div>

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
                        <small>{formatIstTime(m.scheduledAt)} • {m.clientName || m.location}</small>
                      </div>
                      <StatusBadge value={m.status} />
                    </Link>
                  ))}
                  {dayRecap.siteVisits.map((v) => (
                    <Link key={v._id} href={`/site-visits/${v._id}`} className="perf-recap-item">
                      <div>
                        <strong>Site Visit: {v.projectName}</strong>
                        <small>{formatIstTime(v.scheduledAt)} • {v.clientName}</small>
                      </div>
                      <StatusBadge value={v.status} />
                    </Link>
                  ))}
                </>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <h3 style={{ marginTop: 0 }}>Activity Log on {dayRecap.dateKey} ({dayRecap.activities.length})</h3>
            <ActivityTimeline items={dayRecap.activities} />
          </div>
        </div>
      )}
    </div>
  );
}
