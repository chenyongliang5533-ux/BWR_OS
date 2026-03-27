/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Dashboard Overview Page
   Works with both DEV_MODE mock data and real ubus endpoints
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';

let _pollTimer = null;

function signalColor(quality) {
    const map = { excellent: 'var(--c-success)', good: '#22c55e', fair: 'var(--c-warning)', poor: 'var(--c-danger)', none: 'var(--c-text-muted)' };
    return map[quality] || 'var(--c-text-muted)';
}

function perfBar(label, value, max, unit, color) {
    const pct = max > 0 ? Math.min(100, (value / max) * 100).toFixed(1) : 0;
    return `
    <div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:13px">
            <span style="color:var(--c-text-secondary)">${label}</span>
            <span style="font-weight:500;color:${color || 'var(--c-primary)'}">${pct}%</span>
        </div>
        <div style="height:8px;background:var(--c-bg);border-radius:4px;overflow:hidden">
            <div style="height:100%;width:${pct}%;background:${color || 'var(--c-primary)'};border-radius:4px;transition:width 0.5s"></div>
        </div>
        <div style="font-size:11px;color:var(--c-text-muted);margin-top:2px">${value}${unit} / ${max}${unit}</div>
    </div>`;
}

function renderSimCard(sim, label) {
    const active = sim && sim.active;
    const sq = sim ? sim.signal_quality || 'none' : 'none';
    const sqColor = signalColor(sq);

    return `
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('sim', 16)} ${label}</span>
            <span style="font-size:12px;font-weight:600;padding:2px 8px;border-radius:var(--r-sm);
                background:${active ? 'var(--c-success)' : 'var(--c-bg)'};
                color:${active ? 'white' : 'var(--c-text-muted)'}">${active ? 'ACTIVE' : 'INACTIVE'}</span>
        </div>
        <div class="card-body">
        ${active ? `
            <div class="info-row"><span class="info-label">Carrier</span><span class="info-value">${sim.carrier || '-'}</span></div>
            <div class="info-row"><span class="info-label">Network</span><span class="info-value">${sim.network || '-'}</span></div>
            <div class="info-row"><span class="info-label">IP Address</span><span class="info-value" style="font-family:var(--ff-mono)">${sim.ip || '-'}</span></div>
            <div class="info-row"><span class="info-label">ICCID</span><span class="info-value" style="font-family:var(--ff-mono);font-size:11px">${sim.iccid || '-'}</span></div>
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--c-border)">
                <div style="font-size:12px;font-weight:500;margin-bottom:8px">
                    Signal: <span style="color:${sqColor}">${sq}</span>
                    ${sim.band ? `<span style="margin-left:8px;font-size:11px;color:var(--c-text-muted)">${sim.band}</span>` : ''}
                </div>
                <div class="info-row"><span class="info-label">RSSI</span><span class="info-value" style="color:${sqColor}">${sim.rssi} dBm</span></div>
                <div class="info-row"><span class="info-label">RSRP</span><span class="info-value">${sim.rsrp} dBm</span></div>
                <div class="info-row"><span class="info-label">SINR</span><span class="info-value">${sim.sinr} dB</span></div>
                <div class="info-row"><span class="info-label">RSRQ</span><span class="info-value">${sim.rsrq} dB</span></div>
            </div>
        ` : `<div style="padding:20px 0;text-align:center;color:var(--c-text-muted);font-size:13px">SIM not detected or inactive</div>`}
        </div>
    </div>`;
}

export async function render() {
    let sys, cell, traf;
    try { sys = await api.getSystemInfo(); } catch(e) { sys = {}; }
    try { cell = await api.getCellularInfo(); } catch(e) { cell = { sim1: {}, sim2: {} }; }
    try { traf = await api.getTrafficData(); } catch(e) { traf = { today_rx: 0, today_tx: 0, today_total: 0, month_total: 0 }; }

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('dashboard', 22)} Dashboard Overview</h1>
    </div>

    <div class="grid-2">
        <!-- System Card -->
        <div class="card">
            <div class="card-header"><span class="card-title">${icons.get('device', 16)} System</span></div>
            <div class="card-body">
                <div class="info-row"><span class="info-label">Device Uptime</span><span class="info-value">${sys.uptime || '-'}</span></div>
                <div class="info-row"><span class="info-label">Local Time</span><span class="info-value">${sys.local_time || '-'}</span></div>
                <div class="info-row"><span class="info-label">Firmware</span><span class="info-value">${sys.firmware || '-'}</span></div>
                <div class="info-row"><span class="info-label">Hardware</span><span class="info-value">${sys.hardware || '-'}</span></div>
                <div class="info-row"><span class="info-label">Model</span><span class="info-value">${sys.model || '-'}</span></div>
                <div class="info-row"><span class="info-label">Serial</span><span class="info-value">${sys.serial || '-'}</span></div>
            </div>
        </div>

        <!-- Performance Card -->
        <div class="card">
            <div class="card-header"><span class="card-title">${icons.get('realtime', 16)} Performance</span></div>
            <div class="card-body">
                ${perfBar('CPU Load', sys.cpu_load || 0, 100, '%', 'var(--c-primary)')}
                ${perfBar('RAM Used', sys.ram_used || 0, sys.ram_total || 128, ' MB', '#8b5cf6')}
                ${perfBar('Flash Used', sys.flash_used || 0, sys.flash_total || 32, ' MB', 'var(--c-warning)')}
            </div>
        </div>

        <!-- SIM Cards -->
        ${renderSimCard(cell.sim1, 'SIM 1')}
        ${renderSimCard(cell.sim2, 'SIM 2')}

        <!-- Cellular Info -->
        <div class="card">
            <div class="card-header"><span class="card-title">${icons.get('cellular', 16)} Cellular</span></div>
            <div class="card-body">
                <div class="info-row"><span class="info-label">Module</span><span class="info-value">${cell.module_name || '-'}</span></div>
                <div class="info-row"><span class="info-label">IMEI</span><span class="info-value" style="font-family:var(--ff-mono);font-size:12px">${cell.imei || '-'}</span></div>
                <div class="info-row"><span class="info-label">Temperature</span><span class="info-value">${cell.temperature || 0}°C</span></div>
                <div class="info-row"><span class="info-label">Active SIM</span><span class="info-value">${cell.active_sim ? 'SIM ' + cell.active_sim : 'None'}</span></div>
            </div>
        </div>

        <!-- Traffic -->
        <div class="card">
            <div class="card-header"><span class="card-title">${icons.get('ethernet', 16)} Traffic Usage</span></div>
            <div class="card-body">
                <div class="info-row"><span class="info-label">Today Download</span><span class="info-value">${traf.today_rx || 0} GB</span></div>
                <div class="info-row"><span class="info-label">Today Upload</span><span class="info-value">${traf.today_tx || 0} GB</span></div>
                <div class="info-row"><span class="info-label">Today Total</span><span class="info-value" style="font-weight:600">${traf.today_total || 0} GB</span></div>
                <div class="info-row"><span class="info-label">Month Total</span><span class="info-value" style="font-weight:600">${traf.month_total || 0} GB</span></div>
            </div>
        </div>
    </div>
    `;
}

export function cleanup() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
}
