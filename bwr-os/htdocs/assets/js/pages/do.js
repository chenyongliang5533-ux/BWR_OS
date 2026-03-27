/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Digital Output (DO) Page
   Interface → DO
   
   Features:
   - Real-time DO state display (ON/OFF)
   - Manual toggle to control DO
   - Protocol slave config (Modbus TCP / IEC 104 / DNP3)
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _pollTimer = null;

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let status = {};
    let config = {};
    try {
        status = await api.getIOStatus('do');
        config = await api.getIOConfig('do');
    } catch (e) {
        console.warn('[DO] Failed to load data:', e);
    }

    const isOn = status.value === 1 || status.value === '1';
    const stateLabel = isOn ? 'ON' : 'OFF';
    const stateColor = isOn ? 'var(--color-primary, #3b82f6)' : 'var(--color-text-muted, #94a3b8)';

    const protocol = config.protocol || 'none';
    const address = config.address || '0.0.0.0';
    const port = config.port || '502';

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('device', 22)} Digital Output (DO)</h1>
        <p class="page-description">Control digital output state and configure protocol slave for external access</p>
    </div>

    <!-- DO Control Card -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Output Control</span>
            <button class="btn btn-sm btn-outline" id="do-refresh-btn">Refresh</button>
        </div>
        <div class="card-body">
            <div style="display:flex;align-items:center;gap:24px;padding:12px 0">
                <div style="display:flex;align-items:center;gap:16px">
                    <!-- Power icon indicator -->
                    <div id="do-indicator" style="width:56px;height:56px;border-radius:12px;background:${stateColor};display:flex;align-items:center;justify-content:center;transition:background 0.3s;cursor:pointer" title="Click to toggle">
                        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="white" stroke-width="2" stroke-linecap="round">
                            <path d="M18.36 6.64a9 9 0 1 1-12.73 0"/>
                            <line x1="12" y1="2" x2="12" y2="12"/>
                        </svg>
                    </div>
                    <div>
                        <div id="do-state-label" style="font-size:1.5rem;font-weight:600;color:${stateColor};transition:color 0.3s">${stateLabel}</div>
                        <div style="font-size:0.85rem;color:var(--color-text-muted)">Click the icon or use the toggle to control</div>
                    </div>
                </div>
                <div style="margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;gap:8px">
                    <label class="toggle-switch">
                        <input type="checkbox" id="do-toggle" ${isOn ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                    <div style="font-size:0.75rem;color:var(--color-text-muted)">Manual Control</div>
                </div>
            </div>
        </div>
    </div>

    <!-- Protocol Slave Configuration -->
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('ethernet', 16)} Protocol Slave Configuration</span>
        </div>
        <div class="card-body">
            <p style="color:var(--color-text-muted);font-size:0.85rem;margin-bottom:16px">
                Enable a protocol slave to allow external SCADA/HMI systems to read and control the DO over the network.
            </p>
            <div class="form-group">
                <label class="form-label">Protocol</label>
                <select class="form-select" id="do-protocol">
                    <option value="none" ${protocol === 'none' ? 'selected' : ''}>Disabled</option>
                    <option value="modbus_tcp" ${protocol === 'modbus_tcp' ? 'selected' : ''}>Modbus TCP Slave</option>
                    <option value="iec104" ${protocol === 'iec104' ? 'selected' : ''}>IEC 60870-5-104 Slave</option>
                    <option value="dnp3" ${protocol === 'dnp3' ? 'selected' : ''}>DNP3 Slave</option>
                </select>
            </div>
            <div id="do-slave-config" style="display:${protocol === 'none' ? 'none' : ''}">
                <div class="form-group">
                    <label class="form-label">Listen Address</label>
                    <input type="text" class="form-input" id="do-address" value="${address}" placeholder="0.0.0.0">
                    <div class="form-hint">Use 0.0.0.0 to listen on all interfaces</div>
                </div>
                <div class="form-group">
                    <label class="form-label">Port</label>
                    <input type="number" class="form-input" id="do-port" value="${port}" min="1" max="65535" style="max-width:160px">
                    <div class="form-hint">Default: 502 (Modbus), 2404 (IEC 104), 20000 (DNP3)</div>
                </div>
            </div>
            <div style="display:flex;gap:8px;margin-top:20px;padding-top:16px;border-top:1px solid var(--color-border, #e2e8f0)">
                <button class="btn btn-primary" id="do-save-btn">Save &amp; Apply</button>
                <button class="btn btn-outline" id="do-reset-btn">Reset</button>
            </div>
        </div>
    </div>
    `;
}

/* ── Init (event binding after render) ───────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Toggle DO state
    const toggle = _container.querySelector('#do-toggle');
    const indicator = _container.querySelector('#do-indicator');

    async function setDO(value) {
        try {
            await api.setDO(value ? 1 : 0);
            updateDODisplay(value);
            toast.success('DO set to ' + (value ? 'ON' : 'OFF'));
        } catch (e) {
            toast.error('Failed to set DO state.');
            // Revert toggle
            if (toggle) toggle.checked = !value;
        }
    }

    if (toggle) {
        toggle.addEventListener('change', function() { setDO(this.checked); });
    }
    if (indicator) {
        indicator.addEventListener('click', function() {
            const newVal = !(toggle && toggle.checked);
            if (toggle) toggle.checked = newVal;
            setDO(newVal);
        });
    }

    // Protocol selector: show/hide slave config
    const protocolSel = _container.querySelector('#do-protocol');
    if (protocolSel) {
        protocolSel.addEventListener('change', function() {
            const show = this.value !== 'none';
            _container.querySelector('#do-slave-config').style.display = show ? '' : 'none';
            if (show) {
                const portInput = _container.querySelector('#do-port');
                const defaults = { modbus_tcp: '502', iec104: '2404', dnp3: '20000' };
                if (portInput && defaults[this.value]) portInput.value = defaults[this.value];
            }
        });
    }

    // Refresh
    const refreshBtn = _container.querySelector('#do-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', pollDO);

    // Save
    const saveBtn = _container.querySelector('#do-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveDOConfig);

    // Reset
    const resetBtn = _container.querySelector('#do-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', function() {
        window.location.hash = '#/do';
    });

    // Start polling DO state
    startPoll();
}

/* ── Update Display ──────────────────────────────────────────── */
function updateDODisplay(isOn) {
    const stateColor = isOn ? 'var(--color-primary, #3b82f6)' : 'var(--color-text-muted, #94a3b8)';
    const indicator = document.querySelector('#do-indicator');
    const label = document.querySelector('#do-state-label');
    if (indicator) indicator.style.background = stateColor;
    if (label) {
        label.textContent = isOn ? 'ON' : 'OFF';
        label.style.color = stateColor;
    }
}

/* ── Polling ─────────────────────────────────────────────────── */
async function pollDO() {
    try {
        const status = await api.getIOStatus('do');
        const isOn = status.value === 1 || status.value === '1';
        updateDODisplay(isOn);
        const toggle = document.querySelector('#do-toggle');
        if (toggle) toggle.checked = isOn;
    } catch (e) {
        console.warn('[DO] Poll failed:', e);
    }
}

function startPoll() {
    stopPoll();
    _pollTimer = setInterval(pollDO, 3000);
}

function stopPoll() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
}

/* ── Save Config ─────────────────────────────────────────────── */
async function saveDOConfig() {
    const protocol = document.querySelector('#do-protocol').value;
    const address = document.querySelector('#do-address').value.trim();
    const port = document.querySelector('#do-port').value.trim();

    if (protocol !== 'none') {
        if (!address) { toast.error('Listen address is required.'); return; }
        const p = parseInt(port);
        if (isNaN(p) || p < 1 || p > 65535) { toast.error('Port must be between 1 and 65535.'); return; }
    }

    try {
        await api.saveConfig('do', { protocol: protocol, address: address, port: port });
        toast.success('DO configuration saved.');
    } catch (e) {
        toast.error('Failed to save DO configuration.');
    }
}

/* ── Cleanup ─────────────────────────────────────────────────── */
function cleanup() {
    stopPoll();
    _container = null;
}

export { render, init, cleanup };
