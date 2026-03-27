/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Modem Log Page
   Log → Modem Log
   
   Features:
   - Modem-specific log entries (filtered from syslog)
   - Category filters: AT Commands, Connection, SIM, Errors
   - Auto-refresh with polling
   - AT Command Terminal for raw modem debugging
   - Download log
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _pollTimer = null;
let _autoScroll = true;
let _allLines = [];
let _categoryFilter = 'all';
let _searchTerm = '';

const CATEGORIES = {
    all:        { label: 'All',           match: null },
    at:         { label: 'AT Commands',   match: /AT[+A-Z]|^\+[A-Z]/i },
    connection: { label: 'Connection',    match: /connect|disconnect|register|attach|detach|handover|pdn/i },
    sim:        { label: 'SIM Events',    match: /sim|iccid|imsi|pin|puk|inserted|removed/i },
    signal:     { label: 'Signal',        match: /rssi|rsrp|rsrq|sinr|signal|csq|cell/i },
    error:      { label: 'Errors',        match: /error|fail|timeout|cme|cms|no carrier/i },
};

/* ── Color log lines by category ─────────────────────────────── */
function getLineCategory(line) {
    if (CATEGORIES.error.match.test(line)) return 'error';
    if (CATEGORIES.at.match.test(line)) return 'at';
    if (CATEGORIES.connection.match.test(line)) return 'connection';
    if (CATEGORIES.sim.match.test(line)) return 'sim';
    if (CATEGORIES.signal.match.test(line)) return 'signal';
    return 'info';
}

const CAT_COLORS = {
    error:      { color: '#ef4444', bg: '#fef2f2' },
    at:         { color: '#8b5cf6', bg: '#f5f3ff' },
    connection: { color: '#3b82f6', bg: '#eff6ff' },
    sim:        { color: '#f59e0b', bg: '#fffbeb' },
    signal:     { color: '#06b6d4', bg: '#ecfeff' },
    info:       { color: '#94a3b8', bg: '#f8fafc' },
};

function colorLine(line) {
    const cat = getLineCategory(line);
    const c = CAT_COLORS[cat] || CAT_COLORS.info;
    const escaped = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return '<div style="padding:2px 8px;border-left:3px solid ' + c.color + ';background:' + c.bg + ';margin-bottom:1px;font-size:0.8rem;line-height:1.5;word-break:break-all">' + escaped + '</div>';
}

/* ── Filter lines ────────────────────────────────────────────── */
function getFilteredLines() {
    return _allLines.filter(function(line) {
        if (!line.trim()) return false;
        if (_categoryFilter !== 'all') {
            const catInfo = CATEGORIES[_categoryFilter];
            if (catInfo && catInfo.match && !catInfo.match.test(line)) return false;
        }
        if (_searchTerm && line.toLowerCase().indexOf(_searchTerm) < 0) return false;
        return true;
    });
}

