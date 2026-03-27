/* ═══════════════════════════════════════════════════════════════
   BWR_OS — WiFi Info Page
   Dashboard → WiFi Info
   
   Features:
   - Wireless interface cards (one per SSID)
   - Interface details: SSID, standard, mode, BSSID, encryption, channel, clients
   - Connected wireless clients table
   - Signal strength with visual bars
   - Auto-refresh polling
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _pollTimer = null;

/* ── Signal strength to bars (0-4) ───────────────────────────── */
function signalBars(dbm) {
    const val = parseInt(dbm) || -100;
    if (val >= -50) return 4;
    if (val >= -60) return 3;
    if (val >= -70) return 2;
    if (val >= -80) return 1;
    return 0;
}

function signalBarsSvg(dbm, size) {
    size = size || 20;
    const bars = signalBars(dbm);
    const colors = ['#94a3b8', '#94a3b8', '#94a3b8', '#94a3b8'];
    const active = bars >= 4 ? '#22c55e' : bars >= 3 ? '#22c55e' : bars >= 2 ? '#f59e0b' : bars >= 1 ? '#ef4444' : '#94a3b8';
    for (let i = 0; i < bars; i++) colors[i] = active;

    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" style="vertical-align:middle">' +
        '<rect x="2" y="18" width="4" height="4" rx="0.5" fill="' + colors[0] + '"/>' +
        '<rect x="8" y="13" width="4" height="9" rx="0.5" fill="' + colors[1] + '"/>' +
        '<rect x="14" y="8" width="4" height="14" rx="0.5" fill="' + colors[2] + '"/>' +
        '<rect x="20" y="3" width="4" height="19" rx="0.5" fill="' + colors[3] + '"/>' +
        '</svg>';
}

/* ── Signal quality label ────────────────────────────────────── */
function signalLabel(dbm) {
    const val = parseInt(dbm) || -100;
    if (val >= -50) return { text: 'Excellent', color: 'var(--color-success, #22c55e)' };
    if (val >= -60) return { text: 'Good', color: 'var(--color-success, #22c55e)' };
    if (val >= -70) return { text: 'Fair', color: 'var(--color-warning, #f59e0b)' };
    if (val >= -80) return { text: 'Weak', color: 'var(--color-danger, #ef4444)' };
    return { text: 'Very Weak', color: 'var(--color-danger, #ef4444)' };
}

/* ── Format bitrate ──────────────────────────────────────────── */
function fmtRate(kbps) {
    if (!kbps || kbps === 0) return '—';
    if (kbps >= 1000) return (kbps / 1000).toFixed(1) + ' Mbit/s';
    return kbps + ' Kbit/s';
}

/* ── Render a single wireless interface card ─────────────────── */
function renderInterfaceCard(iface, index) {
    const ssid = iface.ssid || '(hidden)';
    const enabled = iface.up !== false;
    const mode = iface.mode || 'Access Point';
    const standard = iface.standard || '802.11n';
    const bssid = iface.bssid || '—';
    const encryption = iface.encryption || 'WPA2 PSK';
    const channel = iface.channel || '—';
    const frequency = iface.frequency || '2.4GHz';
    const txPower = iface.tx_power || '—';
    const clients = iface.clients || 0;

    const statusColor = enabled ? 'var(--color-success, #22c55e)' : 'var(--color-text-muted, #94a3b8)';
    const statusText = enabled ? 'ON' : 'OFF';

    return `
    <div class="card" style="margin-bottom:16px">
        <div class="card-body" style="padding:16px">
            <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
                <!-- Index + SSID -->
                <div style="display:flex;align-items:center;gap:10px;min-width:180px">
                    <span style="display:inline-flex;align-items:center;justify-content:center;
                        width:28px;height:28px;border-radius:6px;background:var(--color-primary-bg, #eff6ff);
                        color:var(--color-primary, #3b82f6);font-weight:700;font-size:0.85rem">${index + 1}</span>
                    <div>
                        <div style="font-weight:600;font-size:0.95rem">${ssid}</div>
                        <div style="font-size:0.78rem;color:var(--color-text-muted)">${frequency}</div>
                    </div>
                </div>

                <!-- Status -->
                <div style="display:flex;align-items:center;gap:6px">
                    <span style="font-size:0.85rem;font-weight:500;color:${statusColor}">${statusText}</span>
                    ${icons.get('wifi', 16)}
                </div>

                <!-- Details grid -->
                <div style="display:flex;gap:20px;flex-wrap:wrap;flex:1;min-width:300px">
                    <div>
                        <div style="font-size:0.72rem;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.5px">Standard</div>
                        <div style="font-size:0.85rem;font-weight:500">${standard}</div>
                    </div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.5px">Mode</div>
                        <div style="font-size:0.85rem;font-weight:500">${mode}</div>
                    </div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.5px">BSSID</div>
                        <div style="font-size:0.85rem;font-family:'Courier New',monospace">${bssid}</div>
                    </div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.5px">Encryption</div>
                        <div style="font-size:0.85rem;font-weight:500">${encryption}</div>
                    </div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.5px">Channel</div>
                        <div style="font-size:0.85rem;font-weight:500">${channel}</div>
                    </div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.5px">TX Power</div>
                        <div style="font-size:0.85rem;font-weight:500">${txPower} dBm</div>
                    </div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.5px">Clients</div>
                        <div style="font-size:0.85rem;font-weight:600;color:var(--color-primary, #3b82f6)">${clients}</div>
                    </div>
                </div>
            </div>
        </div>
    </div>`;
}

