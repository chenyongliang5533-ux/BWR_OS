/* ═══════════════════════════════════════════════════════════════
   BWR_OS — DHCP Settings Page (Network > DHCP)
   IPv4/IPv6 tabs, server config, lease table.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;
let _activeTab = 'ipv4';

function getMockData() {
    return {
        servers: [
            {
                interface: 'lan',
                mode: 'server',
                start: 100,
                limit: 150,
                leasetime: '12h',
                enabled: true,
                status: 'Running',
                leased: 1,
                total: 150,
                range_start: '192.168.1.100',
                range_end: '192.168.1.249',
            }
        ],
        leases: [
            { hostname: 'PLC-Controller', ip: '192.168.1.101', mac: '00:1A:2B:3C:4D:10', expires: 43200 },
            { hostname: 'HMI-Display', ip: '192.168.1.102', mac: '00:1A:2B:3C:4D:1F', expires: 38500 },
            { hostname: 'Sensor-Gateway', ip: '192.168.1.103', mac: '00:1A:2B:3C:4D:60', expires: 21600 },
        ],
        static_leases: [
            { name: 'PLC-Controller', ip: '192.168.1.101', mac: '00:1A:2B:3C:4D:10' },
        ],
        ipv6: {
            ra: 'server',
            dhcpv6: 'server',
            ndp: 'relay',
        }
    };
}

async function fetchData() {
    try {
        _data = await api.call('bwr.config', 'dhcp_status');
    } catch (e) {
        _data = getMockData();
    }
    return _data;
}

function formatExpiry(secs) {
    if (!secs) return 'expired';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/* ── IPv4 Tab ───────────────────────────────────────────────── */
