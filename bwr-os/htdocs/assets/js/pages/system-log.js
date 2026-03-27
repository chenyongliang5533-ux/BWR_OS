/* ═══════════════════════════════════════════════════════════════
   BWR_OS — System Log Page
   Log → System Log
   
   Features:
   - Real-time system log display from logread
   - Log level color coding and filtering
   - Text search/filter
   - Auto-refresh with configurable interval
   - Download log as text file
   - Clear log buffer
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _pollTimer = null;
let _autoScroll = true;
let _allLines = [];
let _levelFilter = 'all';
let _searchTerm = '';

const LOG_LEVELS = {
    emerg:   { label: 'Emergency', color: '#dc2626', bg: '#fef2f2' },
    alert:   { label: 'Alert',     color: '#dc2626', bg: '#fef2f2' },
    crit:    { label: 'Critical',  color: '#dc2626', bg: '#fef2f2' },
    err:     { label: 'Error',     color: '#ef4444', bg: '#fef2f2' },
    warn:    { label: 'Warning',   color: '#f59e0b', bg: '#fffbeb' },
    notice:  { label: 'Notice',    color: '#3b82f6', bg: '#eff6ff' },
    info:    { label: 'Info',      color: '#22c55e', bg: '#f0fdf4' },
    debug:   { label: 'Debug',     color: '#94a3b8', bg: '#f8fafc' },
};

/* ── Parse log level from a syslog line ──────────────────────── */
function parseLevel(line) {
    /* Typical logread format:
       Thu Mar 20 10:15:23 2026 kern.info kernel: ...
       Thu Mar 20 10:15:23 2026 daemon.err bwr-modem[1234]: ... */
    const match = line.match(/\.\s*(emerg|alert|crit|err|warn|notice|info|debug)\s/i);
    if (match) return match[1].toLowerCase();
    /* Fallback: check for common keywords */
    if (/error|fail|fatal/i.test(line)) return 'err';
    if (/warn/i.test(line)) return 'warn';
    return 'info';
}

/* ── Colorize a single log line ──────────────────────────────── */
function colorLine(line) {
    const level = parseLevel(line);
    const info = LOG_LEVELS[level] || LOG_LEVELS.info;
    const escaped = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return '<div style="padding:2px 8px;border-left:3px solid ' + info.color + ';background:' + info.bg + ';margin-bottom:1px;font-size:0.8rem;line-height:1.5;word-break:break-all">' + escaped + '</div>';
}

/* ── Filter and render log lines ─────────────────────────────── */
function getFilteredLines() {
    return _allLines.filter(function(line) {
        if (!line.trim()) return false;
        if (_levelFilter !== 'all') {
            const level = parseLevel(line);
            if (level !== _levelFilter) return false;
        }
        if (_searchTerm && line.toLowerCase().indexOf(_searchTerm) < 0) return false;
        return true;
    });
}