function renderLogContent() {
    const filtered = getFilteredLines();
    if (filtered.length === 0) {
        return '<div style="padding:24px;text-align:center;color:var(--color-text-muted)">No modem log entries match the current filter</div>';
    }
    return filtered.map(colorLine).join('');
}

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let logData = '';
    try {
        const result = await api.getModemLog();
        logData = result.log || result || '';
    } catch (e) {
        console.warn('[ModemLog] Failed to load log:', e);
    }

    _allLines = (typeof logData === 'string') ? logData.split('\n') : [];

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('cellular', 22)} Modem Log</h1>
        <p class="page-description">Cellular modem events, AT command history, and connection status</p>
    </div>

    <!-- Controls -->
    <div class="card" style="margin-bottom:12px">
        <div class="card-body" style="padding:12px 16px">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <!-- Category filter -->
                <select class="form-select" id="mlog-category" style="width:140px;height:32px;font-size:0.85rem">
                    ${Object.entries(CATEGORIES).map(function([k, v]) {
                        return '<option value="' + k + '">' + v.label + '</option>';
                    }).join('')}
                </select>

                <!-- Search -->
                <input type="text" class="form-input" id="mlog-search" placeholder="Search..."
                    style="width:180px;height:32px;font-size:0.85rem">

                <div style="flex:1"></div>

                <span id="mlog-count" style="font-size:0.8rem;color:var(--color-text-muted)">${_allLines.length} entries</span>

                <label style="display:flex;align-items:center;gap:4px;font-size:0.8rem;color:var(--color-text-muted);cursor:pointer">
                    <input type="checkbox" id="mlog-auto-refresh" checked>
                    Auto (5s)
                </label>

                <label style="display:flex;align-items:center;gap:4px;font-size:0.8rem;color:var(--color-text-muted);cursor:pointer">
                    <input type="checkbox" id="mlog-auto-scroll" checked>
                    Scroll
                </label>

                <button class="btn btn-sm btn-outline" id="mlog-refresh-btn">Refresh</button>
                <button class="btn btn-sm btn-outline" id="mlog-download-btn">Download</button>
            </div>
        </div>
    </div>

    <!-- Log Viewer -->
    <div class="card" style="margin-bottom:20px">
        <div id="mlog-viewer"
            style="height:360px;overflow-y:auto;font-family:'Courier New',monospace;
            background:var(--color-bg-dark, #1e293b);border-radius:8px;padding:4px 0">
            ${renderLogContent()}
        </div>
    </div>

    <!-- AT Command Terminal -->
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('cellular', 16)} AT Command Terminal</span>
            <button class="btn btn-sm btn-outline" id="mlog-at-clear">Clear</button>
        </div>
        <div class="card-body">
            <p style="font-size:0.8rem;color:var(--color-text-muted);margin-bottom:12px">
                Send raw AT commands to the modem for debugging. Port: /dev/ttyUSB2 (Fibocom NL668-EAU)
            </p>
            <div id="mlog-at-output"
                style="background:var(--color-bg-dark, #1e293b);color:var(--color-text-light, #e2e8f0);
                font-family:'Courier New',monospace;font-size:0.82rem;padding:12px;
                border-radius:6px;height:180px;overflow-y:auto;white-space:pre-wrap;margin-bottom:12px">Ready. Enter an AT command below.\n</div>
            <div style="display:flex;gap:8px">
                <input type="text" class="form-input" id="mlog-at-input"
                    placeholder="e.g. ATI, AT+CSQ, AT+COPS?, AT+GTCCINFO?"
                    style="flex:1;font-family:'Courier New',monospace">
                <button class="btn btn-primary" id="mlog-at-send">Send</button>
            </div>
            <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
                ${['ATI', 'AT+CSQ', 'AT+COPS?', 'AT+CEREG?', 'AT+GTCCINFO?', 'AT+MTSM=1', 'AT+CGSN', 'AT+CCID'].map(function(cmd) {
                    return '<button class="btn btn-sm btn-outline at-quick-btn" data-cmd="' + cmd + '" style="font-size:0.75rem;padding:2px 8px;font-family:\'Courier New\',monospace">' + cmd + '</button>';
                }).join('')}
            </div>
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Category filter
    const catSel = _container.querySelector('#mlog-category');
    if (catSel) {
        catSel.addEventListener('change', function() {
            _categoryFilter = this.value;
            updateViewer();
        });
    }

    // Search
    const searchInput = _container.querySelector('#mlog-search');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            _searchTerm = this.value.toLowerCase();
            updateViewer();
        });
    }

    // Auto-refresh
    const autoRefreshCb = _container.querySelector('#mlog-auto-refresh');
    if (autoRefreshCb) {
        autoRefreshCb.addEventListener('change', function() {
            if (this.checked) startPoll(); else stopPoll();
        });
        startPoll();
    }

    // Auto-scroll
    const autoScrollCb = _container.querySelector('#mlog-auto-scroll');
    if (autoScrollCb) {
        autoScrollCb.addEventListener('change', function() {
            _autoScroll = this.checked;
        });
    }

    // Refresh
    const refreshBtn = _container.querySelector('#mlog-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', fetchLog);

    // Download
    const downloadBtn = _container.querySelector('#mlog-download-btn');
    if (downloadBtn) downloadBtn.addEventListener('click', downloadLog);

    // AT Terminal — send button
    const atSendBtn = _container.querySelector('#mlog-at-send');
    const atInput = _container.querySelector('#mlog-at-input');
    if (atSendBtn) atSendBtn.addEventListener('click', sendATCommand);
    if (atInput) {
        atInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') { e.preventDefault(); sendATCommand(); }
        });
    }

    // AT Terminal — quick buttons
    _container.querySelectorAll('.at-quick-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
            const input = _container.querySelector('#mlog-at-input');
            if (input) input.value = this.dataset.cmd;
            sendATCommand();
        });
    });

    // AT Terminal — clear
    const atClearBtn = _container.querySelector('#mlog-at-clear');
    if (atClearBtn) {
        atClearBtn.addEventListener('click', function() {
            const output = _container.querySelector('#mlog-at-output');
            if (output) output.textContent = 'Terminal cleared.\n';
        });
    }

    // Scroll to bottom
    scrollToBottom();
}

/* ── Fetch modem log ─────────────────────────────────────────── */
async function fetchLog() {
    try {
        const result = await api.getModemLog();
        const logData = result.log || result || '';
        _allLines = (typeof logData === 'string') ? logData.split('\n') : [];
        updateViewer();
    } catch (e) {
        console.warn('[ModemLog] Fetch failed:', e);
    }
}

function updateViewer() {
    const viewer = document.querySelector('#mlog-viewer');
    const countEl = document.querySelector('#mlog-count');
    if (viewer) {
        viewer.innerHTML = renderLogContent();
        if (_autoScroll) scrollToBottom();
    }
    const filtered = getFilteredLines();
    if (countEl) countEl.textContent = filtered.length + ' / ' + _allLines.length + ' entries';
}

function scrollToBottom() {
    const viewer = document.querySelector('#mlog-viewer');
    if (viewer) viewer.scrollTop = viewer.scrollHeight;
}

/* ── Polling ─────────────────────────────────────────────────── */
function startPoll() {
    stopPoll();
    _pollTimer = setInterval(fetchLog, 5000);
}

function stopPoll() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
}

/* ── AT Command Terminal ─────────────────────────────────────── */
async function sendATCommand() {
    const input = document.querySelector('#mlog-at-input');
    const output = document.querySelector('#mlog-at-output');
    if (!input || !output) return;

    const cmd = input.value.trim();
    if (!cmd) return;

    // Show sent command
    output.textContent += '> ' + cmd + '\n';
    input.value = '';

    try {
        const result = await api.sendATCommand(cmd);
        if (result && result.response) {
            output.textContent += result.response + '\n';
        } else {
            output.textContent += '(no response)\n';
        }
    } catch (e) {
        output.textContent += '[ERROR] ' + e.message + '\n';
    }

    // Auto-scroll terminal
    output.scrollTop = output.scrollHeight;
}

/* ── Download ────────────────────────────────────────────────── */
function downloadLog() {
    const text = _allLines.join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = 'bwr352-modem-log-' + d.toISOString().slice(0, 10) + '.log';
    a.click();
    URL.revokeObjectURL(a.href);
}

/* ── Cleanup ─────────────────────────────────────────────────── */
function cleanup() {
    stopPoll();
    _allLines = [];
    _container = null;
}

export { render, init, cleanup };