function renderIPv4Tab() {
    const servers = _data.servers || [];

    return `
    <!-- DHCP Servers -->
    <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
            <h3 style="margin:0;font-size:14px;font-weight:600">DHCPv4 Servers</h3>
            <button class="btn btn-sm btn-ghost" id="dhcp-refresh">${icons.get('refresh', 13)} Refresh</button>
        </div>

        <table class="table">
            <thead><tr><th>Interface</th><th>Mode</th><th>Range</th><th>Leased IPs</th><th>Status</th><th>Enabled</th><th>Actions</th></tr></thead>
            <tbody>
                ${servers.map((s, i) => `
                    <tr>
                        <td style="font-weight:500">${s.interface}</td>
                        <td>${capitalize(s.mode)}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${s.range_start} - ${s.range_end}</td>
                        <td>${s.leased}/${s.total} <span style="cursor:help" title="Leased / Total pool">${icons.get('info', 12)}</span></td>
                        <td><span style="color:${s.status === 'Running' ? 'var(--c-success)' : 'var(--c-text-muted)'};font-size:13px">${s.status}</span></td>
                        <td>
                            <label class="toggle">
                                <input type="checkbox" class="dhcp-toggle" data-index="${i}" ${s.enabled ? 'checked' : ''}>
                                <span class="toggle-slider"></span>
                            </label>
                        </td>
                        <td><button class="btn btn-sm btn-ghost dhcp-edit-btn" data-index="${i}">${icons.get('edit', 13)} Edit</button></td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>

    <!-- Active Leases -->
    <div class="card" style="margin-top:var(--sp-lg)">
        <h3 style="margin:0 0 var(--sp-md);font-size:14px;font-weight:600">Active Leases</h3>
        ${(_data.leases || []).length > 0 ? `
            <table class="table">
                <thead><tr><th>Hostname</th><th>IP Address</th><th>MAC Address</th><th>Expires In</th></tr></thead>
                <tbody>
                    ${_data.leases.map(l => `
                        <tr>
                            <td style="font-weight:500">${escapeHtml(l.hostname || '*')}</td>
                            <td style="font-family:var(--ff-mono);font-size:12px">${l.ip}</td>
                            <td style="font-family:var(--ff-mono);font-size:12px">${l.mac}</td>
                            <td>${formatExpiry(l.expires)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : '<p style="text-align:center;color:var(--c-text-muted);padding:var(--sp-md)">No active leases</p>'}
    </div>

    <!-- Static Leases -->
    <div class="card" style="margin-top:var(--sp-lg)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
            <h3 style="margin:0;font-size:14px;font-weight:600">Static Leases (DHCP Reservations)</h3>
        </div>
        ${(_data.static_leases || []).length > 0 ? `
            <table class="table">
                <thead><tr><th>Name</th><th>IP Address</th><th>MAC Address</th><th>Actions</th></tr></thead>
                <tbody>
                    ${_data.static_leases.map((l, i) => `
                        <tr>
                            <td style="font-weight:500">${escapeHtml(l.name)}</td>
                            <td style="font-family:var(--ff-mono);font-size:12px">${l.ip}</td>
                            <td style="font-family:var(--ff-mono);font-size:12px">${l.mac}</td>
                            <td>
                                <button class="btn btn-sm btn-ghost static-edit-btn" data-index="${i}">${icons.get('edit', 13)}</button>
                                <button class="btn btn-sm btn-ghost static-delete-btn" data-index="${i}" style="color:var(--c-danger)">${icons.get('close', 13)}</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : '<p style="text-align:center;color:var(--c-text-muted);padding:var(--sp-md)">No static leases configured</p>'}
        <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-md)">
            <button class="btn btn-ghost" id="static-add-btn">${icons.get('add', 14)} Add Static Lease</button>
        </div>
    </div>`;
}

/* ── IPv6 Tab ───────────────────────────────────────────────── */
function renderIPv6Tab() {
    const v6 = _data.ipv6 || {};
    const raOpts = [['disabled', 'Disabled'], ['server', 'Server'], ['relay', 'Relay'], ['hybrid', 'Hybrid']];
    const dhcpv6Opts = [['disabled', 'Disabled'], ['server', 'Server'], ['relay', 'Relay'], ['hybrid', 'Hybrid']];
    const ndpOpts = [['disabled', 'Disabled'], ['relay', 'Relay'], ['hybrid', 'Hybrid']];

    return `
    <div class="card">
        <h3 style="margin:0 0 var(--sp-lg);font-size:14px;font-weight:600">IPv6 RA & DHCPv6 Settings</h3>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:var(--sp-lg)">
            <div class="form-group">
                <label class="form-label">Router Advertisement (RA)</label>
                <select class="form-input" id="ipv6-ra">
                    ${raOpts.map(([v, l]) => `<option value="${v}" ${v6.ra === v ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">DHCPv6 Mode</label>
                <select class="form-input" id="ipv6-dhcpv6">
                    ${dhcpv6Opts.map(([v, l]) => `<option value="${v}" ${v6.dhcpv6 === v ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">NDP Proxy</label>
                <select class="form-input" id="ipv6-ndp">
                    ${ndpOpts.map(([v, l]) => `<option value="${v}" ${v6.ndp === v ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
            </div>
        </div>
    </div>`;
}

/* ── Main Render ────────────────────────────────────────────── */
export async function render() {
    await fetchData();
    
    return renderPage();
}

function renderPage(el) {
    let _html;
    _html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('dhcp', 22)} DHCP</h1>
        <p class="page-subtitle">Configure DHCP servers, manage leases, and set up static reservations</p>
    </div>

    <div class="tabs" style="margin-bottom:var(--sp-lg)">
        <button class="tab-btn ${_activeTab === 'ipv4' ? 'active' : ''}" data-tab="ipv4">IPv4</button>
        <button class="tab-btn ${_activeTab === 'ipv6' ? 'active' : ''}" data-tab="ipv6">IPv6</button>
    </div>

    <div id="dhcp-tab-content">
        ${_activeTab === 'ipv4' ? renderIPv4Tab() : renderIPv6Tab()}
    </div>

    <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-lg)">
        <button class="btn btn-primary" id="dhcp-save-btn">Save & Apply</button>
    </div>

    <div id="dhcp-modal-container"></div>
    `;

    if (el) { el.innerHTML = _html; bindEvents(el); } else { return _html; }
    
}

function bindEvents(el) {
    el.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => { _activeTab = btn.dataset.tab; renderPage(el); });
    });

    el.addEventListener('change', e => {
        if (e.target.classList.contains('dhcp-toggle')) {
            const idx = parseInt(e.target.dataset.index);
            _data.servers[idx].enabled = e.target.checked;
        }
    });

    // Delete static lease
    el.addEventListener('click', e => {
        const delBtn = e.target.closest('.static-delete-btn');
        if (delBtn) {
            const idx = parseInt(delBtn.dataset.index);
            _data.static_leases.splice(idx, 1);
            renderPage(el);
            toast.info('Static lease removed');
        }
    });

    // Add static lease
    const addBtn = el.querySelector('#static-add-btn');
    if (addBtn) addBtn.addEventListener('click', () => openStaticLeaseModal(null));

    // Edit DHCP server
    el.addEventListener('click', e => {
        const editBtn = e.target.closest('.dhcp-edit-btn');
        if (editBtn) {
            const idx = parseInt(editBtn.dataset.index);
            openServerEditModal(_data.servers[idx], idx);
        }
    });

    const saveBtn = el.querySelector('#dhcp-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveAndApply);
}

function openStaticLeaseModal(lease) {
    const container = _container.querySelector('#dhcp-modal-container');
    const isNew = !lease;
    const l = lease || { name: '', ip: '', mac: '' };

    container.innerHTML = `
    <div class="modal-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:500;display:flex;align-items:center;justify-content:center">
        <div class="card" style="width:420px;max-width:90vw;margin:0">
            <h3 style="margin:0 0 var(--sp-lg);font-size:16px">${isNew ? 'Add Static Lease' : 'Edit Static Lease'}</h3>
            <div class="form-group"><label class="form-label">Name</label><input type="text" class="form-input" id="sl-name" value="${escapeHtml(l.name)}" placeholder="Device name"></div>
            <div class="form-group"><label class="form-label">IP Address</label><input type="text" class="form-input" id="sl-ip" value="${l.ip}" placeholder="192.168.1.100"></div>
            <div class="form-group"><label class="form-label">MAC Address</label><input type="text" class="form-input" id="sl-mac" value="${l.mac}" placeholder="00:1A:2B:3C:4D:5E"></div>
            <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-lg);padding-top:var(--sp-lg);border-top:1px solid var(--c-border)">
                <button class="btn btn-ghost sl-close">Cancel</button>
                <button class="btn btn-primary sl-save">${isNew ? 'Add' : 'Save'}</button>
            </div>
        </div>
    </div>`;

    container.querySelectorAll('.sl-close').forEach(b => b.addEventListener('click', () => container.innerHTML = ''));
    container.querySelector('.sl-save').addEventListener('click', () => {
        const name = container.querySelector('#sl-name').value.trim();
        const ip = container.querySelector('#sl-ip').value.trim();
        const mac = container.querySelector('#sl-mac').value.trim();
        if (!ip || !mac) { toast.error('IP and MAC are required'); return; }
        _data.static_leases.push({ name, ip, mac });
        container.innerHTML = '';
        renderPage(_container);
        toast.success('Static lease added');
    });
}

function openServerEditModal(server, index) {
    const container = _container.querySelector('#dhcp-modal-container');
    const s = server;

    container.innerHTML = `
    <div class="modal-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:500;display:flex;align-items:center;justify-content:center">
        <div class="card" style="width:420px;max-width:90vw;margin:0">
            <h3 style="margin:0 0 var(--sp-lg);font-size:16px">Edit DHCP Server: ${s.interface}</h3>
            <div class="form-group"><label class="form-label">Start Offset</label><input type="number" class="form-input" id="ds-start" value="${s.start}" min="2" max="254"></div>
            <div class="form-group"><label class="form-label">Address Limit</label><input type="number" class="form-input" id="ds-limit" value="${s.limit}" min="1" max="253"></div>
            <div class="form-group"><label class="form-label">Lease Time</label><input type="text" class="form-input" id="ds-leasetime" value="${s.leasetime}" placeholder="12h"></div>
            <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-lg);padding-top:var(--sp-lg);border-top:1px solid var(--c-border)">
                <button class="btn btn-ghost ds-close">Cancel</button>
                <button class="btn btn-primary ds-save">Save</button>
            </div>
        </div>
    </div>`;

    container.querySelectorAll('.ds-close').forEach(b => b.addEventListener('click', () => container.innerHTML = ''));
    container.querySelector('.ds-save').addEventListener('click', () => {
        _data.servers[index].start = parseInt(container.querySelector('#ds-start').value) || 100;
        _data.servers[index].limit = parseInt(container.querySelector('#ds-limit').value) || 150;
        _data.servers[index].leasetime = container.querySelector('#ds-leasetime').value.trim() || '12h';
        container.innerHTML = '';
        renderPage(_container);
        toast.success('DHCP server settings updated');
    });
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#dhcp-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.config', 'dhcp_save', {
            servers: _data.servers.map(s => ({ interface: s.interface, start: s.start, limit: s.limit, leasetime: s.leasetime, enabled: s.enabled })),
            static_leases: _data.static_leases,
            ipv6: {
                ra: _container.querySelector('#ipv6-ra')?.value || _data.ipv6.ra,
                dhcpv6: _container.querySelector('#ipv6-dhcpv6')?.value || _data.ipv6.dhcpv6,
                ndp: _container.querySelector('#ipv6-ndp')?.value || _data.ipv6.ndp,
            }
        });
        toast.success('DHCP configuration saved and applied');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save & Apply';
}

function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function escapeHtml(str) { return str ? str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') : ''; }

export function cleanup() { _container = null; _data = null; }

export function init() {
    _container = document.querySelector('#page-content');
    if (_container) bindEvents(_container);
}
