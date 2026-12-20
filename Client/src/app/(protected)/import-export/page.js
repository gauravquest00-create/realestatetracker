'use client';

import { useState } from 'react';
import { CloudUpload, Download, ShieldCheck } from 'lucide-react';
import { importExportApi } from '../../../services/api/importExportApi';
import { useToast } from '../../../contexts/ToastContext';
import '../prospects/prospects.css';
import './import-export.css';

export default function ImportExportPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('import');

  // Smart Import states
  const [job, setJob] = useState(null);
  const [mapping, setMapping] = useState({});
  const [preview, setPreview] = useState(null);
  const [duplicateStrategy, setDuplicateStrategy] = useState('skip');
  const [busy, setBusy] = useState(false);

  // Export states
  const [expModule, setExpModule] = useState('prospects');
  const [expFormat, setExpFormat] = useState('xlsx');
  const [expStatus, setExpStatus] = useState('All');

  const handleFileSelect = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await importExportApi.uploadFile(file, 'prospects');
      setJob(res.data);
      setMapping(res.data.suggestedMapping || {});
      setPreview(null);
      showToast('File parsed. Review Smart Data Mapping and run Preview before importing.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = async () => {
    if (!job) return;
    setBusy(true);
    try {
      const res = await importExportApi.previewMapping(job.jobId, mapping);
      setPreview(res.data);
      showToast('Validation complete. Review valid, invalid, and duplicate counts before confirming.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!job || !preview) {
      showToast('Please run Validate & Preview first before importing.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const res = await importExportApi.confirmImport(job.jobId, { mapping, duplicateStrategy });
      const s = res.data.summary;
      showToast(`Import done: ${s.importedCount} imported, ${s.updatedCount} updated, ${s.skippedCount} skipped.`, 'success');
      setJob(null);
      setPreview(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const triggerDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      const blob = await importExportApi.exportFile({ moduleName: expModule, format: expFormat, status: expStatus });
      triggerDownload(blob, `real-estate-tracker-${expModule}.${expFormat}`);
      showToast('Export downloaded.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleBackup = async () => {
    setBusy(true);
    try {
      const blob = await importExportApi.downloadBackup();
      triggerDownload(blob, 'real-estate-tracker-backup.json');
      showToast('Encrypted-safe JSON backup downloaded.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Import / Export Data</h1>
          <p>Smart column mapping, duplicate protection, CSV/Excel exports, and full data backup.</p>
        </div>
      </div>

      <div className="card">
        <div className="ie-tabs">
          <button type="button" className={`ie-tab ${tab === 'import' ? 'active' : ''}`} onClick={() => setTab('import')}>Import Data</button>
          <button type="button" className={`ie-tab ${tab === 'export' ? 'active' : ''}`} onClick={() => setTab('export')}>Export Data</button>
          <button type="button" className={`ie-tab ${tab === 'backup' ? 'active' : ''}`} onClick={() => setTab('backup')}>Backup &amp; Restore</button>
        </div>

        {tab === 'import' && (
          <>
            <div className="ie-grid">
              <div className="dropzone">
                <CloudUpload size={40} color="#2563eb" />
                <strong>Drag &amp; drop your file here or click to browse</strong>
                <small style={{ color: 'var(--text-muted)' }}>Supports: CSV, XLSX, XLS (Max 10 MB)</small>
                <label className="btn btn-primary" style={{ marginTop: 8 }}>
                  Choose File
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    hidden
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                  />
                </label>
                {job && <small style={{ fontWeight: 700, color: 'var(--blue-600)' }}>Loaded: {job.fileName} ({job.totalRows} rows)</small>}
              </div>

              <div>
                <h3 style={{ marginTop: 0 }}>Smart Data Mapping</h3>
                {!job ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Upload a CSV or Excel file to inspect headers and confirm column mapping before any database write.</p>
                ) : (
                  <div className="mapping-list">
                    {job.headers.map((header) => (
                      <div key={header} className="mapping-row">
                        <strong>{header}</strong>
                        <span style={{ color: 'var(--text-muted)' }}>→</span>
                        <select
                          className="select"
                          value={mapping[header] || 'ignore'}
                          onChange={(e) => {
                            setMapping({ ...mapping, [header]: e.target.value });
                            setPreview(null);
                          }}
                        >
                          {(job.targetFields || []).map((f) => (
                            <option key={f.key} value={f.key}>{f.label}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                    <div className="form-field" style={{ marginTop: 8 }}>
                      <label>Duplicate Handling Policy</label>
                      <select className="select" value={duplicateStrategy} onChange={(e) => setDuplicateStrategy(e.target.value)}>
                        <option value="skip">Skip Duplicate (Recommended)</option>
                        <option value="update">Update Existing Record (Preserves History)</option>
                        <option value="create_new">Import as New Record</option>
                      </select>
                    </div>
                    <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                      <button type="button" className="btn btn-secondary" onClick={handlePreview} disabled={busy}>
                        1. Validate &amp; Preview
                      </button>
                      <button type="button" className="btn btn-primary" onClick={handleConfirmImport} disabled={busy || !preview}>
                        2. Confirm &amp; Start Import →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {preview && (
              <div style={{ padding: '0 20px 20px' }}>
                <div className="preview-summary">
                  <div className="preview-stat"><strong>{preview.summary.totalRows}</strong><div>Total Rows</div></div>
                  <div className="preview-stat"><strong style={{ color: 'var(--green-600)' }}>{preview.summary.validRows}</strong><div>Valid</div></div>
                  <div className="preview-stat"><strong style={{ color: 'var(--amber-600)' }}>{preview.summary.duplicateRows}</strong><div>Duplicates</div></div>
                  <div className="preview-stat"><strong style={{ color: 'var(--red-600)' }}>{preview.summary.invalidRows}</strong><div>Invalid</div></div>
                </div>
                {preview.invalidRecords?.length > 0 && (
                  <div style={{ fontSize: 12.5, color: 'var(--red-600)' }}>
                    <strong>Validation Issues (first 5):</strong>
                    <ul>
                      {preview.invalidRecords.slice(0, 5).map((r) => (
                        <li key={r.rowNumber}>Row {r.rowNumber}: {r.errors.join(', ')}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="ie-status-bar">
              Data is validated, previewed, and checked for duplicates before writing to MongoDB Atlas.
            </div>
          </>
        )}

        {tab === 'export' && (
          <div style={{ padding: 20, maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-field">
              <label>Module to Export</label>
              <select className="select" value={expModule} onChange={(e) => setExpModule(e.target.value)}>
                <option value="prospects">All Prospects</option>
                <option value="leads">All Leads</option>
                <option value="deals">Deals &amp; Revenue</option>
                <option value="follow-ups">Follow-ups</option>
                <option value="meetings">Meetings</option>
                <option value="site-visits">Site Visits</option>
                <option value="daily-reports">Daily Reports</option>
                <option value="weekly-performance">Weekly Performance</option>
                <option value="activities">Complete Activity History</option>
              </select>
            </div>
            <div className="form-grid-2">
              <div className="form-field">
                <label>File Format</label>
                <select className="select" value={expFormat} onChange={(e) => setExpFormat(e.target.value)}>
                  <option value="xlsx">Excel (.xlsx)</option>
                  <option value="csv">CSV (.csv)</option>
                </select>
              </div>
              <div className="form-field">
                <label>Status Filter</label>
                <input className="input" value={expStatus} onChange={(e) => setExpStatus(e.target.value)} placeholder="All" />
              </div>
            </div>
            <button type="button" className="btn btn-primary" onClick={handleExport} disabled={busy}>
              <Download size={16} /> Export {expFormat.toUpperCase()}
            </button>
          </div>
        )}

        {tab === 'backup' && (
          <div style={{ padding: 20, maxWidth: 540, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} color="#16a34a" /> Full CRM Data Backup
            </h3>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Download a complete authenticated JSON snapshot of all your prospects, leads, deals, timelines, and weekly performance records.
            </p>
            <button type="button" className="btn btn-navy" onClick={handleBackup} disabled={busy}>
              <Download size={16} /> Download Full Backup (.json)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