/* ── Render wireless clients table ───────────────────────────── */
function renderClientsTable(clients) {
    if (!clients || clients.length === 0) {
        return '<div style="padding:24px;text-align:center;color:var(--color-text-muted)">No wireless clients connected</div>';
    }

    return `
    <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
        <thead>
            <tr style="background:var(--color-bg-subtle, #f8fafc)">
                <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Hostname</th>
                <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">IP Address</th>
                <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">MAC Address</th>
                <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">SSID</th>
                <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Band</th>
                <th style="padding:10px 16px;text-align:center;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Signal</th>
                <th style="padding:10px 16px;text-align:right;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">RX Rate</th>
                <th style="padding:10px 16px;text-align:right;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">TX Rate</th>
            </tr>
        </thead>
        <tbody id="wifi-clients-tbody">
            ${clients.map(function(c) {
                const sig = signalLabel(c.signal);
                return `<tr style="border-bottom:1px solid var(--color-border, #e2e8f0)">
                    <td style="padding:8px 16px;font-weight:500">${c.hostname || '—'}</td>
                    <td style="padding:8px 16px;font-family:'Courier New',monospace;font-size:0.82rem">${c.ip || '—'}</td>
                    <td style="padding:8px 16px;font-family:'Courier New',monospace;font-size:0.82rem">${c.mac || '—'}</td>
                    <td style="padding:8px 16px">${c.ssid || '—'}</td>
                    <td style="padding:8px 16px">${c.band || '2.4GHz'}</td>
                    <td style="padding:8px 16px;text-align:center">
                        <div style="display:flex;align-items:center;justify-content:center;gap:4px">
                            ${signalBarsSvg(c.signal, 16)}
                            <span style="font-size:0.78rem;color:${sig.color}">${c.signal || '—'} dBm</span>
                        </div>
                    </td>
                    <td style="padding:8px 16px;text-align:right">${fmtRate(c.rx_rate)}</td>
                    <td style="padding:8px 16px;text-align:right">${fmtRate(c.tx_rate)}</td>
                </tr>`;
            }).join('')}
        </tbody>
    </table>`;
}

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let wifiData = {};
    try {
        wifiData = await api.getWifiInfo();
    } catch (e) {
        console.warn('[WiFiInfo] Failed to load data:', e);
    }

    const interfaces = wifiData.interfaces || [];
    const clients = wifiData.clients || [];

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('wifi', 22)} WiFi Info</h1>
        <p class="page-description">Wireless interface status and connected clients</p>
    </div>

    <!-- Wireless Interfaces -->
    <div style="margin-bottom:8px;display:flex;align-items:center;justify-content:space-between">
        <h2 style="font-size:0.95rem;font-weight:600;color:var(--color-text)">Wireless Interfaces</h2>
        <div style="display:flex;gap:8px;align-items:center">
            <label style="display:flex;align-items:center;gap:4px;font-size:0.8rem;color:var(--color-text-muted);cursor:pointer">
                <input type="checkbox" id="wifi-auto-refresh" checked>
                Auto-refresh (10s)
            </label>
            <button class="btn btn-sm btn-outline" id="wifi-refresh-btn">Refresh</button>
        </div>
    </div>

    <div id="wifi-interfaces-container">
        ${interfaces.length > 0
            ? interfaces.map(renderInterfaceCard).join('')
            : '<div class="card"><div class="card-body" style="padding:24px;text-align:center;color:var(--color-text-muted)">No wireless interfaces detected</div></div>'
        }
    </div>

    <!-- Wireless Clients -->
    <div style="margin-top:24px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between">
        <h2 style="font-size:0.95rem;font-weight:600;color:var(--color-text)">Wireless Clients</h2>
        <span id="wifi-client-count" style="font-size:0.8rem;color:var(--color-text-muted)">${clients.length} connected</span>
    </div>

    <div class="card">
        <div class="card-body" style="padding:0;overflow-x:auto">
            <div id="wifi-clients-container">
                ${renderClientsTable(clients)}
            </div>
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Auto-refresh toggle
    const autoRefreshCb = _container.querySelector('#wifi-auto-refresh');
    if (autoRefreshCb) {
        autoRefreshCb.addEventListener('change', function() {
            if (this.checked) startPoll(); else stopPoll();
        });
        startPoll();
    }

    // Refresh button
    const refreshBtn = _container.querySelector('#wifi-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', refreshData);
}

/* ── Refresh data ────────────────────────────────────────────── */
async function refreshData() {
    try {
        const wifiData = await api.getWifiInfo();
        const interfaces = wifiData.interfaces || [];
        const clients = wifiData.clients || [];

        // Update interfaces
        const ifContainer = document.querySelector('#wifi-interfaces-container');
        if (ifContainer) {
            ifContainer.innerHTML = interfaces.length > 0
                ? interfaces.map(renderInterfaceCard).join('')
                : '<div class="card"><div class="card-body" style="padding:24px;text-align:center;color:var(--color-text-muted)">No wireless interfaces detected</div></div>';
        }

        // Update clients table
        const clContainer = document.querySelector('#wifi-clients-container');
        if (clContainer) clContainer.innerHTML = renderClientsTable(clients);

        // Update count
        const countEl = document.querySelector('#wifi-client-count');
        if (countEl) countEl.textContent = clients.length + ' connected';
    } catch (e) {
        console.warn('[WiFiInfo] Refresh failed:', e);
    }
}

/* ── Polling ─────────────────────────────────────────────────── */
function startPoll() {
    stopPoll();
    _pollTimer = setInterval(refreshData, 10000);
}

function stopPoll() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
}

/* ── Cleanup ─────────────────────────────────────────────────── */
function cleanup() {
    stopPoll();
    _container = null;
}

export { render, init, cleanup };
