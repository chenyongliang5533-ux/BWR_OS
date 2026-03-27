/* ═══════════════════════════════════════════════════════════════
   BWR_OS — RS485 Configuration Page
   Interface → RS485
   
   Features:
   - Working mode: Disabled / Application Interface
   - Serial parameters: baud, data bits, parity, stop bits
   - Live port status display
   - Termination resistor status (read-only, hardware)
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;

const BAUD_RATES = ['9600', '19200', '38400', '57600', '115200'];
const DATA_BITS = ['7', '8'];
const PARITY = ['none', 'odd', 'even'];
const STOP_BITS = ['1', '2'];

const MODE_INFO = {
    disabled:    { label: 'Disabled',              desc: 'Serial port is not in use' },
    application: { label: 'Application Interface', desc: 'Used by serial port applications (Data to Server, Modbus, etc.)' },
};

const STATUS_MAP = {
    disabled:      { label: 'Disabled',       color: 'var(--color-text-muted, #94a3b8)' },
    'app-idle':    { label: 'App (Idle)',     color: 'var(--color-warning, #f59e0b)' },
    'app-running': { label: 'App (Active)',   color: 'var(--color-success, #22c55e)' },
};

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let config = {};
    let status = {};
    try {
        config = await api.getSerialConfig('rs485');
        status = await api.getSerialStatus('rs485');
    } catch (e) {
        console.warn('[RS485] Failed to load data:', e);
    }

    const mode = config.mode || 'disabled';
    const baud = config.baudrate || '9600';
    const dbits = config.databits || '8';
    const par = config.parity || 'none';
    const sbits = config.stopbits || '1';
    const portStatus = status.status || 'disabled';
    const statusInfo = STATUS_MAP[portStatus] || STATUS_MAP.disabled;

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('device', 22)} RS485 Configuration</h1>
        <p class="page-description">Configure the RS485 serial port working mode and parameters</p>
    </div>

    <!-- Port Status -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Port Status</span>
        </div>
        <div class="card-body">
            <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:8px">
                    <div id="rs485-status-dot" style="width:10px;height:10px;border-radius:50%;background:${statusInfo.color}"></div>
                    <span id="rs485-status-label" style="font-weight:500">${statusInfo.label}</span>
                </div>
                <div style="color:var(--color-text-muted);font-size:0.85rem">
                    ${mode !== 'disabled' ? baud + ' ' + dbits + par.charAt(0).toUpperCase() + sbits : '—'}
                </div>
                <div style="color:var(--color-text-muted);font-size:0.85rem">
                    Port: /dev/ttyS1 (UART1, SP3494)
                </div>
                <div style="margin-left:auto;display:flex;align-items:center;gap:6px;font-size:0.85rem">
                    <span style="color:var(--color-text-muted)">120&#8486; Termination:</span>
                    <span style="font-weight:500;color:var(--color-text-muted)">Hardware (R339)</span>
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
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px">
                ${Object.entries(MODE_INFO).map(function([key, info]) {
                    const sel = key === mode;
                    return `<div class="rs485-mode-card ${sel ? 'selected' : ''}" data-mode="${key}"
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
    <div id="rs485-params" class="card" style="margin-bottom:20px;display:${mode === 'disabled' ? 'none' : ''}">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Serial Parameters</span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px">
                <div class="form-group">
                    <label class="form-label">Baud Rate</label>
                    <select class="form-select" id="rs485-baud">
                        ${BAUD_RATES.map(function(b) { return '<option value="' + b + '"' + (b === baud ? ' selected' : '') + '>' + b + '</option>'; }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Data Bits</label>
                    <select class="form-select" id="rs485-databits">
                        ${DATA_BITS.map(function(d) { return '<option value="' + d + '"' + (d === dbits ? ' selected' : '') + '>' + d + '</option>'; }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Parity</label>
                    <select class="form-select" id="rs485-parity">
                        ${PARITY.map(function(p) { return '<option value="' + p + '"' + (p === par ? ' selected' : '') + '>' + p.charAt(0).toUpperCase() + p.slice(1) + '</option>'; }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Stop Bits</label>
                    <select class="form-select" id="rs485-stopbits">
                        ${STOP_BITS.map(function(s) { return '<option value="' + s + '"' + (s === sbits ? ' selected' : '') + '>' + s + '</option>'; }).join('')}
                    </select>
                </div>
            </div>
            <div style="margin-top:12px;padding:12px;background:var(--color-bg-subtle, #f8fafc);border-radius:6px;font-size:0.85rem;color:var(--color-text-muted)">
                <strong>Note:</strong> RS485 is half-duplex. Direction control (RE/DE) is handled automatically by the driver.
                The 120&#8486; termination resistor (R339) is a hardware component — check your board variant for installation status.
            </div>
        </div>
    </div>

    <!-- Save / Reset -->
    <div style="display:flex;gap:8px;margin-top:4px">
        <button class="btn btn-primary" id="rs485-save-btn">Save &amp; Apply</button>
        <button class="btn btn-outline" id="rs485-reset-btn">Reset</button>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    let _currentMode = 'disabled';
    const selCard = _container.querySelector('.rs485-mode-card.selected');
    if (selCard) _currentMode = selCard.dataset.mode;

    // Mode selection cards
    _container.querySelectorAll('.rs485-mode-card').forEach(function(card) {
        card.addEventListener('click', function() {
            _container.querySelectorAll('.rs485-mode-card').forEach(function(c) {
                c.classList.remove('selected');
                c.style.borderColor = 'var(--color-border, #e2e8f0)';
                c.style.background = 'transparent';
            });
            card.classList.add('selected');
            card.style.borderColor = 'var(--color-primary, #3b82f6)';
            card.style.background = 'var(--color-primary-bg, #eff6ff)';

            _currentMode = card.dataset.mode;
            _container.querySelector('#rs485-params').style.display = _currentMode === 'disabled' ? 'none' : '';
        });
    });

    // Save
    const saveBtn = _container.querySelector('#rs485-save-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', function() {
            const config = { mode: _currentMode };
            if (_currentMode !== 'disabled') {
                config.baudrate = _container.querySelector('#rs485-baud').value;
                config.databits = _container.querySelector('#rs485-databits').value;
                config.parity = _container.querySelector('#rs485-parity').value;
                config.stopbits = _container.querySelector('#rs485-stopbits').value;
            }
            api.saveConfig('rs485', config).then(function() {
                toast.success('RS485 configuration saved.');
            }).catch(function() {
                toast.error('Failed to save RS485 configuration.');
            });
        });
    }

    // Reset
    const resetBtn = _container.querySelector('#rs485-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', function() {
        window.location.hash = '#/rs485';
    });
}

/* ── Cleanup ─────────────────────────────────────────────────── */
function cleanup() {
    _container = null;
}

export { render, init, cleanup };
