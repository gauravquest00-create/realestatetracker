'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check, Copy, LayoutGrid, MessageCircle, Phone, Play, RefreshCw,
  RotateCcw, Settings, Sheet, SkipForward, Square, Table2, Trash2, Upload, UserPlus,
} from 'lucide-react';
import { callingApi } from '../../../services/api/callingApi';
import { useDebounce } from '../../../hooks/useDebounce';
import { useToast } from '../../../contexts/ToastContext';
import Modal from '../../../components/common/Modal';
import {
  ALL_CALL_STATUSES,
  loadCallingSettings,
  saveCallingSettings,
} from '../../../utils/callingSettings';
import '../prospects/prospects.css';
import './calling.css';

const CALL_STATUSES = ALL_CALL_STATUSES;

const QUICK_REMARKS = [
  'Details Shared',
  'Call Tomorrow',
  'Out of Budget',
  'Looking for Plot',
  'Will Confirm',
  'Wrong Number',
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

function triggerDialer(phone = '') {
  const dial = cleanDialNumber(phone);
  if (!dial || typeof window === 'undefined') return false;
  try {
    window.location.href = `tel:${dial}`;
    return true;
  } catch {
    return false;
  }
}

export default function CallingPage() {
  const { showToast } = useToast();
  const [sheets, setSheets] = useState([]);
  const [selectedSheetId, setSelectedSheetId] = useState('');
  const [records, setRecords] = useState([]);
  const [statusCounts, setStatusCounts] = useState({ All: 0 });
  const [errorCount, setErrorCount] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('table');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const [remarkDrafts, setRemarkDrafts] = useState({});
  const [saveState, setSaveState] = useState({});
  const debounceTimers = useRef({});
  const lastSavedRemarks = useRef({});

  // Calling Settings (skip statuses + auto-dial toggle)
  const [callingCfg, setCallingCfg] = useState({
    includedStatuses: ALL_CALL_STATUSES.filter((s) => s !== 'Not Interested' && s !== 'Prospect'),
    autoDialOnAdvance: true,
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftCfg, setDraftCfg] = useState(callingCfg);

  // Auto Call Focus Mode
  const [autoCallActive, setAutoCallActive] = useState(false);
  const [autoCallQueueIds, setAutoCallQueueIds] = useState([]);
  const [autoCallCompletedIds, setAutoCallCompletedIds] = useState({});
  const [autoCallSkippedCount, setAutoCallSkippedCount] = useState(0);
  const [autoCallFocusId, setAutoCallFocusId] = useState('');
  const [autoCallBusy, setAutoCallBusy] = useState(false);
  const focusCardRef = useRef(null);

  // Connect / Import Modals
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

  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    const loaded = loadCallingSettings();
    setCallingCfg(loaded);
    setDraftCfg(loaded);
    try {
      const saved = window.localStorage.getItem('ret_calling_view');
      if (saved === 'table' || saved === 'cards') {
        setViewMode(saved);
      } else {
        setViewMode(window.innerWidth <= 900 ? 'cards' : 'table');
      }
    } catch {}
  }, []);

  const changeViewMode = (mode) => {
    setViewMode(mode);
    try { window.localStorage.setItem('ret_calling_view', mode); } catch {}
  };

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
        limit: 100,
      });
      const rows = res.data.items || [];
      setRecords(rows);
      setStatusCounts(res.data.statusCounts || { All: 0 });
      setErrorCount(res.data.errorCount || 0);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
      const drafts = {};
      rows.forEach((r) => {
        drafts[r._id] = r.remark || '';
        lastSavedRemarks.current[r._id] = r.remark || '';
      });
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

  // Build eligible Auto Call queue respecting Calling Settings
  const eligibleRows = records.filter((r) => callingCfg.includedStatuses.includes(r.callStatus || 'Not Called'));
  const skippedBySettingsCount = records.length - eligibleRows.length;

  const autoCallQueue = autoCallActive
    ? autoCallQueueIds
        .filter((id) => !autoCallCompletedIds[id])
        .map((id) => records.find((r) => r._id === id))
        .filter(Boolean)
    : [];

  const currentAutoRow = autoCallActive
    ? (autoCallQueue.find((r) => r._id === autoCallFocusId) || autoCallQueue[0] || null)
    : null;

  const persistRowUpdate = useCallback(async (row, patch, showMsg = false) => {
    setSaveState((prev) => ({ ...prev, [row._id]: 'saving' }));
    try {
      const res = await callingApi.updateRecord(row._id, patch);
      const updated = res.data.record;
      if (patch.remark !== undefined) {
        lastSavedRemarks.current[row._id] = updated.remark || '';
      }
      setRecords((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      const syncOk = !res.data.syncResult?.error;
      setSaveState((prev) => ({ ...prev, [row._id]: syncOk ? 'synced' : 'error' }));
      if (!syncOk) {
        setErrorCount((c) => c + 1);
      }
      if (showMsg) {
        showToast(res.message, syncOk ? 'success' : 'warning');
      }
      if (patch.callStatus !== undefined) {
        loadSheets(true);
      }
      return updated;
    } catch (err) {
      setSaveState((prev) => ({ ...prev, [row._id]: 'error' }));
      showToast(err.message, 'error');
      return null;
    }
  }, [loadSheets, showToast]);

  const handleRemarkType = (row, value) => {
    setRemarkDrafts((prev) => ({ ...prev, [row._id]: value }));
    setSaveState((prev) => ({ ...prev, [row._id]: 'saving' }));
    if (debounceTimers.current[row._id]) clearTimeout(debounceTimers.current[row._id]);
    debounceTimers.current[row._id] = setTimeout(() => {
      if (value !== lastSavedRemarks.current[row._id]) {
        persistRowUpdate(row, { remark: value }, false);
      } else {
        setSaveState((prev) => ({ ...prev, [row._id]: row.sheetSyncStatus || 'synced' }));
      }
    }, 850);
  };

  const handleRemarkFlush = (row) => {
    if (debounceTimers.current[row._id]) clearTimeout(debounceTimers.current[row._id]);
    const val = remarkDrafts[row._id] ?? '';
    if (val !== lastSavedRemarks.current[row._id]) {
      persistRowUpdate(row, { remark: val }, false);
    }
  };

  const handleConvertToProspect = async (row, remarkOverride = null) => {
    setSaveState((prev) => ({ ...prev, [row._id]: 'saving' }));
    try {
      const remarkToSend = remarkOverride !== null ? remarkOverride : (remarkDrafts[row._id] ?? row.remark ?? '');
      const res = await callingApi.convertToProspect(row._id, { remark: remarkToSend });
      const updated = res.data.record;
      setRecords((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      setRemarkDrafts((prev) => ({ ...prev, [updated._id]: updated.remark || '' }));
      lastSavedRemarks.current[updated._id] = updated.remark || '';
      setSaveState((prev) => ({ ...prev, [updated._id]: res.data.syncResult?.error ? 'error' : 'synced' }));
      showToast(res.message, 'success');
      loadSheets(true);
      return updated;
    } catch (err) {
      setSaveState((prev) => ({ ...prev, [row._id]: 'error' }));
      showToast(err.message, 'error');
      return null;
    }
  };

  const startAutoCall = () => {
    const freshCfg = loadCallingSettings();
    setCallingCfg(freshCfg);
    const eligible = records.filter((r) => freshCfg.includedStatuses.includes(r.callStatus || 'Not Called'));
    if (eligible.length === 0) {
      showToast('No records match your Auto Call status settings. Check Calling Settings.', 'info');
      return;
    }
    const firstUncalled = eligible.find((r) => (r.callStatus || 'Not Called') === 'Not Called');
    const ordered = firstUncalled
      ? [firstUncalled, ...eligible.filter((r) => r._id !== firstUncalled._id)]
      : eligible;

    setAutoCallQueueIds(ordered.map((r) => r._id));
    setAutoCallCompletedIds({});
    setAutoCallSkippedCount(records.length - eligible.length);
    setAutoCallFocusId(ordered[0]._id);
    setAutoCallActive(true);

    setTimeout(() => {
      try { focusCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch {}
    }, 60);

    // Immediately trigger dialer for the first contact if auto-dial is enabled
    if (freshCfg.autoDialOnAdvance && cleanDialNumber(ordered[0].phone)) {
      triggerDialer(ordered[0].phone);
    }
  };

  const stopAutoCall = () => {
    setAutoCallActive(false);
    setAutoCallQueueIds([]);
    setAutoCallCompletedIds({});
    setAutoCallFocusId('');
    loadSheets(true);
    loadRecords(pagination.page);
  };

  const skipAutoCallRow = (row) => {
    if (!row) return;
    const idx = autoCallQueue.findIndex((r) => r._id === row._id);
    const nextRow = autoCallQueue[idx + 1] || autoCallQueue[0];
    if (!nextRow || nextRow._id === row._id) {
      showToast('Only 1 record left in Auto Call queue.', 'info');
      return;
    }
    setAutoCallFocusId(nextRow._id);
    if (callingCfg.autoDialOnAdvance && cleanDialNumber(nextRow.phone)) {
      triggerDialer(nextRow.phone);
    }
  };

  // Handles ANY status event — INCLUDING re-selecting the EXACT same status!
  const handleStatusEvent = async (row, nextStatus, fromAutoCallPanel = false) => {
    if (!row || autoCallBusy) return;

    // Pick next contact BEFORE async save so auto-dial works smoothly with user gesture
    const remainingQueue = autoCallActive ? autoCallQueue.filter((r) => r._id !== row._id) : [];
    const nextAutoRow = remainingQueue[0] || null;

    if (autoCallActive) setAutoCallBusy(true);
    try {
      let updated = null;
      if (nextStatus === 'Prospect') {
        updated = await handleConvertToProspect(row);
      } else {
        const remarkToSend = remarkDrafts[row._id] ?? row.remark ?? '';
        updated = await persistRowUpdate(
          row,
          { callStatus: nextStatus, remark: remarkToSend, incrementCall: true },
          !autoCallActive && fromAutoCallPanel
        );
      }

      if (updated) {
        lastSavedRemarks.current[row._id] = updated.remark || '';
        setStatusCounts((prev) => {
          const next = { ...prev };
          const oldSt = row.callStatus || 'Not Called';
          const newSt = updated.callStatus || 'Not Called';
          if (oldSt !== newSt) {
            next[oldSt] = Math.max(0, (next[oldSt] || 0) - 1);
            next[newSt] = (next[newSt] || 0) + 1;
          }
          return next;
        });

        if (autoCallActive) {
          setAutoCallCompletedIds((prev) => ({ ...prev, [row._id]: true }));
          if (nextAutoRow) {
            setAutoCallFocusId(nextAutoRow._id);
            if (callingCfg.autoDialOnAdvance && cleanDialNumber(nextAutoRow.phone)) {
              triggerDialer(nextAutoRow.phone);
            }
          } else {
            showToast('Auto Call queue completed!', 'success');
            setAutoCallActive(false);
            setAutoCallQueueIds([]);
            setAutoCallCompletedIds({});
            setAutoCallFocusId('');
            loadSheets(true);
            loadRecords(pagination.page);
          }
        }
      }
    } finally {
      if (autoCallActive) setAutoCallBusy(false);
    }
  };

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

  const handleRetryFailed = async () => {
    if (!activeSheet?._id) return;
    setRetrying(true);
    try {
      const res = await callingApi.retrySync(activeSheet._id);
      showToast(res.message, res.data.failedCount > 0 ? 'warning' : 'success');
      await loadSheets(true);
      await loadRecords(pagination.page);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRetrying(false);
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

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      showToast('Code.gs copied! Paste into Google Sheet -> Extensions -> Apps Script.', 'success');
    } catch {
      showToast('Could not copy automatically. Please select & copy the code.', 'error');
    }
  };

  const chipList = [
    { key: 'All', label: `All (${statusCounts.All || 0})` },
    { key: 'Not Called', label: `Uncalled (${statusCounts['Not Called'] || 0})` },
    { key: 'Call Back', label: `Call Back (${statusCounts['Call Back'] || 0})` },
    { key: 'Interested', label: `Interested (${statusCounts.Interested || 0})` },
    { key: 'No Response', label: `RNR / No Resp (${statusCounts['No Response'] || 0})` },
    { key: 'Busy', label: `Busy (${statusCounts.Busy || 0})` },
    { key: 'Switch Off', label: `Switch Off (${statusCounts['Switch Off'] || 0})` },
    { key: 'Not Interested', label: `Not Int (${statusCounts['Not Interested'] || 0})` },
    { key: 'Prospect', label: `Prospects (${statusCounts.Prospect || 0})` },
  ];

  const renderSyncHint = (row) => {
    const st = saveState[row._id] || row.sheetSyncStatus || 'local';
    if (st === 'saving') return <span className="calling-autosave-hint saving">Saving…</span>;
    if (st === 'synced') return <span className="calling-autosave-hint synced">✓</span>;
    if (st === 'error') return <span className="calling-autosave-hint error">!</span>;
    return null;
  };

  const doneInSession = Object.keys(autoCallCompletedIds).length;
  const totalInSession = autoCallQueueIds.length;

  return (
    <div className="calling-page">
      <div className="calling-header">
        <div>
          <h1>Calling Workspace</h1>
          <p>Auto-save, smart fuzzy Google Sheet sync &amp; Auto Call with custom status rules.</p>
        </div>
        <div className="calling-header-actions">
          {activeSheet && records.length > 0 && (
            <button
              type="button"
              className={`btn btn-sm calling-btn-autocall ${autoCallActive ? 'active' : ''}`}
              onClick={autoCallActive ? stopAutoCall : startAutoCall}
            >
              {autoCallActive ? (
                <>
                  <Square size={13} /> Stop
                </>
              ) : (
                <>
                  <Play size={13} /> Auto Call ({eligibleRows.length})
                </>
              )}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            title="Auto Call Settings"
            onClick={() => { setDraftCfg(callingCfg); setSettingsOpen(true); }}
          >
            <Settings size={14} /> Rules
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setGoogleOpen(true)}>
            <Sheet size={14} /> Sheet
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setImportOpen(true)}>
            <Upload size={14} /> Import
          </button>
        </div>
      </div>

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
              <small>{s.totalRows} rows • {s.calledToday} today • {s.prospectCount} P</small>
            </button>
          ))}
        </div>
      )}

      {activeSheet && (
        <div className="calling-kpi-row">
          <div className="calling-kpi"><small>Total</small><strong>{activeSheet.totalRows || 0}</strong></div>
          <div className="calling-kpi"><small>Called</small><strong>{activeSheet.calledCount || 0}</strong></div>
          <div className="calling-kpi"><small>Today</small><strong>{activeSheet.calledToday || 0}</strong></div>
          <div className="calling-kpi"><small>Prospects</small><strong>{activeSheet.prospectCount || 0}</strong></div>
        </div>
      )}

      {/* FOCUSED AUTO CALL CARD — ZERO HORIZONTAL OVERFLOW ON MOBILE */}
      {autoCallActive && currentAutoRow && (
        <div ref={focusCardRef} className="auto-call-focus-card">
          <div className="auto-call-focus-head">
            <div className="auto-call-focus-top">
              <span className="auto-call-badge">
                <Play size={12} /> AUTO CALL • {doneInSession + 1} / {totalInSession}
                {autoCallSkippedCount > 0 ? ` (${autoCallSkippedCount} skipped)` : ''}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => skipAutoCallRow(currentAutoRow)}>
                  <SkipForward size={12} /> Skip
                </button>
                <button type="button" className="btn btn-danger btn-sm" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={stopAutoCall}>
                  <Square size={12} /> Exit
                </button>
              </div>
            </div>
            <h2 className="auto-call-name">
              #{currentAutoRow.sheetRowNumber} {currentAutoRow.name || 'Unnamed Contact'}
            </h2>
            <div className="auto-call-phone">{currentAutoRow.phone || 'No Phone Number'}</div>
            {[currentAutoRow.location, currentAutoRow.requirement, currentAutoRow.budget].filter(Boolean).length > 0 && (
              <div className="auto-call-meta">
                {[currentAutoRow.location, currentAutoRow.requirement, currentAutoRow.budget].filter(Boolean).join(' • ')}
              </div>
            )}
          </div>

          <div className="auto-call-focus-body">
            <div className="auto-call-dial-grid">
              <a
                href={`tel:${cleanDialNumber(currentAutoRow.phone)}`}
                className="auto-call-big-btn call"
                onClick={() => persistRowUpdate(currentAutoRow, { incrementCall: true }, false)}
              >
                <Phone size={16} /> Call Now
              </a>
              <a
                href={whatsappUrl(currentAutoRow.phone, currentAutoRow.name)}
                target="_blank"
                rel="noreferrer"
                className="auto-call-big-btn wa"
              >
                <MessageCircle size={16} /> WhatsApp
              </a>
            </div>

            <div className="auto-call-chips-wrap">
              {QUICK_REMARKS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="calling-chip-sm"
                  onClick={() => {
                    const cur = remarkDrafts[currentAutoRow._id] ?? '';
                    handleRemarkType(currentAutoRow, cur ? `${cur}, ${chip}` : chip);
                  }}
                >
                  + {chip}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                className="input"
                style={{ height: 38, fontSize: 13 }}
                value={remarkDrafts[currentAutoRow._id] ?? ''}
                onChange={(e) => handleRemarkType(currentAutoRow, e.target.value)}
                onBlur={() => handleRemarkFlush(currentAutoRow)}
                placeholder="Type remark (auto-saves to Sheet)..."
              />
              {renderSyncHint(currentAutoRow)}
            </div>

            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Tap status to save, hide &amp; call next (same status allowed)
            </div>
            <div className="auto-call-status-grid">
              {CALL_STATUSES.map((st) => {
                const isCur = (currentAutoRow.callStatus || 'Not Called') === st;
                const extra = st === 'Interested' ? 'green' : st === 'Not Interested' ? 'red' : st === 'Prospect' ? 'blue' : '';
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={autoCallBusy}
                    className={`auto-call-status-btn ${extra} ${isCur ? 'current' : ''}`}
                    onClick={() => handleStatusEvent(currentAutoRow, st, true)}
                  >
                    {isCur ? `✓ ${st}` : st}
                  </button>
                );
              })}
            </div>

            <div className="auto-call-footer">
              <label className="auto-call-toggle-pill">
                <input
                  type="checkbox"
                  checked={Boolean(callingCfg.autoDialOnAdvance)}
                  onChange={(e) => {
                    const updated = saveCallingSettings({ ...callingCfg, autoDialOnAdvance: e.target.checked });
                    setCallingCfg(updated);
                  }}
                />
                Auto-dial next contact
              </label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px', fontSize: 11 }}
                onClick={() => { setDraftCfg(callingCfg); setSettingsOpen(true); }}
              >
                <Settings size={12} /> Status Rules
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Flat Borderless List / Table */}
      <div className={`calling-surface ${autoCallActive ? 'auto-call-blur-bg' : ''}`}>
        <div className="calling-toolbar">
          <input
            className="input calling-toolbar-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, location, remark..."
          />
          <div className="calling-view-toggle" role="group" aria-label="View mode">
            <button type="button" className={viewMode === 'table' ? 'active' : ''} onClick={() => changeViewMode('table')}>
              <Table2 size={13} /> Table
            </button>
            <button type="button" className={viewMode === 'cards' ? 'active' : ''} onClick={() => changeViewMode('cards')}>
              <LayoutGrid size={13} /> Cards
            </button>
          </div>
          {activeSheet?.webAppUrl && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSyncNow} disabled={syncing}>
              <RefreshCw size={13} /> {syncing ? 'Syncing...' : 'Sync'}
            </button>
          )}
          {errorCount > 0 && activeSheet?.webAppUrl && (
            <button type="button" className="btn btn-danger btn-sm" onClick={handleRetryFailed} disabled={retrying}>
              <RotateCcw size={13} /> Retry ({errorCount})
            </button>
          )}
          {activeSheet && (
            <button type="button" className="icon-action-btn danger" onClick={handleDeleteSheet} title="Remove sheet from CRM">
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {activeSheet && (
          <div className="calling-filter-chips">
            {chipList.map((c) => (
              <button
                key={c.key}
                type="button"
                className={`calling-chip ${statusFilter === c.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(c.key)}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        {!activeSheet ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', background: '#fff', borderRadius: 10 }}>
            <p style={{ margin: '0 0 12px' }}>No calling sheet connected yet. Connect a Google Sheet or import Excel/CSV.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setGoogleOpen(true)}>
              <Sheet size={14} /> Connect Google Sheet
            </button>
          </div>
        ) : loading ? (
          <div style={{ padding: 20, color: 'var(--text-muted)' }}>Loading rows...</div>
        ) : records.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>No matching rows found.</div>
        ) : viewMode === 'table' ? (
          <div className="calling-table-wrap">
            <table className="calling-sheet-table">
              <thead>
                <tr>
                  <th style={{ width: 46 }}>#</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Location / Req</th>
                  <th style={{ minWidth: 210 }}>Remark (Auto-Saves)</th>
                  <th style={{ width: 175 }}>Call Status</th>
                  <th style={{ width: 78 }}>Dial</th>
                  <th style={{ width: 108 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((row) => {
                  const dial = cleanDialNumber(row.phone);
                  const stDot = saveState[row._id] || row.sheetSyncStatus || 'local';
                  return (
                    <tr key={row._id} className={row.isProspect ? 'is-prospect' : ''}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <span className={`calling-sync-dot ${stDot}`} title={`Sync: ${stDot}`} />
                          <strong>{row.sheetRowNumber}</strong>
                        </div>
                      </td>
                      <td style={{ fontWeight: 700, maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {row.name || 'Unnamed'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{row.phone || '—'}</td>
                      <td style={{ maxWidth: 185, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {[row.location, row.requirement, row.budget].filter(Boolean).join(' • ') || '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <input
                            className="sheet-cell-input"
                            value={remarkDrafts[row._id] ?? ''}
                            onChange={(e) => handleRemarkType(row, e.target.value)}
                            onBlur={() => handleRemarkFlush(row)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleRemarkFlush(row);
                                e.target.blur();
                              }
                            }}
                            placeholder="Type remark (auto-saves)..."
                          />
                          {renderSyncHint(row)}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <select
                            className="sheet-cell-select"
                            value={row.callStatus || 'Not Called'}
                            onChange={(e) => handleStatusEvent(row, e.target.value, false)}
                          >
                            {CALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                          <button
                            type="button"
                            className="relog-status-btn"
                            title={`Re-log "${row.callStatus || 'Not Called'}" again`}
                            onClick={() => handleStatusEvent(row, row.callStatus || 'Not Called', true)}
                          >
                            <Check size={12} />
                          </button>
                        </div>
                      </td>
                      <td>
                        <div className="calling-dial-actions">
                          {dial && (
                            <a href={`tel:${dial}`} className="call-icon-btn" title="Call" onClick={() => persistRowUpdate(row, { incrementCall: true }, false)}>
                              <Phone size={13} />
                            </a>
                          )}
                          {dial && (
                            <a href={whatsappUrl(row.phone, row.name)} target="_blank" rel="noreferrer" className="wa-icon-btn" title="WhatsApp">
                              <MessageCircle size={13} />
                            </a>
                          )}
                        </div>
                      </td>
                      <td>
                        {row.isProspect && row.prospectRef ? (
                          <Link href={`/prospects/${row.prospectRef}`} className="btn btn-success btn-sm" style={{ padding: '4px 8px', fontSize: 11.5 }}>
                            {row.prospectId} →
                          </Link>
                        ) : (
                          <button type="button" className="btn btn-primary btn-sm" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => handleConvertToProspect(row)}>
                            <UserPlus size={12} /> Prospect
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="calling-list">
            {records.map((row) => {
              const dial = cleanDialNumber(row.phone);
              const stDot = saveState[row._id] || row.sheetSyncStatus || 'local';
              return (
                <div key={row._id} className={`calling-row ${row.isProspect ? 'is-prospect' : ''}`}>
                  <div>
                    <div className="calling-info-head">
                      <div className="calling-title-group">
                        <span className={`calling-sync-dot ${stDot}`} />
                        <span className="calling-client-name">{row.name || 'Unnamed'}</span>
                        <span className="calling-row-tag">#{row.sheetRowNumber}</span>
                        {renderSyncHint(row)}
                      </div>
                      <div className="calling-dial-actions">
                        {dial && (
                          <a href={`tel:${dial}`} className="call-icon-btn" aria-label="Call" onClick={() => persistRowUpdate(row, { incrementCall: true }, false)}>
                            <Phone size={14} />
                          </a>
                        )}
                        {dial && (
                          <a href={whatsappUrl(row.phone, row.name)} target="_blank" rel="noreferrer" className="wa-icon-btn" aria-label="WhatsApp">
                            <MessageCircle size={14} />
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="calling-client-meta">
                      <strong>{row.phone || 'No phone'}</strong>
                      {[row.location, row.requirement, row.budget].filter(Boolean).length > 0 && ` • ${[row.location, row.requirement, row.budget].filter(Boolean).join(' • ')}`}
                    </div>
                  </div>

                  <input
                    className="input"
                    style={{ height: 34, fontSize: 12.5, padding: '4px 9px' }}
                    value={remarkDrafts[row._id] ?? ''}
                    onChange={(e) => handleRemarkType(row, e.target.value)}
                    onBlur={() => handleRemarkFlush(row)}
                    placeholder="Type remark (auto-saves to Sheet)..."
                  />

                  <div className="calling-controls-pair">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <select
                        className="select"
                        style={{ height: 34, fontSize: 12.5, padding: '4px 8px', flex: 1 }}
                        value={row.callStatus || 'Not Called'}
                        onChange={(e) => handleStatusEvent(row, e.target.value, false)}
                      >
                        {CALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                      <button
                        type="button"
                        className="relog-status-btn"
                        style={{ height: 34, width: 32 }}
                        title={`Re-log "${row.callStatus || 'Not Called'}" again`}
                        onClick={() => handleStatusEvent(row, row.callStatus || 'Not Called', true)}
                      >
                        <Check size={14} />
                      </button>
                    </div>
                    {row.isProspect && row.prospectRef ? (
                      <Link href={`/prospects/${row.prospectRef}`} className="btn btn-success btn-sm" style={{ height: 34 }}>
                        {row.prospectId} →
                      </Link>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" style={{ height: 34 }} onClick={() => handleConvertToProspect(row)}>
                        <UserPlus size={13} /> Prospect
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeSheet && pagination.totalPages > 1 && (
          <div className="pagination-bar" style={{ padding: '6px 2px' }}>
            <span>Showing {records.length} of {pagination.total} rows</span>
            <div className="pagination-btns">
              <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page <= 1} onClick={() => loadRecords(pagination.page - 1)}>Previous</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => loadRecords(pagination.page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Calling Status Rules Modal (Synced with Settings -> Calling) */}
      <Modal open={settingsOpen} title="Auto Call Settings (Status Rules)" onClose={() => setSettingsOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            Tick statuses to include in <strong>Auto Call</strong>. Unticked statuses (default: <strong>Not Interested</strong> &amp; <strong>Prospect</strong>) are skipped for manual calling.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 8 }}>
            {ALL_CALL_STATUSES.map((st) => {
              const checked = draftCfg.includedStatuses.includes(st);
              return (
                <label
                  key={st}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: checked ? '1px solid #2563eb' : '1px solid #dbe4f0',
                    background: checked ? '#eff6ff' : '#fff',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? Array.from(new Set([...draftCfg.includedStatuses, st]))
                        : draftCfg.includedStatuses.filter((item) => item !== st);
                      setDraftCfg({ ...draftCfg, includedStatuses: next });
                    }}
                  />
                  {st}
                </label>
              );
            })}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={Boolean(draftCfg.autoDialOnAdvance)}
              onChange={(e) => setDraftCfg({ ...draftCfg, autoDialOnAdvance: e.target.checked })}
            />
            Auto-open phone dialer when moving to next contact
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSettingsOpen(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const saved = saveCallingSettings(draftCfg);
                setCallingCfg(saved);
                setSettingsOpen(false);
                showToast('Calling rules saved!', 'success');
              }}
            >
              Save Rules
            </button>
          </div>
        </div>
      </Modal>

      {/* Connect Google Sheet Modal */}
      <Modal open={googleOpen} wide title="Connect Google Sheet (2-Way Sync)" onClose={() => setGoogleOpen(false)}>
        <form onSubmit={handleConnectGoogle} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-field">
            <label>Google Apps Script Web App URL *</label>
            <input className="input" required value={googleUrl} onChange={(e) => setGoogleUrl(e.target.value)} placeholder="https://script.google.com/macros/s/AKfycb.../exec" />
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
            <button type="submit" className="btn btn-primary" disabled={busyModal}>{busyModal ? 'Connecting...' : 'Connect & Load Sheet'}</button>
          </div>
        </form>
      </Modal>

      {/* Import Excel / CSV Modal */}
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
            <input className="input" value={importWebAppUrl} onChange={(e) => setImportWebAppUrl(e.target.value)} placeholder="Leave blank for local import, or paste /exec URL" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setImportOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busyModal}>{busyModal ? 'Importing...' : 'Import Sheet'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
