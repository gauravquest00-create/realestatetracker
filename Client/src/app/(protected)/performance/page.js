'use client';

import { useCallback, useEffect, useState } from 'react';
import { performanceApi } from '../../../services/api/performanceApi';
import { useToast } from '../../../contexts/ToastContext';
import DonutScore from '../../../components/charts/DonutScore';
import WeeklyBarChart from '../../../components/charts/WeeklyBarChart';
import StatusBadge from '../../../components/common/StatusBadge';
import { formatInrCompact } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './performance.css';

export default function PerformancePage() {
  const { showToast } = useToast();
  const [range, setRange] = useState('weekly');
  const [data, setData] = useState(null);
  const [auditing, setAuditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await performanceApi.getAnalytics(range);
      setData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [range, showToast]);

  useEffect(() => { load(); }, [load]);

  const handleAuditNow = async () => {
    setAuditing(true);
    try {
      await performanceApi.triggerWeeklyAudit();
      showToast('Weekly audit snapshot updated.', 'success');
      load();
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
          <p>Wide day-by-day and week-by-week analysis across prospects, calls, tasks, conversions, and revenue.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['weekly', 'monthly'].map((r) => (
            <button key={r} type="button" className={`btn btn-sm ${range === r ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setRange(r)}>
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </button>
          ))}
          <button type="button" className="btn btn-navy btn-sm" onClick={handleAuditNow} disabled={auditing}>
            {auditing ? 'Running...' : 'Run Weekly Audit'}
          </button>
        </div>
      </div>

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

      {/* Day-by-Day Operating Week Deep Analysis Table */}
      {cw && (
        <div className="card perf-table-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0 }}>Day-by-Day Analysis ({cw.weekStartKey} to {cw.weekEndKey})</h3>
              <small style={{ color: 'var(--text-muted)' }}>
                Individual day misses do not penalize Weekly Minimum Achievement if 6-day total ≥ {cw.targets?.weeklyMin || 24}.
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
                </tr>
              </thead>
              <tbody>
                {(cw.dailyBreakdown || []).map((d) => (
                  <tr key={d.dateKey}>
                    <td><strong>{d.weekday}</strong> <span style={{ color: 'var(--text-muted)' }}>({d.dateKey})</span></td>
                    <td><strong>{d.prospects}</strong> / {d.dailyTargetMin}</td>
                    <td><StatusBadge value={d.dailyTargetAchieved ? 'Completed' : 'Pending'} /></td>
                    <td>{d.calls || 0}</td>
                    <td>{d.leads || 0}</td>
                    <td>{d.followUpsDone || 0} / {d.followUps || 0}</td>
                    <td>{d.meetings || 0}</td>
                    <td>{d.siteVisits || 0}</td>
                    <td><StatusBadge value={d.reportSubmitted ? 'Submitted' : 'Pending'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Week-by-Week Historical Snapshots */}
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
                <tr key={h.weekKey}>
                  <td><strong>{h.weekStartKey} → {h.weekEndKey}</strong></td>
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
    </div>
  );
}
