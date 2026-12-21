'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { meetingApi } from '../../../services/api/meetingApi';
import { siteVisitApi } from '../../../services/api/siteVisitApi';
import { followUpApi } from '../../../services/api/followUpApi';
import StatusBadge from '../../../components/common/StatusBadge';
import QuickScheduleModal from '../../../components/forms/QuickScheduleModal';
import { formatIstTime } from '../../../utils/formatters';
import '../prospects/prospects.css';
import './calendar.css';

function getEventHref(ev) {
  if (ev.entityType === 'Lead' && ev.entityRef) return `/leads/${ev.entityRef}`;
  if (ev.entityType === 'Prospect' && ev.entityRef) return `/prospects/${ev.entityRef}`;
  if (ev.kind === 'visit') return `/site-visits/${ev.id}`;
  if (ev.kind === 'followup') return `/follow-ups/${ev.id}`;
  return '/meetings';
}

export default function CalendarPage() {
  const [cursor, setCursor] = useState(() => new Date());
  const [view, setView] = useState('Month');
  const [selectedDay, setSelectedDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [events, setEvents] = useState([]);
  const [scheduleModalMode, setScheduleModalMode] = useState(null);
  const selectedDayRef = useRef(null);

  const loadEvents = useCallback(() => {
    Promise.all([meetingApi.list(), siteVisitApi.list(), followUpApi.list({ limit: 100 })])
      .then(([mRes, vRes, fRes]) => {
        const merged = [
          ...(mRes.data.items || []).map((m) => ({
            id: m._id, kind: 'meeting', title: m.title, subtitle: m.clientName || m.location,
            entityType: m.entityType, entityRef: m.entityRef,
            scheduledAt: m.scheduledAt, dateKey: m.scheduledDateKey || String(m.scheduledAt).slice(0, 10), status: m.status,
          })),
          ...(vRes.data.items || []).map((v) => ({
            id: v._id, kind: 'visit', title: `Site Visit: ${v.projectName}`, subtitle: v.clientName,
            entityType: v.entityType, entityRef: v.entityRef,
            scheduledAt: v.scheduledAt, dateKey: v.scheduledDateKey || String(v.scheduledAt).slice(0, 10), status: v.status,
          })),
          ...(fRes.data.items || []).map((f) => ({
            id: f._id, kind: 'followup', title: `Follow-up: ${f.clientName}`, subtitle: f.followUpType,
            entityType: f.entityType, entityRef: f.entityRef,
            scheduledAt: f.scheduledAt, dateKey: f.scheduledDateKey || String(f.scheduledAt).slice(0, 10), status: f.status,
          })),
        ].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
        setEvents(merged);
      })
      .catch(() => {});
  }, []);

  useEffect(() => { loadEvents(); }, [loadEvents]);

  const handleSelectDay = (dateKey, hasEvents) => {
    setSelectedDay(dateKey);
    if (hasEvents || (typeof window !== 'undefined' && window.innerWidth <= 960)) {
      setTimeout(() => {
        selectedDayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  const calendarCells = useMemo(() => {
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, key });
    }
    return cells;
  }, [year, month]);

  const dayEvents = events.filter((e) => e.dateKey === selectedDay);
  const weekendVisits = events.filter((e) => e.kind === 'visit' && new Date(e.scheduledAt) >= new Date()).slice(0, 4);

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Calendar &amp; Schedule</h1>
          <p>Tap any date to jump to its schedule, or schedule a Follow-up, Meeting, or Site Visit right here.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setScheduleModalMode('meeting')}>
            + Schedule Meeting
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setScheduleModalMode('visit')}>
            + Plan Site Visit
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setScheduleModalMode('followup')}>
            + Follow-up
          </button>
        </div>
      </div>

      <div className="cal-layout">
        <div className="card">
          <div className="cal-top-bar">
            <div className="cal-nav-group">
              <button type="button" className="icon-action-btn" onClick={() => setCursor(new Date(year, month - 1, 1))}><ChevronLeft size={16} /></button>
              <h2>{monthLabel}</h2>
              <button type="button" className="icon-action-btn" onClick={() => setCursor(new Date(year, month + 1, 1))}><ChevronRight size={16} /></button>
            </div>
            <div className="cal-view-tabs">
              {['Month', 'Week', 'Day', 'Agenda'].map((v) => (
                <button key={v} type="button" className={`btn btn-sm ${view === v ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setView(v)}>
                  {v}
                </button>
              ))}
            </div>
          </div>

          {view === 'Month' ? (
            <div className="cal-grid">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="cal-weekday">{d}</div>
              ))}
              {calendarCells.map((cell, idx) => {
                if (!cell) return <div key={`empty_${idx}`} className="cal-cell" />;
                const cellEvents = events.filter((e) => e.dateKey === cell.key);
                return (
                  <div
                    key={cell.key}
                    className={`cal-cell ${selectedDay === cell.key ? 'selected' : ''}`}
                    onClick={() => handleSelectDay(cell.key, cellEvents.length > 0)}
                  >
                    <div className="cal-day-num">{cell.day}</div>
                    {cellEvents.slice(0, 2).map((ev) => (
                      <Link
                        key={ev.id}
                        href={getEventHref(ev)}
                        className={`cal-event-dot ${ev.kind}`}
                        onClick={(e) => e.stopPropagation()}
                        title="Open Client Details"
                      >
                        {ev.title}
                      </Link>
                    ))}
                    {cellEvents.length > 2 && <small style={{ fontSize: 10, color: 'var(--text-muted)' }}>+{cellEvents.length - 2} more</small>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(view === 'Day' ? dayEvents : events.slice(0, 25)).map((ev) => (
                <Link key={ev.id} href={getEventHref(ev)} className="cal-agenda-item" style={{ display: 'block' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{ev.title}</strong>
                    <StatusBadge value={ev.status} />
                  </div>
                  <small style={{ color: 'var(--text-muted)' }}>
                    {ev.dateKey} • {formatIstTime(ev.scheduledAt)} — {ev.subtitle} • <span style={{ color: 'var(--blue-600)', fontWeight: 600 }}>Open Client →</span>
                  </small>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div ref={selectedDayRef} className="card cal-side-card" style={{ scrollMarginTop: 76 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>Selected Day ({selectedDay})</h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
              {dayEvents.length} item{dayEvents.length === 1 ? '' : 's'}
            </span>
          </div>

          {dayEvents.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>No events scheduled for this date.</p>
          ) : (
            dayEvents.map((ev) => (
              <Link key={ev.id} href={getEventHref(ev)} className="cal-agenda-item" style={{ display: 'block' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{formatIstTime(ev.scheduledAt)}</strong>
                  <StatusBadge value={ev.status} />
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{ev.title}</div>
                <small style={{ color: 'var(--text-muted)' }}>{ev.subtitle} • <span style={{ color: 'var(--blue-600)' }}>Open Lead Profile →</span></small>
              </Link>
            ))
          )}

          <h4 style={{ margin: '10px 0 4px', fontSize: 13, color: 'var(--text-secondary)' }}>Upcoming Site Visits</h4>
          {weekendVisits.length === 0 ? (
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: 0 }}>No upcoming site visits planned.</p>
          ) : (
            weekendVisits.map((v) => (
              <Link key={v.id} href={getEventHref(v)} className="cal-agenda-item" style={{ display: 'block' }}>
                <strong>{v.title}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{v.dateKey} • {formatIstTime(v.scheduledAt)} ({v.subtitle})</div>
              </Link>
            ))
          )}
        </div>
      </div>

      <QuickScheduleModal
        open={Boolean(scheduleModalMode)}
        mode={scheduleModalMode || 'meeting'}
        defaultDateKey={selectedDay}
        onClose={() => setScheduleModalMode(null)}
        onSaved={loadEvents}
      />
    </div>
  );
}
