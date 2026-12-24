'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check, Copy, Headphones, LayoutGrid, MessageCircle, Phone, Play, RefreshCw,
  RotateCcw, Sheet, SkipForward, Square, Table2, Trash2, Upload, UserPlus,
} from 'lucide-react';
import { callingApi } from '../../../services/api/callingApi';
import { useDebounce } from '../../../hooks/useDebounce';
import { useToast } from '../../../contexts/ToastContext';
import Modal from '../../../components/common/Modal';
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
  const [saveState, setSaveState] = useState({}); // { [id]: 'saving' | 'synced' | 'error' }
  const debounceTimers = useRef({});
  const lastSavedRemarks = useRef({});

  // Power Dialer Mode
  const [dialerOpen, setDialerOpen] = useState(false);
  const [dialerQueue, setDialerQueue] = useState([]);
  const [dialerIndex, setDialerIndex] = useState(0);
  const [dialerRemark, setDialerRemark] = useState('');
  const [dialerBusy, setDialerBusy] = useState(false);

  // Auto Call Focus Mode (highlights one row, blurs rest, hides completed on any status event)
  const [autoCallActive, setAutoCallActive] = useState(false);
  const [autoCallHiddenIds, setAutoCallHiddenIds] = useState({});
  const [autoCallFocusId, setAutoCallFocusId] = useState('');
  const [autoCallBusy, setAutoCallBusy] = useState(false);
  const activeRowRef = useRef(null);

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

  const visibleRecords = autoCallActive
    ? records.filter((r) => !autoCallHiddenIds[r._id])
    : records;

  const currentAutoRow = autoCallActive
    ? (visibleRecords.find((r) => r._id === autoCallFocusId) || visibleRecords[0] || null)
    : null;

  useEffect(() => {
    if (autoCallActive && currentAutoRow && activeRowRef.current) {
      try {
        activeRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch {}
    }
  }, [autoCallActive, currentAutoRow?._id]);

  const startAutoCall = () => {
    if (records.length === 0) {
      showToast('No records available to auto call.', 'info');
      return;
    }
    const firstUncalled = records.find((r) => (r.callStatus || 'Not Called') === 'Not Called');
    const target = firstUncalled || records[0];
    setAutoCallHiddenIds({});
    setAutoCallFocusId(target._id);
    setAutoCallActive(true);
    showToast('Auto Call started — update status (even same status) to move to next record.', 'info');
  };

  const stopAutoCall = () => {
    setAutoCallActive(false);
    setAutoCallFocusId('');
    setAutoCallHiddenIds({});
    loadSheets(true);
    loadRecords(pagination.page);
  };

  const skipAutoCallRow = (row) => {
    if (!row) return;
    const idx = visibleRecords.findIndex((r) => r._id === row._id);
    const nextRow = visibleRecords[idx + 1] || visibleRecords[0];
    if (nextRow && nextRow._id !== row._id) {
      setAutoCallFocusId(nextRow._id);
    } else {
      showToast('This is the only remaining record.', 'info');
    }
  };

  // Handles ANY status event (including re-selecting the EXACT same status!)
  const handleStatusEvent = async (row, nextStatus, fromAutoCallPanel = false) => {
    if (!row || autoCallBusy) return;
    if (nextStatus === 'Prospect') {
      if (autoCallActive) setAutoCallBusy(true);
      try {
        const updated = await handleConvertToProspect(row);
        if (updated && autoCallActive) {
          const remaining = visibleRecords.filter((r) => r._id !== row._id);
          setAutoCallHiddenIds((prev) => ({ ...prev, [row._id]: true }));
          if (remaining.length > 0) {
            setAutoCallFocusId(remaining[0]._id);
          } else {
            showToast('Auto Call completed! All records handled.', 'success');
            setAutoCallActive(false);
            setAutoCallFocusId('');
            setAutoCallHiddenIds({});
            loadSheets(true);
            loadRecords(pagination.page);
          }
        }
      } finally {
        if (autoCallActive) setAutoCallBusy(false);
      }
      return;
    }

    if (autoCallActive) setAutoCallBusy(true);
    try {
      const remarkToSend = remarkDrafts[row._id] ?? row.remark ?? '';
      const updated = await persistRowUpdate(
        row,
        {
          callStatus: nextStatus,
          remark: remarkToSend,
          incrementCall: true,
        },
        !autoCallActive && fromAutoCallPanel
      );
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
          const remaining = visibleRecords.filter((r) => r._id !== row._id);
          setAutoCallHiddenIds((prev) => ({ ...prev, [row._id]: true }));
          if (remaining.length > 0) {
            const idx = visibleRecords.findIndex((r) => r._id === row._id);
            const nextPick = visibleRecords[idx + 1] || remaining[0];
            setAutoCallFocusId(nextPick._id);
          } else {
            showToast('Auto Call completed! All records handled.', 'success');
            setAutoCallActive(false);
            setAutoCallFocusId('');
            setAutoCallHiddenIds({});
            loadSheets(true);
            loadRecords(pagination.page);
          }
        }
      }
    } finally {
      if (autoCallActive) setAutoCallBusy(false);
    }
  };

  // Core silent auto-save helper (no intrusive toast on every keystroke!)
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

  // Debounced auto-save when typing remark (Google Sheet style — ZERO Save button needed!)
  const handleRemarkType = (row, value) => {
    setRemarkDrafts((prev) => ({ ...prev, [row._id]: value }));
    setSaveState((prev) => ({ ...prev, [row._id]: 'saving' }));
    if (debounceTimers.current[row._id]) {
      clearTimeout(debounceTimers.current[row._id]);
    }
    debounceTimers.current[row._id] = setTimeout(() => {
      if (value !== lastSavedRemarks.current[row._id]) {
        persistRowUpdate(row, { remark: value }, false);
      } else {
        setSaveState((prev) => ({ ...prev, [row._id]: row.sheetSyncStatus || 'synced' }));
      }
    }, 850);
  };

  const handleRemarkFlush = (row) => {
    if (debounceTimers.current[row._id]) {
      clearTimeout(debounceTimers.current[row._id]);
    }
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

  // Power Dialer Launcher
  const openPowerDialer = async () => {
    if (!selectedSheetId) return;
    try {
      const res = await callingApi.listRecords({ sheetId: selectedSheetId, status: 'Not Called', limit: 150 });
      const queue = res.data.items || [];
      if (queue.length === 0) {
        showToast('No "Not Called" rows left — all contacts worked!', 'info');
        return;
      }
      setDialerQueue(queue);
      setDialerIndex(0);
      setDialerRemark(queue[0].remark || '');
      setDialerOpen(true);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const currentDialerRow = dialerQueue[dialerIndex] || null;

  const advanceDialer = (nextIdx) => {
    if (nextIdx >= dialerQueue.length) {
      showToast('Queue completed! Great calling session.', 'success');
      setDialerOpen(false);
      loadSheets(true);
      loadRecords(1);
      return;
    }
    setDialerIndex(nextIdx);
    setDialerRemark(dialerQueue[nextIdx]?.remark || '');
  };

  const handleDialerOutcome = async (status) => {
    if (!currentDialerRow || dialerBusy) return;
    setDialerBusy(true);
    try {
      if (status === 'Prospect') {
        await handleConvertToProspect(currentDialerRow, dialerRemark);
      } else {
        await persistRowUpdate(currentDialerRow, {
          callStatus: status,
          remark: dialerRemark,
          incrementCall: true,
        }, false);
      }
      advanceDialer(dialerIndex + 1);
    } finally {
      setDialerBusy(false);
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

  return (
    <div className="calling-page">
      <div className="module-header">
        <div>
          <h1>Calling Workspace</h1>
          <p>Zero-button auto-save, spreadsheet table view, smart fuzzy Google Sheet sync &amp; Power Dialer.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {activeSheet && records.length > 0 && (
            <button
              type="button"
              className={`btn calling-btn-autocall ${autoCallActive ? 'active' : ''}`}
              onClick={autoCallActive ? stopAutoCall : startAutoCall}
            >
              {autoCallActive ? (
                <>
                  <Square size={14} /> Stop Auto Call
                </>
              ) : (
                <>
                  <Play size={14} /> Auto Call ({visibleRecords.length})
                </>
              )}
            </button>
          )}
          {activeSheet && !autoCallActive && (statusCounts['Not Called'] || 0) > 0 && (
            <button type="button" className="btn btn-secondary" onClick={openPowerDialer}>
              <Headphones size={15} /> Power Dialer
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setGoogleOpen(true)}>
            <Sheet size={15} /> Connect Sheet
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setImportOpen(true)}>
            <Upload size={15} /> Import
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

      <div className="card">
        <div className="module-toolbar">
          <input
            className="input toolbar-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, location, remark..."
          />
          <div className="calling-view-toggle" role="group" aria-label="View mode">
            <button type="button" className={viewMode === 'table' ? 'active' : ''} onClick={() => changeViewMode('table')}>
              <Table2 size={14} /> Table
            </button>
            <button type="button" className={viewMode === 'cards' ? 'active' : ''} onClick={() => changeViewMode('cards')}>
              <LayoutGrid size={14} /> Cards
            </button>
          </div>
          {activeSheet?.webAppUrl && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSyncNow} disabled={syncing}>
              <RefreshCw size={14} /> {syncing ? 'Syncing...' : 'Sync Sheet'}
            </button>
          )}
          {errorCount > 0 && activeSheet?.webAppUrl && (
            <button type="button" className="btn btn-danger btn-sm" onClick={handleRetryFailed} disabled={retrying}>
              <RotateCcw size={13} /> Retry Failed ({errorCount})
            </button>
          )}
          {activeSheet && (
            <button type="button" className="icon-action-btn danger" onClick={handleDeleteSheet} title="Remove sheet from CRM">
              <Trash2 size={15} />
            </button>
          )}
        </div>

        {/* One-tap Filter Chips */}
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

        {autoCallActive && currentAutoRow && (
          <div className="auto-call-banner" style={{ margin: '8px 12px 0' }}>
            <div className="auto-call-banner-info">
              <strong>
                <Play size={14} /> Auto Call Active • {Object.keys(autoCallHiddenIds).length + 1} / {records.length}
              </strong>
              <small>
                Now calling: {currentAutoRow.name || 'Unnamed'} ({currentAutoRow.phone || 'No Phone'}) • Select any status (even same) to save, hide &amp; open next
              </small>
            </div>
            <div className="auto-call-banner-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => skipAutoCallRow(currentAutoRow)}>
                <SkipForward size={13} /> Skip
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={stopAutoCall}>
                <Square size={13} /> Exit
              </button>
            </div>
          </div>
        )}

        {!activeSheet ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
            <p style={{ margin: '0 0 12px' }}>No calling sheet connected yet. Connect a Google Sheet or import Excel/CSV.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setGoogleOpen(true)}>
              <Sheet size={14} /> Connect Google Sheet
            </button>
          </div>
        ) : loading ? (
          <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading rows...</div>
        ) : records.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>No matching rows found.</div>
        ) : viewMode === 'table' ? (
          <div className="calling-table-wrap">
            <table className="calling-sheet-table">
              <thead>
                <tr>
                  <th style={{ width: 48 }}>#</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Location / Req</th>
                  <th style={{ minWidth: 220 }}>Remark (Auto-Saves)</th>
                  <th style={{ width: 175 }}>Call Status</th>
                  <th style={{ width: 82 }}>Dial</th>
                  <th style={{ width: 112 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map((row) => {
                  const dial = cleanDialNumber(row.phone);
                  const stDot = saveState[row._id] || row.sheetSyncStatus || 'local';
                  const isActiveRow = autoCallActive && currentAutoRow?._id === row._id;
                  const isBlurredRow = autoCallActive && !isActiveRow;
                  const rowCls = [
                    row.isProspect ? 'is-prospect' : '',
                    isActiveRow ? 'auto-call-active' : '',
                    isBlurredRow ? 'auto-call-blurred' : '',
                  ].filter(Boolean).join(' ');
                  return (
                    <React.Fragment key={row._id}>
                      <tr
                        ref={isActiveRow ? activeRowRef : null}
                        className={rowCls}
                      >
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span className={`calling-sync-dot ${stDot}`} title={`Sync: ${stDot}`} />
                            <strong>{row.sheetRowNumber}</strong>
                          </div>
                        </td>
                        <td style={{ fontWeight: 700, maxWidth: 210, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {row.name || 'Unnamed'}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{row.phone || '—'}</td>
                        <td style={{ maxWidth: 190, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
                              disabled={autoCallBusy && isActiveRow}
                              onChange={(e) => handleStatusEvent(row, e.target.value, false)}
                            >
                              {CALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                            </select>
                            <button
                              type="button"
                              className="relog-status-btn"
                              title={`Re-log "${row.callStatus || 'Not Called'}" again`}
                              disabled={autoCallBusy && isActiveRow}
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
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ padding: '4px 8px', fontSize: 11.5 }}
                              onClick={() => (autoCallActive ? handleStatusEvent(row, 'Prospect', true) : handleConvertToProspect(row))}
                            >
                              <UserPlus size={12} /> Prospect
                            </button>
                          )}
                        </td>
                      </tr>
                      {isActiveRow && (
                        <tr key={`${row._id}-panel`} className="auto-call-active">
                          <td colSpan={8} style={{ padding: 0 }}>
                            <div className="auto-call-focus-panel">
                              <div className="auto-call-status-strip">
                                {QUICK_REMARKS.map((chip) => (
                                  <button
                                    key={chip}
                                    type="button"
                                    className="calling-chip-sm"
                                    onClick={() => {
                                      const cur = remarkDrafts[row._id] ?? '';
                                      handleRemarkType(row, cur ? `${cur}, ${chip}` : chip);
                                    }}
                                  >
                                    + {chip}
                                  </button>
                                ))}
                              </div>
                              <div className="auto-call-status-strip">
                                {CALL_STATUSES.map((st) => {
                                  const isCur = (row.callStatus || 'Not Called') === st;
                                  const extra = st === 'Interested' ? 'green' : st === 'Not Interested' ? 'red' : st === 'Prospect' ? 'blue' : '';
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={autoCallBusy}
                                      className={`auto-call-status-btn ${extra} ${isCur ? 'current' : ''}`}
                                      onClick={() => handleStatusEvent(row, st, true)}
                                    >
                                      {isCur ? `✓ ${st}` : st}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="calling-list">
            {visibleRecords.map((row) => {
              const dial = cleanDialNumber(row.phone);
              const stDot = saveState[row._id] || row.sheetSyncStatus || 'local';
              const isActiveRow = autoCallActive && currentAutoRow?._id === row._id;
              const isBlurredRow = autoCallActive && !isActiveRow;
              const rowCls = [
                'calling-row',
                row.isProspect ? 'is-prospect' : '',
                isActiveRow ? 'auto-call-active' : '',
                isBlurredRow ? 'auto-call-blurred' : '',
              ].filter(Boolean).join(' ');
              return (
                <div
                  key={row._id}
                  ref={isActiveRow ? activeRowRef : null}
                  className={rowCls}
                >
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
                        disabled={autoCallBusy && isActiveRow}
                        onChange={(e) => handleStatusEvent(row, e.target.value, false)}
                      >
                        {CALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                      <button
                        type="button"
                        className="relog-status-btn"
                        style={{ height: 34, width: 32 }}
                        title={`Re-log "${row.callStatus || 'Not Called'}" again`}
                        disabled={autoCallBusy && isActiveRow}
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
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ height: 34 }}
                        onClick={() => (autoCallActive ? handleStatusEvent(row, 'Prospect', true) : handleConvertToProspect(row))}
                      >
                        <UserPlus size={13} /> Prospect
                      </button>
                    )}
                  </div>

                  {isActiveRow && (
                    <div className="auto-call-focus-panel" style={{ borderRadius: 8 }}>
                      <div className="auto-call-status-strip">
                        {QUICK_REMARKS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            className="calling-chip-sm"
                            onClick={() => {
                              const cur = remarkDrafts[row._id] ?? '';
                              handleRemarkType(row, cur ? `${cur}, ${chip}` : chip);
                            }}
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                      <div className="auto-call-status-strip">
                        {CALL_STATUSES.map((st) => {
                          const isCur = (row.callStatus || 'Not Called') === st;
                          const extra = st === 'Interested' ? 'green' : st === 'Not Interested' ? 'red' : st === 'Prospect' ? 'blue' : '';
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={autoCallBusy}
                              className={`auto-call-status-btn ${extra} ${isCur ? 'current' : ''}`}
                              onClick={() => handleStatusEvent(row, st, true)}
                            >
                              {isCur ? `✓ ${st}` : st}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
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

      {/* POWER DIALER MODE MODAL */}
      <Modal
        open={dialerOpen && Boolean(currentDialerRow)}
        title={`Power Dialer • ${dialerIndex + 1} of ${dialerQueue.length}`}
        onClose={() => { setDialerOpen(false); loadSheets(true); loadRecords(1); }}
      >
        {currentDialerRow && (
          <div className="dialer-card">
            <div className="dialer-hero">
              <small>Row #{currentDialerRow.sheetRowNumber} • {activeSheet?.name}</small>
              <h2>{currentDialerRow.name || 'Unnamed Contact'}</h2>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#e2e8f0' }}>{currentDialerRow.phone || 'No Phone'}</div>
              <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                {[currentDialerRow.location, currentDialerRow.requirement, currentDialerRow.budget].filter(Boolean).join(' • ') || 'No extra details'}
              </div>
            </div>

            <div className="dialer-big-actions">
              <a
                href={`tel:${cleanDialNumber(currentDialerRow.phone)}`}
                className="dialer-big-btn"
                style={{ background: '#2563eb' }}
              >
                <Phone size={18} /> Call Now
              </a>
              <a
                href={whatsappUrl(currentDialerRow.phone, currentDialerRow.name)}
                target="_blank"
                rel="noreferrer"
                className="dialer-big-btn"
                style={{ background: '#16a34a' }}
              >
                <MessageCircle size={18} /> WhatsApp
              </a>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {QUICK_REMARKS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="calling-chip-sm"
                  onClick={() => setDialerRemark((prev) => (prev ? `${prev}, ${chip}` : chip))}
                >
                  + {chip}
                </button>
              ))}
            </div>

            <input
              className="input"
              value={dialerRemark}
              onChange={(e) => setDialerRemark(e.target.value)}
              placeholder="Call remark / client response..."
            />

            <div className="dialer-outcomes">
              <button type="button" className="dialer-outcome-btn" disabled={dialerBusy} onClick={() => handleDialerOutcome('No Response')}>RNR / No Response</button>
              <button type="button" className="dialer-outcome-btn" disabled={dialerBusy} onClick={() => handleDialerOutcome('Busy')}>Busy</button>
              <button type="button" className="dialer-outcome-btn" disabled={dialerBusy} onClick={() => handleDialerOutcome('Switch Off')}>Switch Off</button>
              <button type="button" className="dialer-outcome-btn" disabled={dialerBusy} onClick={() => handleDialerOutcome('Call Back')}>Call Back</button>
              <button type="button" className="dialer-outcome-btn red" disabled={dialerBusy} onClick={() => handleDialerOutcome('Not Interested')}>Not Interested</button>
              <button type="button" className="dialer-outcome-btn green" disabled={dialerBusy} onClick={() => handleDialerOutcome('Interested')}>Interested</button>
              <button type="button" className="dialer-outcome-btn blue" style={{ gridColumn: '1 / -1' }} disabled={dialerBusy} onClick={() => handleDialerOutcome('Prospect')}>
                <UserPlus size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Mark Prospect &amp; Next →
              </button>
            </div>
          </div>
        )}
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
