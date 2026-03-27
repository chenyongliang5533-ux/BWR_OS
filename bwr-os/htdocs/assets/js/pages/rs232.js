/* ═══════════════════════════════════════════════════════════════
   BWR_OS — RS232 Configuration Page
   Interface → RS232
   
   Features:
   - Working mode: Disabled / Debug / Application / O&M
   - Serial parameters: baud, data bits, parity, stop bits
   - O&M mode: send/receive terminal
   - Live port status display
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _pollTimer = null;

const BAUD_RATES = ['9600', '19200', '38400', '57600', '115200'];
const DATA_BITS = ['7', '8'];
const PARITY = ['none', 'odd', 'even'];
const STOP_BITS = ['1', '2'];

const MODE_INFO = {
    disabled:    { label: 'Disabled',              desc: 'Serial port is not in use' },
    debug:       { label: 'Debug Interface',       desc: 'System console for debugging (login shell or log output)' },
    application: { label: 'Application Interface', desc: 'Used by serial port applications (Data to Server, Modbus, etc.)' },
    oam:         { label: 'O&M Mode',              desc: 'Send commands and view responses interactively' },
};

const STATUS_MAP = {
    disabled:      { label: 'Disabled',       color: 'var(--color-text-muted, #94a3b8)' },
    'debug-idle':  { label: 'Debug (Idle)',   color: 'var(--color-warning, #f59e0b)' },
    'debug-running': { label: 'Debug (Active)', color: 'var(--color-success, #22c55e)' },
    'app-idle':    { label: 'App (Idle)',     color: 'var(--color-warning, #f59e0b)' },
    'app-running': { label: 'App (Active)',   color: 'var(--color-success, #22c55e)' },
    'oam':         { label: 'O&M Active',     color: 'var(--color-primary, #3b82f6)' },
};

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let config = {};
    let status = {};
    try {
        config = await api.getSerialConfig('rs232');
        status = await api.getSerialStatus('rs232');
    } catch (e) {
        console.warn('[RS232] Failed to load data:', e);
    }

    const mode = config.mode || 'disabled';
    const baud = config.baudrate || '115200';
    const dbits = config.databits || '8';
    const par = config.parity || 'none';
    const sbits = config.stopbits || '1';
    const portStatus = status.status || 'disabled';
    const statusInfo = STATUS_MAP[portStatus] || STATUS_MAP.disabled;

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('device', 22)} RS232 Configuration</h1>
        <p class="page-description">Configure the RS232 serial port working mode and parameters</p>
    </div>

    <!-- Port Status -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Port Status</span>
        </div>
        <div class="card-body">
            <div style="display:flex;align-items:center;gap:16px">
                <div style="display:flex;align-items:center;gap:8px">
                    <div id="rs232-status-dot" style="width:10px;height:10px;border-radius:50%;background:${statusInfo.color}"></div>
                    <span id="rs232-status-label" style="font-weight:500">${statusInfo.label}</span>
                </div>
                <div style="color:var(--color-text-muted);font-size:0.85rem">
                    ${mode !== 'disabled' ? baud + ' ' + dbits + par.charAt(0).toUpperCase() + sbits : '—'}
                </div>
                <div style="margin-left:auto;color:var(--color-text-muted);font-size:0.85rem">
                    Port: /dev/ttyS0 (UART0, SP3232)
                </div>
            </div>
        </div>
    </div>

    <!-- Working Mode Selection -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Working Mode</span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px">
                ${Object.entries(MODE_INFO).map(function([key, info]) {
                    const sel = key === mode;
                    return `<div class="mode-card ${sel ? 'selected' : ''}" data-mode="${key}"
                        style="padding:16px;border:2px solid ${sel ? 'var(--color-primary, #3b82f6)' : 'var(--color-border, #e2e8f0)'};
                        border-radius:8px;cursor:pointer;transition:border-color 0.2s;
                        background:${sel ? 'var(--color-primary-bg, #eff6ff)' : 'transparent'}">
                        <div style="font-weight:600;margin-bottom:4px">${info.label}</div>
                        <div style="font-size:0.8rem;color:var(--color-text-muted)">${info.desc}</div>
                    </div>`;
                }).join('')}
            </div>
        </div>
    </div>

    <!-- Serial Parameters (hidden when disabled) -->
    <div id="rs232-params" class="card" style="margin-bottom:20px;display:${mode === 'disabled' ? 'none' : ''}">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Serial Parameters</span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px">
                <div class="form-group">
                    <label class="form-label">Baud Rate</label>
                    <select class="form-select" id="rs232-baud">
                        ${BAUD_RATES.map(function(b) { return '<option value="' + b + '"' + (b === baud ? ' selected' : '') + '>' + b + '</option>'; }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Data Bits</label>
                    <select class="form-select" id="rs232-databits">
                        ${DATA_BITS.map(function(d) { return '<option value="' + d + '"' + (d === dbits ? ' selected' : '') + '>' + d + '</option>'; }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Parity</label>
                    <select class="form-select" id="rs232-parity">
                        ${PARITY.map(function(p) { return '<option value="' + p + '"' + (p === par ? ' selected' : '') + '>' + p.charAt(0).toUpperCase() + p.slice(1) + '</option>'; }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Stop Bits</label>
                    <select class="form-select" id="rs232-stopbits">
                        ${STOP_BITS.map(function(s) { return '<option value="' + s + '"' + (s === sbits ? ' selected' : '') + '>' + s + '</option>'; }).join('')}
                    </select>
                </div>
            </div>
        </div>
    </div>

    <!-- O&M Terminal (shown only in oam mode) -->
    <div id="rs232-oam-section" class="card" style="margin-bottom:20px;display:${mode === 'oam' ? '' : 'none'}">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} O&amp;M Terminal</span>
            <button class="btn btn-sm btn-outline" id="rs232-oam-clear">Clear</button>
        </div>
        <div class="card-body">
            <div id="rs232-oam-output"
                style="background:var(--color-bg-dark, #1e293b);color:var(--color-text-light, #e2e8f0);
                font-family:'Courier New',monospace;font-size:0.85rem;padding:12px;
                border-radius:6px;height:240px;overflow-y:auto;white-space:pre-wrap;margin-bottom:12px">Ready. Type a command and press Send.\n</div>
            <div style="display:flex;gap:8px">
                <input type="text" class="form-input" id="rs232-oam-input"
                    placeholder="Enter data to send..." style="flex:1;font-family:'Courier New',monospace">
                <select class="form-select" id="rs232-oam-line-ending" style="width:100px">
                    <option value="crlf">CR+LF</option>
                    <option value="cr">CR</option>
                    <option value="lf">LF</option>
                    <option value="none">None</option>
                </select>
                <button class="btn btn-primary" id="rs232-oam-send">Send</button>
            </div>
            <div style="font-size:0.75rem;color:var(--color-text-muted);margin-top:8px">
                Tip: Press Enter to send. Line ending is appended automatically.
            </div>
        </div>
    </div>

    <!-- Save / Reset -->
    <div style="display:flex;gap:8px;margin-top:4px">
        <button class="btn btn-primary" id="rs232-save-btn">Save &amp; Apply</button>
        <button class="btn btn-outline" id="rs232-reset-btn">Reset</button>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    let _selectedMode = _container.querySelector('.mode-card.selected');
    let _currentMode = _selectedMode ? _selectedMode.dataset.mode : 'disabled';

    // Mode selection cards
    _container.querySelectorAll('.mode-card').forEach(function(card) {
        card.addEventListener('click', function() {
            _container.querySelectorAll('.mode-card').forEach(function(c) {
                c.classList.remove('selected');
                c.style.borderColor = 'var(--color-border, #e2e8f0)';
                c.style.background = 'transparent';
            });
            card.classList.add('selected');
            card.style.borderColor = 'var(--color-primary, #3b82f6)';
            card.style.background = 'var(--color-primary-bg, #eff6ff)';

            _currentMode = card.dataset.mode;
            const params = _container.querySelector('#rs232-params');
            const oam = _container.querySelector('#rs232-oam-section');
            params.style.display = _currentMode === 'disabled' ? 'none' : '';
            oam.style.display = _currentMode === 'oam' ? '' : 'none';
        });
    });

    // O&M terminal send
    const oamSendBtn = _container.querySelector('#rs232-oam-send');
    const oamInput = _container.querySelector('#rs232-oam-input');
    if (oamSendBtn) oamSendBtn.addEventListener('click', sendOAM);
    if (oamInput) {
        oamInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') { e.preventDefault(); sendOAM(); }
        });
    }

    // O&M clear
    const oamClear = _container.querySelector('#rs232-oam-clear');
    if (oamClear) {
        oamClear.addEventListener('click', function() {
            const output = _container.querySelector('#rs232-oam-output');
            if (output) output.textContent = 'Terminal cleared.\n';
        });
    }

    // Save
    const saveBtn = _container.querySelector('#rs232-save-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', function() {
            saveRS232Config(_currentMode);
        });
    }

    // Reset
    const resetBtn = _container.querySelector('#rs232-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', function() {
        window.location.hash = '#/rs232';
    });
}

/* ── O&M Send ────────────────────────────────────────────────── */
async function sendOAM() {
    const input = document.querySelector('#rs232-oam-input');
    const output = document.querySelector('#rs232-oam-output');
    const lineEndingSel = document.querySelector('#rs232-oam-line-ending');
    if (!input || !output) return;

    const data = input.value;
    if (!data.trim()) return;

    const lineEnding = lineEndingSel ? lineEndingSel.value : 'crlf';

    // Show sent data
    output.textContent += '> ' + data + '\n';
    input.value = '';

    try {
        const result = await api.serialSend('rs232', data, lineEnding);
        if (result && result.response) {
            output.textContent += result.response + '\n';
        } else {
            output.textContent += '(no response)\n';
        }
    } catch (e) {
        output.textContent += '[ERROR] ' + e.message + '\n';
    }

    // Auto-scroll to bottom
    output.scrollTop = output.scrollHeight;
}

/* ── Save Config ─────────────────────────────────────────────── */
async function saveRS232Config(mode) {
    const config = { mode: mode };

    if (mode !== 'disabled') {
        config.baudrate = document.querySelector('#rs232-baud').value;
        config.databits = document.querySelector('#rs232-databits').value;
        config.parity = document.querySelector('#rs232-parity').value;
        config.stopbits = document.querySelector('#rs232-stopbits').value;
    }

    try {
        await api.saveConfig('rs232', config);
        toast.success('RS232 configuration saved.');
    } catch (e) {
        toast.error('Failed to save RS232 configuration.');
    }
}

/* ── Cleanup ─────────────────────────────────────────────────── */
function cleanup() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
    _container = null;
}

export { render, init, cleanup };
