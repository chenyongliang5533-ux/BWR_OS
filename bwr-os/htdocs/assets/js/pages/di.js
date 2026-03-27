/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Digital Input (DI) Page
   Interface → DI
   
   Features:
   - Real-time DI state display (HIGH/LOW)
   - Protocol slave config (Modbus TCP / IEC 104 / DNP3)
   - Address and port settings for external SCADA access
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
        status = await api.getIOStatus('di');
        config = await api.getIOConfig('di');
    } catch (e) {
        console.warn('[DI] Failed to load data:', e);
    }

    const isHigh = status.value === 1 || status.value === '1';
    const stateLabel = isHigh ? 'HIGH' : 'LOW';
    const stateColor = isHigh ? 'var(--color-success, #22c55e)' : 'var(--color-text-muted, #94a3b8)';

    const protocol = config.protocol || 'none';
    const address = config.address || '0.0.0.0';
    const port = config.port || '502';

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('device', 22)} Digital Input (DI)</h1>
        <p class="page-description">Monitor digital input state and configure protocol slave for external data collection</p>
    </div>

    <!-- DI Status Card -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Input Status</span>
            <button class="btn btn-sm btn-outline" id="di-refresh-btn">Refresh</button>
        </div>
        <div class="card-body">
            <div style="display:flex;align-items:center;gap:24px;padding:12px 0">
                <div style="display:flex;align-items:center;gap:12px">
                    <div id="di-indicator" style="width:48px;height:48px;border-radius:50%;background:${stateColor};display:flex;align-items:center;justify-content:center;transition:background 0.3s">
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round">
                            ${isHigh ? '<polyline points="7 13 12 18 17 13"/><line x1="12" y1="6" x2="12" y2="18"/>' : '<line x1="8" y1="12" x2="16" y2="12"/>'}
                        </svg>
                    </div>
                    <div>
                        <div id="di-state-label" style="font-size:1.5rem;font-weight:600;color:${stateColor};transition:color 0.3s">${stateLabel}</div>
                        <div style="font-size:0.85rem;color:var(--color-text-muted)">Detection: 0-6V = LOW, 8-30V = HIGH</div>
                    </div>
                </div>
                <div style="margin-left:auto;text-align:right">
                    <div style="font-size:0.85rem;color:var(--color-text-muted)">Auto-refresh</div>
                    <label class="toggle-switch" style="margin-top:4px">
                        <input type="checkbox" id="di-auto-refresh" checked>
                        <span class="toggle-slider"></span>
                    </label>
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
                Enable a protocol slave to allow external SCADA/HMI systems to read the DI state over the network.
            </p>
            <div class="form-group">
                <label class="form-label">Protocol</label>
                <select class="form-select" id="di-protocol">
                    <option value="none" ${protocol === 'none' ? 'selected' : ''}>Disabled</option>
                    <option value="modbus_tcp" ${protocol === 'modbus_tcp' ? 'selected' : ''}>Modbus TCP Slave</option>
                    <option value="iec104" ${protocol === 'iec104' ? 'selected' : ''}>IEC 60870-5-104 Slave</option>
                    <option value="dnp3" ${protocol === 'dnp3' ? 'selected' : ''}>DNP3 Slave</option>
                </select>
            </div>
            <div id="di-slave-config" style="display:${protocol === 'none' ? 'none' : ''}">
                <div class="form-group">
                    <label class="form-label">Listen Address</label>
                    <input type="text" class="form-input" id="di-address" value="${address}" placeholder="0.0.0.0">
                    <div class="form-hint">Use 0.0.0.0 to listen on all interfaces</div>
                </div>
                <div class="form-group">
                    <label class="form-label">Port</label>
                    <input type="number" class="form-input" id="di-port" value="${port}" min="1" max="65535" style="max-width:160px">
                    <div class="form-hint">Default: 502 (Modbus), 2404 (IEC 104), 20000 (DNP3)</div>
                </div>
            </div>
            <div style="display:flex;gap:8px;margin-top:20px;padding-top:16px;border-top:1px solid var(--color-border, #e2e8f0)">
                <button class="btn btn-primary" id="di-save-btn">Save &amp; Apply</button>
                <button class="btn btn-outline" id="di-reset-btn">Reset</button>
            </div>
        </div>
    </div>
    `;
}

/* ── Init (event binding after render) ───────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Protocol selector: show/hide slave config fields
    const protocolSel = _container.querySelector('#di-protocol');
    if (protocolSel) {
        protocolSel.addEventListener('change', function() {
            const show = this.value !== 'none';
            _container.querySelector('#di-slave-config').style.display = show ? '' : 'none';
            // Update default port based on protocol
            if (show) {
                const portInput = _container.querySelector('#di-port');
                const defaults = { modbus_tcp: '502', iec104: '2404', dnp3: '20000' };
                if (portInput && defaults[this.value]) portInput.value = defaults[this.value];
            }
        });
    }

    // Refresh button
    const refreshBtn = _container.querySelector('#di-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', pollDI);

    // Auto-refresh toggle
    const autoRefresh = _container.querySelector('#di-auto-refresh');
    if (autoRefresh) {
        autoRefresh.addEventListener('change', function() {
            if (this.checked) startPoll(); else stopPoll();
        });
        startPoll();
    }

    // Save button
    const saveBtn = _container.querySelector('#di-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveDIConfig);

    // Reset button
    const resetBtn = _container.querySelector('#di-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', function() {
        window.location.hash = '#/di';
    });
}

/* ── Polling ─────────────────────────────────────────────────── */
async function pollDI() {
    try {
        const status = await api.getIOStatus('di');
        const isHigh = status.value === 1 || status.value === '1';
        const stateLabel = isHigh ? 'HIGH' : 'LOW';
        const stateColor = isHigh ? 'var(--color-success, #22c55e)' : 'var(--color-text-muted, #94a3b8)';

        const indicator = document.querySelector('#di-indicator');
        const label = document.querySelector('#di-state-label');
        if (indicator) indicator.style.background = stateColor;
        if (label) {
            label.textContent = stateLabel;
            label.style.color = stateColor;
        }
    } catch (e) {
        console.warn('[DI] Poll failed:', e);
    }
}

function startPoll() {
    stopPoll();
    _pollTimer = setInterval(pollDI, 3000);
}

function stopPoll() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
}

/* ── Save ────────────────────────────────────────────────────── */
async function saveDIConfig() {
    const protocol = document.querySelector('#di-protocol').value;
    const address = document.querySelector('#di-address').value.trim();
    const port = document.querySelector('#di-port').value.trim();

    if (protocol !== 'none') {
        if (!address) { toast.error('Listen address is required.'); return; }
        const p = parseInt(port);
        if (isNaN(p) || p < 1 || p > 65535) { toast.error('Port must be between 1 and 65535.'); return; }
    }

    try {
        await api.saveConfig('di', { protocol: protocol, address: address, port: port });
        toast.success('DI configuration saved.');
    } catch (e) {
        toast.error('Failed to save DI configuration.');
    }
}

/* ── Cleanup ─────────────────────────────────────────────────── */
function cleanup() {
    stopPoll();
    _container = null;
}

export { render, init, cleanup };
