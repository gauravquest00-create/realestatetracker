'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Target, Users, TrendingUp, Handshake, CalendarClock,
  UserPlus, UserCheck, Briefcase, MapPin, ClipboardList, BarChart3,
} from 'lucide-react';
import { dashboardApi } from '../../../services/api/dashboardApi';
import { useAuth } from '../../../contexts/AuthContext';
import KpiCard from '../../../components/cards/KpiCard';
import DonutScore from '../../../components/charts/DonutScore';
import TrendChart from '../../../components/charts/TrendChart';
import PipelineFunnel from '../../../components/charts/PipelineFunnel';
import ActivityTimeline from '../../../components/timeline/ActivityTimeline';
import QuickScheduleModal from '../../../components/forms/QuickScheduleModal';
import LoadingSkeleton from '../../../components/common/LoadingSkeleton';
import { formatInrCompact, formatIstTime } from '../../../utils/formatters';
import './dashboard.css';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scheduleMode, setScheduleMode] = useState(null);

  useEffect(() => {
    dashboardApi
      .getSummary()
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="dash-card">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  const today = data?.today || {};
  const weekly = data?.weekly || {};
  const kpis = data?.kpis || {};
  const perf = data?.performance || {};
  const b = perf.breakdown || {};
  const pipeline = data?.pipeline || {};

  const scoreBars = [
    { label: 'Prospect Generation', val: b.prospectGeneration || 0, color: '#22c55e', href: '/prospects' },
    { label: 'Follow-up Discipline', val: b.followUpDiscipline || 0, color: '#2563eb', href: '/follow-ups' },
    { label: 'Meetings & Visits', val: b.meetingsAndVisits || 0, color: '#8b5cf6', href: '/site-visits' },
    { label: 'Deals & Revenue', val: b.dealsAndRevenue || 0, color: '#f59e0b', href: '/deals' },
    { label: 'Report Submission', val: b.reportingDiscipline || 0, color: '#10b981', href: '/daily-tracker' },
  ];

  const firstName = (user?.name || 'Consultant').split(' ')[0];

  return (
    <div className="dash-wrap">
      <section className="dash-banner">
        <img src="/images/dashboard-skyline.svg" alt="" className="dash-banner-bg" />
        <div className="dash-banner-text">
          <h1>Good Morning, {firstName}!</h1>
          <p>
            {today.isReviewDay
              ? 'Monday Weekly Review — Audit last week and plan your upcoming targets.'
              : 'Stay focused. Hit your daily and weekly real estate targets.'}
          </p>
        </div>
        <Link href="/performance" className="dash-week-pill" title="View Weekly Performance Analysis">
          <small>This Week (Tue–Sun)</small>
          <strong>{weekly.prospectsCount || 0} / {weekly.stretchTarget || 30}</strong>
          <span>
            {weekly.minAchieved ? 'Weekly Min Achieved →' : `Min Target: ${weekly.minTarget || 24} →`}
          </span>
        </Link>
      </section>

      <section className="dash-kpi-grid">
        <KpiCard
          icon={Target}
          color="green"
          href="/daily-tracker"
          label="Today's Target"
          value={`${today.prospectTargetMin || 4} – ${today.prospectTargetMax || 5}`}
          subtext={today.isReviewDay ? 'Weekly Review Day →' : 'Open Daily Tracker →'}
        />
        <KpiCard
          icon={Users}
          color="blue"
          href="/prospects"
          label="Today's Prospects"
          value={today.prospectsCount || 0}
          subtext={today.onTrack ? 'On Track • View Prospects →' : `${Math.max(0, (today.prospectTargetMin || 4) - (today.prospectsCount || 0))} more to hit daily target →`}
          positive={Boolean(today.onTrack)}
        />
        <KpiCard
          icon={TrendingUp}
          color="purple"
          href="/performance"
          label="Weekly Prospects"
          value={`${weekly.prospectsCount || 0} / ${weekly.stretchTarget || 30}`}
          progressPercent={Math.round(((weekly.prospectsCount || 0) / (weekly.stretchTarget || 30)) * 100)}
        />
        <KpiCard
          icon={Handshake}
          color="amber"
          href="/deals"
          label="Deals This Month"
          value={kpis.dealsThisMonth || 0}
          subtext={`Value ${formatInrCompact(kpis.monthDealValue || 0)} • Rev ${formatInrCompact(kpis.monthRevenue || 0)}`}
          positive={(kpis.dealsThisMonth || 0) > 0}
        />
      </section>

      <section className="dash-main-grid">
        <div className="dash-card">
          <div className="dash-card-head">
            <h3><BarChart3 size={17} color="#2563eb" /> Performance Overview</h3>
            <Link href="/performance" className="dash-view-all">Full Report →</Link>
          </div>
          <div className="perf-body">
            <Link href="/performance" title="Open Performance Analysis">
              <DonutScore score={perf.overallScore || 0} delta={perf.scoreDelta || 0} />
            </Link>
            <div className="perf-bars">
              {scoreBars.map((row) => (
                <Link key={row.label} href={row.href} className="perf-bar-row" title={`Open ${row.label}`}>
                  <div className="perf-bar-label">
                    <span>{row.label}</span>
                    <strong>{row.val}%</strong>
                  </div>
                  <div className="perf-bar-track">
                    <div className="perf-bar-fill" style={{ width: `${row.val}%`, background: row.color }} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-head">
            <h3>Weekly Trend</h3>
            <Link href="/performance" className="dash-view-all">Tue – Sun →</Link>
          </div>
          <TrendChart data={weekly.dailyTrend || []} />
        </div>

        <div className="dash-card">
          <div className="dash-card-head">
            <h3><CalendarClock size={17} color="#2563eb" /> Upcoming Schedule</h3>
            <Link href="/calendar" className="dash-view-all">View All →</Link>
          </div>
          <div className="schedule-list">
            {(data?.upcomingSchedule || []).length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No upcoming follow-ups, meetings, or site visits scheduled.</p>
            ) : (
              data.upcomingSchedule.map((item) => (
                <Link key={item.id} href={item.link} className="schedule-item">
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.subtitle}</small>
                  </div>
                  <span className="schedule-time">{formatIstTime(item.scheduledAt)}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="dash-bottom-grid">
        <div className="dash-card">
          <div className="dash-card-head">
            <h3>Lead Pipeline</h3>
            <Link href="/leads" className="dash-view-all">Manage Leads →</Link>
          </div>
          <PipelineFunnel pipeline={pipeline} />
          <div className="pipeline-stats">
            <Link href="/performance">
              <span style={{ color: 'var(--text-muted)' }}>Conversion Rate: </span>
              <strong>{pipeline.conversionRate || 0}%</strong>
            </Link>
            <Link href="/deals">
              <span style={{ color: 'var(--text-muted)' }}>Revenue This Month: </span>
              <strong style={{ color: 'var(--green-600)' }}>{formatInrCompact(pipeline.monthRevenue || 0)}</strong>
            </Link>
          </div>

          <div className="dash-card-head" style={{ marginTop: 6 }}>
            <h3>Recent Activities</h3>
            <Link href="/activities" className="dash-view-all">All History →</Link>
          </div>
          <ActivityTimeline items={(data?.recentActivities || []).slice(0, 4)} />
        </div>

        <div className="dash-card">
          <div className="dash-card-head">
            <h3>Quick Actions</h3>
          </div>
          <div className="quick-actions-grid">
            <Link href="/prospects?new=1" className="quick-action-tile">
              <UserPlus size={20} color="#2563eb" />
              <span>Add Prospect</span>
            </Link>
            <Link href="/leads" className="quick-action-tile">
              <UserCheck size={20} color="#7c3aed" />
              <span>Manage Leads</span>
            </Link>
            <button type="button" className="quick-action-tile" onClick={() => setScheduleMode('meeting')}>
              <Briefcase size={20} color="#16a34a" />
              <span>Schedule Meeting</span>
            </button>
            <button type="button" className="quick-action-tile" onClick={() => setScheduleMode('visit')}>
              <MapPin size={20} color="#d97706" />
              <span>Plan Site Visit</span>
            </button>
            <Link href="/deals?new=1" className="quick-action-tile">
              <Handshake size={20} color="#059669" />
              <span>Create Deal</span>
            </Link>
            <Link href="/daily-tracker" className="quick-action-tile">
              <ClipboardList size={20} color="#0284c7" />
              <span>Daily Report</span>
            </Link>
          </div>
        </div>
      </section>

      <QuickScheduleModal
        open={Boolean(scheduleMode)}
        mode={scheduleMode || 'meeting'}
        onClose={() => setScheduleMode(null)}
        onSaved={() => {
          dashboardApi.getSummary().then((res) => setData(res.data)).catch(() => {});
        }}
      />
    </div>
  );
}