function renderLogContent() {
    const filtered = getFilteredLines();
    if (filtered.length === 0) {
        return '<div style="padding:24px;text-align:center;color:var(--color-text-muted)">No log entries match the current filter</div>';
    }
    return filtered.map(colorLine).join('');
}

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let logData = '';
    try {
        const result = await api.getSystemLog();
        logData = result.log || result || '';
    } catch (e) {
        console.warn('[SysLog] Failed to load log:', e);
    }

    _allLines = (typeof logData === 'string') ? logData.split('\n') : [];

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('device', 22)} System Log</h1>
        <p class="page-description">Real-time system log from kernel and system services</p>
    </div>

    <!-- Controls -->
    <div class="card" style="margin-bottom:12px">
        <div class="card-body" style="padding:12px 16px">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <!-- Level filter -->
                <select class="form-select" id="slog-level-filter" style="width:130px;height:32px;font-size:0.85rem">
                    <option value="all" selected>All Levels</option>
                    ${Object.entries(LOG_LEVELS).map(function([k, v]) {
                        return '<option value="' + k + '">' + v.label + '</option>';
                    }).join('')}
                </select>

                <!-- Search -->
                <input type="text" class="form-input" id="slog-search" placeholder="Search..."
                    style="width:180px;height:32px;font-size:0.85rem">

                <div style="flex:1"></div>

                <!-- Stats -->
                <span id="slog-count" style="font-size:0.8rem;color:var(--color-text-muted)">${_allLines.length} entries</span>

                <!-- Auto-refresh -->
                <label style="display:flex;align-items:center;gap:4px;font-size:0.8rem;color:var(--color-text-muted);cursor:pointer">
                    <input type="checkbox" id="slog-auto-refresh" checked>
                    Auto (5s)
                </label>

                <!-- Auto-scroll -->
                <label style="display:flex;align-items:center;gap:4px;font-size:0.8rem;color:var(--color-text-muted);cursor:pointer">
                    <input type="checkbox" id="slog-auto-scroll" checked>
                    Scroll
                </label>

                <button class="btn btn-sm btn-outline" id="slog-refresh-btn">Refresh</button>
                <button class="btn btn-sm btn-outline" id="slog-download-btn">Download</button>
                <button class="btn btn-sm btn-outline" id="slog-clear-btn" style="color:var(--color-danger, #ef4444);border-color:var(--color-danger, #ef4444)">Clear</button>
            </div>
        </div>
    </div>

    <!-- Log Viewer -->
    <div class="card">
        <div id="slog-viewer"
            style="height:520px;overflow-y:auto;font-family:'Courier New',monospace;
            background:var(--color-bg-dark, #1e293b);border-radius:8px;padding:4px 0">
            ${renderLogContent()}
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Level filter
    const levelSel = _container.querySelector('#slog-level-filter');
    if (levelSel) {
        levelSel.addEventListener('change', function() {
            _levelFilter = this.value;
            updateViewer();
        });
    }

    // Search
    const searchInput = _container.querySelector('#slog-search');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            _searchTerm = this.value.toLowerCase();
            updateViewer();
        });
    }

    // Auto-refresh
    const autoRefreshCb = _container.querySelector('#slog-auto-refresh');
    if (autoRefreshCb) {
        autoRefreshCb.addEventListener('change', function() {
            if (this.checked) startPoll(); else stopPoll();
        });
        startPoll();
    }

    // Auto-scroll
    const autoScrollCb = _container.querySelector('#slog-auto-scroll');
    if (autoScrollCb) {
        autoScrollCb.addEventListener('change', function() {
            _autoScroll = this.checked;
        });
    }

    // Refresh
    const refreshBtn = _container.querySelector('#slog-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', fetchLog);

    // Download
    const downloadBtn = _container.querySelector('#slog-download-btn');
    if (downloadBtn) downloadBtn.addEventListener('click', downloadLog);

    // Clear
    const clearBtn = _container.querySelector('#slog-clear-btn');
    if (clearBtn) {
        clearBtn.addEventListener('click', async function() {
            if (!confirm('Clear the system log buffer?')) return;
            try {
                await api.rpcCall('bwr.log', 'clear', {});
                _allLines = [];
                updateViewer();
                toast.success('Log buffer cleared.');
            } catch (e) {
                toast.error('Failed to clear log.');
            }
        });
    }

    // Scroll to bottom on initial load
    scrollToBottom();
}

/* ── Fetch & update ──────────────────────────────────────────── */
async function fetchLog() {
    try {
        const result = await api.getSystemLog();
        const logData = result.log || result || '';
        _allLines = (typeof logData === 'string') ? logData.split('\n') : [];
        updateViewer();
    } catch (e) {
        console.warn('[SysLog] Fetch failed:', e);
    }
}

function updateViewer() {
    const viewer = document.querySelector('#slog-viewer');
    const countEl = document.querySelector('#slog-count');
    if (viewer) {
        viewer.innerHTML = renderLogContent();
        if (_autoScroll) scrollToBottom();
    }
    const filtered = getFilteredLines();
    if (countEl) countEl.textContent = filtered.length + ' / ' + _allLines.length + ' entries';
}

function scrollToBottom() {
    const viewer = document.querySelector('#slog-viewer');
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

/* ── Download ────────────────────────────────────────────────── */
function downloadLog() {
    const text = _allLines.join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = 'bwr352-syslog-' + d.toISOString().slice(0, 10) + '.log';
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
