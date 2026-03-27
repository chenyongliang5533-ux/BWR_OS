/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Cellular Information Page (Dashboard > Cellular Info)
   Detailed cellular/modem info with SIM cards, signal, cell info
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';

function signalColor(quality) {
    const map = { excellent: 'var(--c-success)', good: '#22c55e', fair: 'var(--c-warning)', poor: 'var(--c-danger)', none: 'var(--c-text-muted)' };
    return map[quality] || 'var(--c-text-muted)';
}

function renderSignalBars(bars, color) {
    const heights = [6, 10, 14, 18];
    return `<div style="display:inline-flex;align-items:flex-end;gap:2px;margin-left:8px">
        ${heights.map((h, i) => `<div style="width:4px;height:${h}px;border-radius:1px;background:${i < bars ? color : 'var(--c-border)'}"></div>`).join('')}
    </div>`;
}

function renderSimSection(sim, label) {
    const active = sim && sim.active;
    const sq = sim ? sim.signal_quality || 'none' : 'none';
    const sqColor = signalColor(sq);
    const bars = sim ? (sim.signal_bars || 0) : 0;

    return `
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <div class="card-header">
            <div style="display:flex;align-items:center;gap:var(--sp-md)">
                ${icons.get('sim', 18)}
                <span class="card-title">${label}</span>
                <span style="font-size:12px;font-weight:600;padding:2px 10px;border-radius:var(--r-sm);
                    background:${active ? 'var(--c-success)' : 'var(--c-bg)'};
                    color:${active ? 'white' : 'var(--c-text-muted)'}">${active ? 'ACTIVE' : 'INACTIVE'}</span>
            </div>
        </div>
        <div class="card-body">
        ${active ? `
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:var(--sp-lg)">
                <!-- SIM Card Info -->
                <div>
                    <h4 style="font-size:12px;font-weight:600;color:var(--c-text-muted);margin:0 0 var(--sp-md);text-transform:uppercase">SIM Card</h4>
                    <div class="info-row"><span class="info-label">Status</span><span class="info-value" style="color:var(--c-success)">Connected</span></div>
                    <div class="info-row"><span class="info-label">IMSI</span><span class="info-value" style="font-family:var(--ff-mono);font-size:11px">${sim.imsi || '-'}</span></div>
                    <div class="info-row"><span class="info-label">ICCID</span><span class="info-value" style="font-family:var(--ff-mono);font-size:11px">${sim.iccid || '-'}</span></div>
                </div>

                <!-- Connection -->
                <div>
                    <h4 style="font-size:12px;font-weight:600;color:var(--c-text-muted);margin:0 0 var(--sp-md);text-transform:uppercase">Connection</h4>
                    <div class="info-row"><span class="info-label">Operator</span><span class="info-value">${sim.carrier || '-'}</span></div>
                    <div class="info-row"><span class="info-label">Network Type</span><span class="info-value" style="font-weight:600">${sim.network || '-'}</span></div>
                    <div class="info-row"><span class="info-label">IP Address</span><span class="info-value" style="font-family:var(--ff-mono)">${sim.ip || '-'}</span></div>
                    <div class="info-row"><span class="info-label">APN</span><span class="info-value">${sim.apn || 'auto'}</span></div>
                </div>

                <!-- Signal -->
                <div>
                    <h4 style="font-size:12px;font-weight:600;color:var(--c-text-muted);margin:0 0 var(--sp-md);text-transform:uppercase">Signal Quality</h4>
                    <div style="display:flex;align-items:center;margin-bottom:var(--sp-md)">
                        ${renderSignalBars(bars, sqColor)}
                        <span style="margin-left:8px;font-weight:600;color:${sqColor}">${sq}</span>
                    </div>
                    <div class="info-row"><span class="info-label">RSSI</span><span class="info-value" style="color:${sqColor};font-weight:500">${sim.rssi} dBm</span></div>
                    <div class="info-row"><span class="info-label">RSRP</span><span class="info-value">${sim.rsrp} dBm</span></div>
                    <div class="info-row"><span class="info-label">RSRQ</span><span class="info-value">${sim.rsrq} dB</span></div>
                    <div class="info-row"><span class="info-label">SINR</span><span class="info-value">${sim.sinr} dB</span></div>
                </div>

                <!-- Cell Info -->
                <div>
                    <h4 style="font-size:12px;font-weight:600;color:var(--c-text-muted);margin:0 0 var(--sp-md);text-transform:uppercase">Cell Info</h4>
                    <div class="info-row"><span class="info-label">Band</span><span class="info-value" style="font-weight:600">${sim.band || '-'}</span></div>
                    <div class="info-row"><span class="info-label">Bandwidth</span><span class="info-value">${sim.bandwidth || '-'}</span></div>
                    <div class="info-row"><span class="info-label">PCI</span><span class="info-value">${sim.pci || '-'}</span></div>
                    <div class="info-row"><span class="info-label">Cell ID</span><span class="info-value" style="font-family:var(--ff-mono);font-size:11px">${sim.cell_id || '-'}</span></div>
                    <div class="info-row"><span class="info-label">TAC</span><span class="info-value">${sim.tac || '-'}</span></div>
                    <div class="info-row"><span class="info-label">MCC/MNC</span><span class="info-value">${sim.mcc || '-'}/${sim.mnc || '-'}</span></div>
                </div>
            </div>
        ` : `<div style="padding:30px 0;text-align:center;color:var(--c-text-muted);font-size:13px">${icons.get('sim', 24)}<br>SIM card not detected or not active</div>`}
        </div>
    </div>`;
}

export async function render() {
    let cell;
    try { cell = await api.getCellularInfo(); }
    catch(e) { cell = { sim1: { active: false }, sim2: { active: false }, imei: '', module_name: '', module_ver: '', temperature: 0 }; }

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('cellular', 22)} Cellular Information</h1>
        <p class="page-subtitle">Detailed cellular modem, SIM card, and signal information</p>
    </div>

    ${renderSimSection(cell.sim1, 'SIM Card 1')}
    ${renderSimSection(cell.sim2, 'SIM Card 2')}

    <!-- Module Information -->
    <div class="card">
        <div class="card-header"><span class="card-title">${icons.get('device', 16)} Module Information</span></div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:var(--sp-lg)">
                <div>
                    <div class="info-row"><span class="info-label">Module</span><span class="info-value" style="font-weight:600">${cell.module_name || '-'}</span></div>
                    <div class="info-row"><span class="info-label">Firmware</span><span class="info-value" style="font-family:var(--ff-mono);font-size:11px">${cell.module_ver || '-'}</span></div>
                </div>
                <div>
                    <div class="info-row"><span class="info-label">IMEI</span><span class="info-value" style="font-family:var(--ff-mono)">${cell.imei || '-'}</span></div>
                    <div class="info-row"><span class="info-label">Active SIM</span><span class="info-value">${cell.active_sim ? 'SIM ' + cell.active_sim : 'None'}</span></div>
                </div>
                <div>
                    <div class="info-row"><span class="info-label">Temperature</span><span class="info-value">${cell.temperature || 0}°C</span></div>
                </div>
            </div>
        </div>
    </div>
    `;
}

export function cleanup() {}
