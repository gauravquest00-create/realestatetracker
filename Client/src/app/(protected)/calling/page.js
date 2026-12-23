'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Copy, MessageCircle, Phone, RefreshCw, Sheet, Trash2, Upload, UserPlus,
} from 'lucide-react';
import { callingApi } from '../../../services/api/callingApi';
import { useDebounce } from '../../../hooks/useDebounce';
import { useToast } from '../../../contexts/ToastContext';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import '../prospects/prospects.css';
import './calling.css';

const CALL_STATUSES = [
  'Not Called',
  'Connected',
  'Call Back',
  'Busy',
  'Switch Off',
  'No Response',
  'Not Interested',
  'Interested',
  'Prospect',
];

const APPS_SCRIPT_SNIPPET = `/**
 * Real Estate Tracker — Google Sheet 2-Way Calling Sync Script (Code.gs)
 *
 * SETUP (2 Minutes):
 * 1. Open your Google Sheet with columns like: Name, Phone, Email, Location, Requirement, Budget
 *    (The script will automatically create "Call Status", "Remark", and "Prospect ID" columns if missing!)
 * 2. Go to Extensions -> Apps Script
 * 3. Delete any existing code and paste this entire Code.gs file
 * 4. Click Deploy -> New deployment -> Select type: Web app
 * 5. Set:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. Click Deploy, authorize access, and copy the Web App URL (ends with /exec)
 * 7. Paste that Web App URL inside Real Estate Tracker -> Calling -> Connect Google Sheet
 */

var STATUS_HEADER = 'Call Status';
var REMARK_HEADER = 'Remark';
var PROSPECT_HEADER = 'Prospect ID';
var UPDATED_HEADER = 'Last Updated (IST)';

function getTargetSheet(tabName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (tabName && String(tabName).trim()) {
    var found = ss.getSheetByName(String(tabName).trim());
    if (found) return found;
  }
  return ss.getSheets()[0];
}

function findOrCreateColumn(sheet, headers, targetName) {
  var lower = targetName.toLowerCase();
  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i] || '').trim().toLowerCase() === lower) {
      return i + 1; // 1-based column index
    }
  }
  var newCol = headers.length + 1;
  sheet.getRange(1, newCol).setValue(targetName).setFontWeight('bold');
  headers.push(targetName);
  return newCol;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET: Returns all rows from the Google Sheet for Real Estate Tracker Calling Module
 * URL: <WEB_APP_URL>?action=list&tab=<optional_tab_name>
 */
function doGet(e) {
  try {
    var tabName = (e && e.parameter && e.parameter.tab) || '';
    var sheet = getTargetSheet(tabName);
    var values = sheet.getDataRange().getDisplayValues();

    if (!values || values.length === 0) {
      return jsonResponse({ success: true, sheetName: sheet.getName(), headers: [], rows: [] });
    }

    var headers = values[0].map(function (h) { return String(h || '').trim(); });
    var rows = [];

    for (var r = 1; r < values.length; r++) {
      var rowArr = values[r];
      var hasAny = rowArr.some(function (cell) { return String(cell || '').trim() !== ''; });
      if (!hasAny) continue;

      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        var key = headers[c] || ('Column ' + (c + 1));
        obj[key] = rowArr[c] !== undefined ? String(rowArr[c]).trim() : '';
      }
      rows.push({
        rowNumber: r + 1, // exact 1-based row number in Google Sheet
        data: obj,
      });
    }

    return jsonResponse({
      success: true,
      sheetName: sheet.getName(),
      headers: headers,
      rows: rows,
    });
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || String(err) });
  }
}

/**
 * POST: Updates Call Status, Remark, and Prospect ID on the exact row WITHOUT deleting the row!
 * Body JSON: { action: 'update', tab: '', rowNumber: 2, status: 'Prospect', remark: '...', prospectId: 'P-012' }
 */
function doPost(e) {
  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(rawBody);
    var sheet = getTargetSheet(body.tab || '');
    var rowNumber = Number(body.rowNumber || 0);

    if (!rowNumber || rowNumber < 2) {
      return jsonResponse({ success: false, message: 'Invalid rowNumber provided.' });
    }

    var lastCol = Math.max(1, sheet.getLastColumn());
    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
      return String(h || '').trim();
    });

    var statusCol = findOrCreateColumn(sheet, headers, STATUS_HEADER);
    var remarkCol = findOrCreateColumn(sheet, headers, REMARK_HEADER);
    var prospectCol = findOrCreateColumn(sheet, headers, PROSPECT_HEADER);
    var updatedCol = findOrCreateColumn(sheet, headers, UPDATED_HEADER);

    if (body.status !== undefined && body.status !== null) {
      sheet.getRange(rowNumber, statusCol).setValue(String(body.status));
    }
    if (body.remark !== undefined && body.remark !== null) {
      sheet.getRange(rowNumber, remarkCol).setValue(String(body.remark));
    }
    if (body.prospectId) {
      sheet.getRange(rowNumber, prospectCol).setValue(String(body.prospectId));
    }

    var nowIst = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy, hh:mm a');
    sheet.getRange(rowNumber, updatedCol).setValue(nowIst);

    return jsonResponse({
      success: true,
      updatedRow: rowNumber,
      sheetName: sheet.getName(),
      timestamp: nowIst,
    });
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || String(err) });
  }
}
`;

