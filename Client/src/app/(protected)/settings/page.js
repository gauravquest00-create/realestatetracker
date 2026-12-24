'use client';

import { useEffect, useState } from 'react';
import { Bot, Palette, PhoneCall, Shield, Target, User } from 'lucide-react';
import { settingsApi } from '../../../services/api/settingsApi';
import { authApi } from '../../../services/api/authApi';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from '../../../contexts/ThemeContext';
import { useToast } from '../../../contexts/ToastContext';
import { ALL_CALL_STATUSES, loadCallingSettings, saveCallingSettings } from '../../../utils/callingSettings';
import '../prospects/prospects.css';
import './settings.css';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const SETTINGS_TABS = [
  { key: 'Targets', label: 'Targets', icon: Target },
  { key: 'Profile', label: 'Profile', icon: User },
  { key: 'Calling', label: 'Calling', icon: PhoneCall },
  { key: 'Automation', label: 'Automation', icon: Bot },
  { key: 'Appearance', label: 'Appearance', icon: Palette },
  { key: 'Security', label: 'Security', icon: Shield },
];

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [tab, setTab] = useState('Targets');
  const [settings, setSettings] = useState(null);
  const [profile, setProfile] = useState({ name: user?.name || '', phone: user?.phone || '', roleTitle: user?.roleTitle || '' });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);
  const [callingCfg, setCallingCfg] = useState({ includedStatuses: [], autoDialOnAdvance: true });

  useEffect(() => {
    settingsApi.get().then((res) => setSettings(res.data)).catch(() => {});
    setCallingCfg(loadCallingSettings());
  }, []);

  const toggleDay = (day) => {
    if (!settings) return;
    const exists = settings.workingDays.includes(day);
    const next = exists ? settings.workingDays.filter((d) => d !== day) : [...settings.workingDays, day];
    setSettings({ ...settings, workingDays: next });
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await settingsApi.update({ ...settings, profile });
      setUser((u) => ({ ...u, ...profile }));
      showToast('Settings saved successfully.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await authApi.changePassword(pwd);
      setPwd({ currentPassword: '', newPassword: '' });
      showToast('Password updated.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!settings) return <div className="card" style={{ padding: 24 }}>Loading settings...</div>;

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Settings</h1>
          <p>Configure daily/weekly targets, working days, cron automation, appearance, and security.</p>
        </div>
      </div>

      <div className="card settings-shell">
        <aside className="settings-nav" role="tablist" aria-label="Settings sections">
          {SETTINGS_TABS.map((t) => {
            const Icon = t.icon;
            const isActive = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                title={t.label}
                className={`settings-nav-btn ${isActive ? 'active' : ''}`}
                onClick={() => setTab(t.key)}
              >
                <Icon size={17} className="settings-nav-icon" />
                <span className="settings-nav-label">{t.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="settings-panel">
          {tab === 'Targets' && (
            <>
              <h3 style={{ margin: 0 }}>Daily &amp; Weekly Targets</h3>
              <div className="form-grid-2">
                <div className="form-field">
                  <label>Daily Prospect Target (Min)</label>
                  <input className="input" type="number" value={settings.dailyProspectTargetMin} onChange={(e) => setSettings({ ...settings, dailyProspectTargetMin: Number(e.target.value) })} />
                </div>
                <div className="form-field">
                  <label>Daily Prospect Target (Max)</label>
                  <input className="input" type="number" value={settings.dailyProspectTargetMax} onChange={(e) => setSettings({ ...settings, dailyProspectTargetMax: Number(e.target.value) })} />
                </div>
                <div className="form-field">
                  <label>Weekly Prospect Minimum</label>
                  <input className="input" type="number" value={settings.weeklyProspectMin} onChange={(e) => setSettings({ ...settings, weeklyProspectMin: Number(e.target.value) })} />
                </div>
                <div className="form-field">
                  <label>Weekly Prospect Stretch</label>
                  <input className="input" type="number" value={settings.weeklyProspectStretch} onChange={(e) => setSettings({ ...settings, weeklyProspectStretch: Number(e.target.value) })} />
                </div>
                <div className="form-field">
                  <label>Monthly Deal Target</label>
                  <input className="input" type="number" value={settings.monthlyDealTarget} onChange={(e) => setSettings({ ...settings, monthlyDealTarget: Number(e.target.value) })} />
                </div>
                <div className="form-field">
                  <label>Monthly Revenue Target (₹)</label>
                  <input className="input" type="number" value={settings.monthlyRevenueTarget} onChange={(e) => setSettings({ ...settings, monthlyRevenueTarget: Number(e.target.value) })} />
                </div>
              </div>
              <div className="form-field">
                <label>Working Days (Default: Tue–Sun, Mon Review)</label>
                <div className="days-row">
                  {ALL_DAYS.map((day) => (
                    <label key={day} className="day-check">
                      <input type="checkbox" checked={settings.workingDays.includes(day)} onChange={() => toggleDay(day)} />
                      <span>{day}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div><button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Settings →'}</button></div>
            </>
          )}

          {tab === 'Profile' && (
            <>
              <h3 style={{ margin: 0 }}>Consultant Profile</h3>
              <div className="form-grid-2">
                <div className="form-field"><label>Full Name</label><input className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
                <div className="form-field"><label>Role Title</label><input className="input" value={profile.roleTitle} onChange={(e) => setProfile({ ...profile, roleTitle: e.target.value })} /></div>
                <div className="form-field"><label>Phone</label><input className="input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div>
              </div>
              <div><button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>Save Profile</button></div>
            </>
          )}

          {tab === 'Calling' && (
            <>
              <h3 style={{ margin: 0 }}>Auto Call Status Rules</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13 }}>
                Tick the call statuses Auto Call should include. Unticked statuses (by default <strong>Not Interested</strong> and <strong>Prospect</strong>) are skipped during Auto Call so you can call them manually.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
                {ALL_CALL_STATUSES.map((st) => {
                  const checked = callingCfg.includedStatuses.includes(st);
                  return (
                    <label
                      key={st}
                      className="day-check"
                      style={{
                        border: checked ? '1px solid #2563eb' : '1px solid var(--border-light)',
                        background: checked ? '#eff6ff' : 'var(--bg-surface)',
                        borderRadius: 10,
                        padding: '8px 10px',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? Array.from(new Set([...callingCfg.includedStatuses, st]))
                            : callingCfg.includedStatuses.filter((item) => item !== st);
                          setCallingCfg({ ...callingCfg, includedStatuses: next });
                        }}
                      />
                      <span style={{ fontWeight: 600, fontSize: 13 }}>{st}</span>
                    </label>
                  );
                })}
              </div>
              <label className="day-check" style={{ alignItems: 'flex-start', marginTop: 6 }}>
                <input
                  type="checkbox"
                  checked={Boolean(callingCfg.autoDialOnAdvance)}
                  onChange={(e) => setCallingCfg({ ...callingCfg, autoDialOnAdvance: e.target.checked })}
                />
                <span style={{ fontSize: 13 }}>
                  <strong>Auto-open phone dialer</strong> when moving to the next contact in Auto Call
                </span>
              </label>
              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const saved = saveCallingSettings(callingCfg);
                    setCallingCfg(saved);
                    showToast('Calling settings saved!', 'success');
                  }}
                >
                  Save Calling Settings
                </button>
              </div>
            </>
          )}

          {tab === 'Automation' && (
            <>
              <h3 style={{ margin: 0 }}>Automated Cron Jobs (Asia/Kolkata)</h3>
              <label className="day-check" style={{ alignItems: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.automation?.enableCronJobs)}
                  onChange={(e) => setSettings({ ...settings, automation: { ...settings.automation, enableCronJobs: e.target.checked } })}
                />
                <span>Enable Automated Cron Jobs (Morning briefing, evening checks, Friday visit confirmation, Sunday summary, Monday weekly audit)</span>
              </label>
              <div><button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>Save Automation Settings</button></div>
            </>
          )}

          {tab === 'Appearance' && (
            <>
              <h3 style={{ margin: 0 }}>Theme &amp; Appearance</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Current theme: <strong>{theme}</strong></p>
              <div><button type="button" className="btn btn-secondary" onClick={toggleTheme}>Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode</button></div>
            </>
          )}

          {tab === 'Security' && (
            <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 420 }}>
              <h3 style={{ margin: 0 }}>Change Password</h3>
              <div className="form-field">
                <label>Current Password</label>
                <input className="input" type="password" value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>New Password (min 8 characters)</label>
                <input className="input" type="password" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} required minLength={8} />
              </div>
              <button type="submit" className="btn btn-navy">Update Password</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