function cleanDialNumber(phone = '') {
  return String(phone || '').replace(/[^\d+]/g, '');
}

function whatsappUrl(phone = '', name = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '#';
  const full = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(`Hello ${name || "Sir/Ma'am"}, reaching out regarding your property requirement.`);
  return `https://wa.me/${full}?text=${text}`;
}

export default function CallingPage() {
  const { showToast } = useToast();
  const [sheets, setSheets] = useState([]);
  const [selectedSheetId, setSelectedSheetId] = useState('');
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [remarkDrafts, setRemarkDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const debouncedSearch = useDebounce(search, 300);

  // Modals
  const [googleOpen, setGoogleOpen] = useState(false);
  const [googleName, setGoogleName] = useState('');
  const [googleUrl, setGoogleUrl] = useState('');
  const [googleTab, setGoogleTab] = useState('');
  const [showScript, setShowScript] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importName, setImportName] = useState('');
  const [importWebAppUrl, setImportWebAppUrl] = useState('');
  const [importFile, setImportFile] = useState(null);
  const [busyModal, setBusyModal] = useState(false);

  const loadSheets = useCallback(async (keepSelected = true) => {
    try {
      const res = await callingApi.listSheets();
      const list = res.data.items || [];
      setSheets(list);
      if (!keepSelected || !selectedSheetId) {
        setSelectedSheetId(list[0]?._id || '');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [selectedSheetId, showToast]);

  const loadRecords = useCallback(async (page = 1) => {
    if (!selectedSheetId) {
      setRecords([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await callingApi.listRecords({
        sheetId: selectedSheetId,
        status: statusFilter,
        search: debouncedSearch,
        page,
        limit: 40,
      });
      const rows = res.data.items || [];
      setRecords(rows);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
      const drafts = {};
      rows.forEach((r) => { drafts[r._id] = r.remark || ''; });
      setRemarkDrafts(drafts);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedSheetId, statusFilter, debouncedSearch, showToast]);

  useEffect(() => { loadSheets(false); }, []);
  useEffect(() => { loadRecords(1); }, [loadRecords]);

  const activeSheet = sheets.find((s) => s._id === selectedSheetId) || null;

  const handleConnectGoogle = async (e) => {
    e.preventDefault();
    if (!googleUrl.trim()) return;
    setBusyModal(true);
    try {
      const res = await callingApi.connectGoogleSheet({
        name: googleName.trim(),
        webAppUrl: googleUrl.trim(),
        sheetTabName: googleTab.trim(),
      });
      showToast(res.message, 'success');
      setGoogleOpen(false);
      setGoogleName('');
      setGoogleUrl('');
      setGoogleTab('');
      await loadSheets(true);
      if (res.data?.sheet?._id) setSelectedSheetId(res.data.sheet._id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyModal(false);
    }
  };

  const handleImportFile = async (e) => {
    e.preventDefault();
    if (!importFile) {
      showToast('Please select an Excel or CSV file.', 'error');
      return;
    }
    setBusyModal(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      if (importName.trim()) fd.append('name', importName.trim());
      if (importWebAppUrl.trim()) fd.append('webAppUrl', importWebAppUrl.trim());
      const res = await callingApi.importFile(fd);
      showToast(res.message, 'success');
      setImportOpen(false);
      setImportName('');
      setImportWebAppUrl('');
      setImportFile(null);
      await loadSheets(true);
      if (res.data?.sheet?._id) setSelectedSheetId(res.data.sheet._id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyModal(false);
    }
  };

  const handleSyncNow = async () => {
    if (!activeSheet?._id) return;
    setSyncing(true);
    try {
      const res = await callingApi.syncSheet(activeSheet._id);
      showToast(res.message, 'success');
      await loadSheets(true);
      await loadRecords(pagination.page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteSheet = async () => {
    if (!activeSheet?._id) return;
    if (!window.confirm(`Remove "${activeSheet.name}" from Calling CRM? (Your Google Sheet will NOT be deleted.)`)) return;
    try {
      await callingApi.deleteSheet(activeSheet._id);
      showToast('Calling sheet removed from CRM.', 'success');
      setSelectedSheetId('');
      await loadSheets(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateRow = async (row, patch) => {
    if (savingId === row._id) return;
    setSavingId(row._id);
    try {
      const res = await callingApi.updateRecord(row._id, patch);
      const updated = res.data.record;
      setRecords((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      showToast(res.message, res.data.syncResult?.error ? 'warning' : 'success');
      loadSheets(true);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleConvertToProspect = async (row) => {
    if (savingId === row._id) return;
    setSavingId(row._id);
    try {
      const res = await callingApi.convertToProspect(row._id, {
        remark: remarkDrafts[row._id] ?? row.remark ?? '',
      });
      const updated = res.data.record;
      setRecords((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      showToast(res.message, 'success');
      loadSheets(true);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      showToast('Code.gs copied! Paste into Google Sheet -> Extensions -> Apps Script.', 'success');
    } catch {
      showToast('Could not copy automatically. Please select & copy the code.', 'error');
    }
  };

  return (
    <div className="calling-page">
      <div className="module-header">
        <div>
          <h1>Calling Workspace &amp; Google Sheet Sync</h1>
          <p>Tap Call or WhatsApp directly from mobile, update status/remarks (2-way sync), and convert interested rows into Prospects without deleting sheet rows.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => setGoogleOpen(true)}>
            <Sheet size={15} /> Connect Google Sheet
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setImportOpen(true)}>
            <Upload size={15} /> Import Excel / CSV
          </button>
        </div>
      </div>

      {/* Connected Sheets Strip */}
      {sheets.length > 0 && (
        <div className="calling-sheet-strip">
          {sheets.map((s) => (
            <button
              key={s._id}
              type="button"
              className={`calling-sheet-pill ${selectedSheetId === s._id ? 'active' : ''}`}
              onClick={() => setSelectedSheetId(s._id)}
            >
              <strong>{s.name}</strong>
              <small>
                {s.sourceType === 'google_sheet' ? 'Google Sheet' : 'File'} • {s.totalRows} rows • {s.prospectCount} Prospects
              </small>
            </button>
          ))}
        </div>
      )}

      {activeSheet && (
        <div className="calling-kpi-row">
          <div className="calling-kpi"><small>Total Rows</small><strong>{activeSheet.totalRows || 0}</strong></div>
          <div className="calling-kpi"><small>Called</small><strong>{activeSheet.calledCount || 0}</strong></div>
          <div className="calling-kpi"><small>Called Today</small><strong>{activeSheet.calledToday || 0}</strong></div>
          <div className="calling-kpi"><small>Prospects Created</small><strong>{activeSheet.prospectCount || 0}</strong></div>
        </div>
      )}

      <div className="card">
        <div className="module-toolbar">
          <input
            className="input toolbar-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, location, remark..."
          />
          <select className="select toolbar-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Call Statuses</option>
            {CALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
          {activeSheet?.webAppUrl && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSyncNow} disabled={syncing}>
              <RefreshCw size={14} /> {syncing ? 'Syncing...' : 'Sync Sheet'}
            </button>
          )}
          {activeSheet && (
            <button type="button" className="icon-action-btn danger" onClick={handleDeleteSheet} title="Remove sheet from CRM">
              <Trash2 size={15} />
            </button>
          )}
        </div>

        {!activeSheet ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
            <p style={{ margin: '0 0 12px' }}>No calling sheet connected yet. Connect a Google Sheet via Apps Script Web App URL or import Excel/CSV.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setGoogleOpen(true)}>
              <Sheet size={14} /> Connect Google Sheet Now
            </button>
          </div>
        ) : loading ? (
          <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading calling rows...</div>
        ) : records.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>No matching rows found.</div>
        ) : (
          <div className="calling-list">
            {records.map((row) => {
              const dial = cleanDialNumber(row.phone);
              const isBusy = savingId === row._id;
              return (
                <div key={row._id} className={`calling-row ${row.isProspect ? 'is-prospect' : ''}`}>
                  <div>
                    <div className="calling-info-head">
                      <div className="calling-title-group">
                        <span
                          className={`calling-sync-dot ${row.sheetSyncStatus || 'local'}`}
                          title={`Sheet sync: ${row.sheetSyncStatus || 'local'}`}
                        />
                        <span className="calling-client-name">{row.name || 'Unnamed'}</span>
                        <span className="calling-row-tag">#{row.sheetRowNumber}</span>
                        {row.isProspect && row.prospectRef && (
                          <Link href={`/prospects/${row.prospectRef}`} className="table-code" style={{ color: '#15803d', fontWeight: 800, fontSize: 11 }}>
                            {row.prospectId}
                          </Link>
                        )}
                      </div>
                      <div className="calling-dial-actions">
                        {dial && (
                          <a
                            href={`tel:${dial}`}
                            className="call-icon-btn"
                            aria-label="Call"
                            onClick={() => handleUpdateRow(row, { incrementCall: true })}
                          >
                            <Phone size={14} /><span className="btn-label">Call</span>
                          </a>
                        )}
                        {dial && (
                          <a
                            href={whatsappUrl(row.phone, row.name)}
                            target="_blank"
                            rel="noreferrer"
                            className="wa-icon-btn"
                            aria-label="WhatsApp"
                          >
                            <MessageCircle size={14} /><span className="btn-label">WA</span>
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="calling-client-meta">
                      <strong>{row.phone || 'No phone'}</strong>
                      {row.location ? ` • ${row.location}` : ''}
                      {row.requirement ? ` • ${row.requirement}` : ''}
                      {row.budget ? ` • ${row.budget}` : ''}
                    </div>
                  </div>

                  <div className="calling-controls-pair">
                    <select
                      className="select calling-status-select"
                      value={row.callStatus || 'Not Called'}
                      disabled={isBusy}
                      onChange={(e) => handleUpdateRow(row, { callStatus: e.target.value, incrementCall: false })}
                    >
                      {CALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>

                    <div className="calling-action-slot">
                      {row.isProspect && row.prospectRef ? (
                        <Link href={`/prospects/${row.prospectRef}`} className="btn btn-success btn-sm calling-prospect-btn">
                          {row.prospectId} →
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm calling-prospect-btn"
                          disabled={isBusy}
                          onClick={() => handleConvertToProspect(row)}
                        >
                          <UserPlus size={13} /> {isBusy ? '...' : 'Prospect'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="calling-remark-box">
                    <input
                      className="input calling-remark-input"
                      value={remarkDrafts[row._id] ?? ''}
                      onChange={(e) => setRemarkDrafts((prev) => ({ ...prev, [row._id]: e.target.value }))}
                      placeholder="Remark / client revert..."
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm calling-save-btn"
                      disabled={isBusy}
                      onClick={() => handleUpdateRow(row, { remark: remarkDrafts[row._id] ?? '' })}
                    >
                      Save
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeSheet && pagination.totalPages > 1 && (
          <div className="pagination-bar">
            <span>Showing {records.length} of {pagination.total} rows</span>
            <div className="pagination-btns">
              <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page <= 1} onClick={() => loadRecords(pagination.page - 1)}>Previous</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => loadRecords(pagination.page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Connect Google Sheet Modal (Asks Web App URL on-time!) */}
      <Modal open={googleOpen} wide title="Connect Google Sheet (2-Way Sync)" onClose={() => setGoogleOpen(false)}>
        <form onSubmit={handleConnectGoogle} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-field">
            <label>Google Apps Script Web App URL *</label>
            <input
              className="input"
              required
              value={googleUrl}
              onChange={(e) => setGoogleUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            />
          </div>
          <div className="crm-req-grid">
            <div className="form-field">
              <label>Sheet Label (optional)</label>
              <input className="input" value={googleName} onChange={(e) => setGoogleName(e.target.value)} placeholder="e.g. Gurgaon Cold Calling Dec" />
            </div>
            <div className="form-field">
              <label>Tab Name (optional — blank = 1st tab)</label>
              <input className="input" value={googleTab} onChange={(e) => setGoogleTab(e.target.value)} placeholder="e.g. Sheet1" />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowScript((v) => !v)}>
                {showScript ? 'Hide Code.gs' : 'Show Google Apps Script (Code.gs)'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyScript}>
                <Copy size={13} /> Copy Code.gs
              </button>
            </div>
            {showScript && <pre className="calling-code-pre">{APPS_SCRIPT_SNIPPET}</pre>}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setGoogleOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busyModal}>
              {busyModal ? 'Connecting...' : 'Connect & Load Sheet'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Import Excel / CSV Modal (Optional Google Web App URL link) */}
      <Modal open={importOpen} title="Import Calling Excel / CSV File" onClose={() => setImportOpen(false)}>
        <form onSubmit={handleImportFile} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-field">
            <label>Excel / CSV File (.xlsx, .xls, .csv) *</label>
            <input className="input" type="file" accept=".xlsx,.xls,.csv" required onChange={(e) => setImportFile(e.target.files?.[0] || null)} />
          </div>
          <div className="form-field">
            <label>Sheet Label (optional)</label>
            <input className="input" value={importName} onChange={(e) => setImportName(e.target.value)} placeholder="e.g. Plot Buyers Call List" />
          </div>
          <div className="form-field">
            <label>Optional Google Apps Script Web App URL (for 2-way sync)</label>
            <input
              className="input"
              value={importWebAppUrl}
              onChange={(e) => setImportWebAppUrl(e.target.value)}
              placeholder="Leave blank for local import, or paste /exec URL"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setImportOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busyModal}>
              {busyModal ? 'Importing...' : 'Import Sheet'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
