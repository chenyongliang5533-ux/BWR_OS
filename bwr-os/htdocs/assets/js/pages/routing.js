/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Routing Settings Page (Network > Routing)
   ARP table, routing table, static routes, dynamic routing.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;
let _activeTab = 'table';

function getMockData() {
    return {
        arp_table: [
            { ipv4: '192.168.1.202', mac: '08:26:AE:35:A0:78', interface: 'lan' },
            { ipv4: '192.168.1.110', mac: '', interface: 'lan' },
        ],
        routes: [
            { network: 'mob1s1a1', target: '0.0.0.0/0', gateway: '*', metric: 2, table: 'main' },
            { network: 'mob1s1a1', target: '10.71.75.188', gateway: '*', metric: 1, table: 'main' },
            { network: 'lan', target: '192.168.1.0/24', gateway: '*', metric: 0, table: 'main' },
        ],
        static_v4: [],
        static_v6: [],
        dynamic: {
            ripv2_enabled: false,
            ospf_enabled: false,
            ripv2: { network: '', redistribute: 'connected' },
            ospf: { router_id: '', area: '0.0.0.0', network: '', redistribute: 'connected' },
        }
    };
}

async function fetchData() {
    try { _data = await api.call('bwr.config', 'routing_status'); }
    catch (e) { _data = getMockData(); }
    return _data;
}

function escapeHtml(str) { return str ? str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') : ''; }

/* ── Route Table Tab ────────────────────────────────────────── */
function renderTableTab() {
    return `
    <!-- ARP Table -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <h3 style="margin:0 0 var(--sp-md);font-size:14px;font-weight:600">ARP Table</h3>
        <table class="table">
            <thead><tr><th>IPv4 Address</th><th>MAC Address</th><th>Interface</th></tr></thead>
            <tbody>
                ${(_data.arp_table || []).map(a => `
                    <tr>
                        <td style="font-family:var(--ff-mono);font-size:12px">${a.ipv4}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${a.mac || '(incomplete)'}</td>
                        <td>${a.interface}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>

    <!-- IPv4 Routes -->
    <div class="card">
        <h3 style="margin:0 0 var(--sp-md);font-size:14px;font-weight:600">IPv4 Routes</h3>
        <table class="table">
            <thead><tr><th>Network</th><th>Target</th><th>IPv4 Gateway</th><th>Metric</th><th>Table</th></tr></thead>
            <tbody>
                ${(_data.routes || []).map(r => `
                    <tr>
                        <td>${r.network}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${r.target}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${r.gateway}</td>
                        <td>${r.metric}</td>
                        <td>${r.table}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>`;
}

/* ── Static Routes Tab ──────────────────────────────────────── */
function renderStaticTab() {
    const v4 = _data.static_v4 || [];
    const v6 = _data.static_v6 || [];

    return `
    <!-- Static IPv4 Routes -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
            <h3 style="margin:0;font-size:14px;font-weight:600">Static IPv4 Routes</h3>
            <button class="btn btn-sm btn-ghost" id="route-refresh">${icons.get('refresh', 13)} Refresh</button>
        </div>
        <table class="table">
            <thead><tr><th>Interface</th><th>Target</th><th>IPv4 Netmask</th><th>IPv4 Gateway</th><th>Metric</th><th>MTU</th><th>Route Type</th><th>Actions</th></tr></thead>
            <tbody>
                ${v4.length > 0 ? v4.map((r, i) => `
                    <tr>
                        <td>${r.interface}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${r.target}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${r.netmask}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${r.gateway}</td>
                        <td>${r.metric}</td>
                        <td>${r.mtu || 'auto'}</td>
                        <td>${r.type || 'unicast'}</td>
                        <td><button class="btn btn-sm btn-ghost sv4-delete" data-index="${i}" style="color:var(--c-danger)">${icons.get('close', 13)}</button></td>
                    </tr>
                `).join('') : `<tr><td colspan="8" style="text-align:center;color:var(--c-text-muted);padding:var(--sp-md)">No static routes configured</td></tr>`}
            </tbody>
        </table>
        <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-md)">
            <button class="btn btn-ghost" id="sv4-add">${icons.get('add', 14)} Add</button>
        </div>
    </div>

    <!-- Static IPv6 Routes -->
    <div class="card">
        <h3 style="margin:0 0 var(--sp-md);font-size:14px;font-weight:600">Static IPv6 Routes</h3>
        <table class="table">
            <thead><tr><th>Interface</th><th>Target</th><th>IPv6 Gateway</th><th>Metric</th><th>MTU</th><th>Route Type</th><th>Actions</th></tr></thead>
            <tbody>
                ${v6.length > 0 ? v6.map((r, i) => `
                    <tr>
                        <td>${r.interface}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${r.target}</td>
                        <td style="font-family:var(--ff-mono);font-size:12px">${r.gateway}</td>
                        <td>${r.metric}</td>
                        <td>${r.mtu || 'auto'}</td>
                        <td>${r.type || 'unicast'}</td>
                        <td><button class="btn btn-sm btn-ghost sv6-delete" data-index="${i}" style="color:var(--c-danger)">${icons.get('close', 13)}</button></td>
                    </tr>
                `).join('') : `<tr><td colspan="7" style="text-align:center;color:var(--c-text-muted);padding:var(--sp-md)">No static IPv6 routes configured</td></tr>`}
            </tbody>
        </table>
        <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-md)">
            <button class="btn btn-ghost" id="sv6-add">${icons.get('add', 14)} Add</button>
        </div>
    </div>`;
}

/* ── Dynamic Routing Tab ────────────────────────────────────── */
function renderDynamicTab() {
    const d = _data.dynamic || {};
    return `
    <!-- RIPv2 -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
            <div>
                <h3 style="margin:0;font-size:14px;font-weight:600">RIPv2</h3>
                <p style="margin:2px 0 0;font-size:12px;color:var(--c-text-muted)">Routing Information Protocol version 2</p>
            </div>
            <label class="toggle">
                <input type="checkbox" id="rip-enabled" ${d.ripv2_enabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </div>
        <div id="rip-config" style="${d.ripv2_enabled ? '' : 'opacity:0.5;pointer-events:none'}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
                <div class="form-group"><label class="form-label">Network</label><input type="text" class="form-input" id="rip-network" value="${escapeHtml(d.ripv2?.network)}" placeholder="192.168.1.0/24"></div>
                <div class="form-group">
                    <label class="form-label">Redistribute</label>
                    <select class="form-input" id="rip-redistribute">
                        <option value="connected" ${d.ripv2?.redistribute === 'connected' ? 'selected' : ''}>Connected</option>
                        <option value="static" ${d.ripv2?.redistribute === 'static' ? 'selected' : ''}>Static</option>
                        <option value="kernel" ${d.ripv2?.redistribute === 'kernel' ? 'selected' : ''}>Kernel</option>
                    </select>
                </div>
            </div>
        </div>
    </div>

    <!-- OSPF -->
    <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
            <div>
                <h3 style="margin:0;font-size:14px;font-weight:600">OSPF</h3>
                <p style="margin:2px 0 0;font-size:12px;color:var(--c-text-muted)">Open Shortest Path First</p>
            </div>
            <label class="toggle">
                <input type="checkbox" id="ospf-enabled" ${d.ospf_enabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </div>
        <div id="ospf-config" style="${d.ospf_enabled ? '' : 'opacity:0.5;pointer-events:none'}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
                <div class="form-group"><label class="form-label">Router ID</label><input type="text" class="form-input" id="ospf-router-id" value="${escapeHtml(d.ospf?.router_id)}" placeholder="1.1.1.1"></div>
                <div class="form-group"><label class="form-label">Area</label><input type="text" class="form-input" id="ospf-area" value="${escapeHtml(d.ospf?.area)}" placeholder="0.0.0.0"></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
                <div class="form-group"><label class="form-label">Network</label><input type="text" class="form-input" id="ospf-network" value="${escapeHtml(d.ospf?.network)}" placeholder="192.168.1.0/24"></div>
                <div class="form-group">
                    <label class="form-label">Redistribute</label>
                    <select class="form-input" id="ospf-redistribute">
                        <option value="connected" ${d.ospf?.redistribute === 'connected' ? 'selected' : ''}>Connected</option>
                        <option value="static" ${d.ospf?.redistribute === 'static' ? 'selected' : ''}>Static</option>
                        <option value="kernel" ${d.ospf?.redistribute === 'kernel' ? 'selected' : ''}>Kernel</option>
                    </select>
                </div>
            </div>
        </div>
    </div>`;
}

export async function render() {
    await fetchData();
    
    return renderPage();
}

function renderPage(el) {
    let _html;
    const tabs = [
        { id: 'table', label: 'Route Table' },
        { id: 'static', label: 'Static Routes' },
        { id: 'dynamic', label: 'Dynamic Routing' },
    ];

    _html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('routing', 22)} Routing</h1>
        <p class="page-subtitle">View routing and ARP tables, configure static and dynamic routes</p>
    </div>

    <div class="tabs" style="margin-bottom:var(--sp-lg)">
        ${tabs.map(t => `<button class="tab-btn ${_activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}
    </div>

    <div id="routing-tab-content">
        ${_activeTab === 'table' ? renderTableTab() : _activeTab === 'static' ? renderStaticTab() : renderDynamicTab()}
    </div>

    <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-lg)">
        <button class="btn btn-primary" id="routing-save-btn">Save & Apply</button>
    </div>

    <div id="routing-modal-container"></div>
    `;

    if (el) { el.innerHTML = _html; bindEvents(el); } else { return _html; }
    
}

function bindEvents(el) {
    el.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => { _activeTab = btn.dataset.tab; renderPage(el); });
    });

    // Toggle dynamic routing sections
    const ripToggle = el.querySelector('#rip-enabled');
    if (ripToggle) ripToggle.addEventListener('change', e => {
        _data.dynamic.ripv2_enabled = e.target.checked;
        const config = el.querySelector('#rip-config');
        config.style.opacity = e.target.checked ? '' : '0.5';
        config.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    const ospfToggle = el.querySelector('#ospf-enabled');
    if (ospfToggle) ospfToggle.addEventListener('change', e => {
        _data.dynamic.ospf_enabled = e.target.checked;
        const config = el.querySelector('#ospf-config');
        config.style.opacity = e.target.checked ? '' : '0.5';
        config.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Delete static routes
    el.addEventListener('click', e => {
        const sv4Del = e.target.closest('.sv4-delete');
        if (sv4Del) { _data.static_v4.splice(parseInt(sv4Del.dataset.index), 1); renderPage(el); }
        const sv6Del = e.target.closest('.sv6-delete');
        if (sv6Del) { _data.static_v6.splice(parseInt(sv6Del.dataset.index), 1); renderPage(el); }
    });

    // Add static route buttons
    const sv4Add = el.querySelector('#sv4-add');
    if (sv4Add) sv4Add.addEventListener('click', () => openRouteModal('v4'));
    const sv6Add = el.querySelector('#sv6-add');
    if (sv6Add) sv6Add.addEventListener('click', () => openRouteModal('v6'));

    el.querySelector('#routing-save-btn').addEventListener('click', saveAndApply);
}

function openRouteModal(version) {
    const container = _container.querySelector('#routing-modal-container');
    const isV6 = version === 'v6';

    container.innerHTML = `
    <div class="modal-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:500;display:flex;align-items:center;justify-content:center">
        <div class="card" style="width:480px;max-width:90vw;margin:0">
            <h3 style="margin:0 0 var(--sp-lg);font-size:16px">Add Static ${isV6 ? 'IPv6' : 'IPv4'} Route</h3>
            <div class="form-group"><label class="form-label">Interface</label>
                <select class="form-input" id="sr-interface"><option value="lan">lan</option><option value="wan">wan</option><option value="mob1s1a1">mob1s1a1</option></select></div>
            <div class="form-group"><label class="form-label">Target</label><input type="text" class="form-input" id="sr-target" placeholder="${isV6 ? '2001:db8::/32' : '10.0.0.0/8'}"></div>
            ${!isV6 ? '<div class="form-group"><label class="form-label">Netmask</label><input type="text" class="form-input" id="sr-netmask" value="255.255.255.0"></div>' : ''}
            <div class="form-group"><label class="form-label">${isV6 ? 'IPv6' : 'IPv4'} Gateway</label><input type="text" class="form-input" id="sr-gateway" placeholder="${isV6 ? 'fe80::1' : '192.168.1.1'}"></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
                <div class="form-group"><label class="form-label">Metric</label><input type="number" class="form-input" id="sr-metric" value="0" min="0"></div>
                <div class="form-group"><label class="form-label">MTU</label><input type="number" class="form-input" id="sr-mtu" value="" placeholder="auto" min="576" max="9000"></div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-lg);padding-top:var(--sp-lg);border-top:1px solid var(--c-border)">
                <button class="btn btn-ghost sr-close">Cancel</button>
                <button class="btn btn-primary sr-save">Add Route</button>
            </div>
        </div>
    </div>`;

    container.querySelectorAll('.sr-close').forEach(b => b.addEventListener('click', () => container.innerHTML = ''));
    container.querySelector('.sr-save').addEventListener('click', () => {
        const route = {
            interface: container.querySelector('#sr-interface').value,
            target: container.querySelector('#sr-target').value.trim(),
            gateway: container.querySelector('#sr-gateway').value.trim(),
            metric: parseInt(container.querySelector('#sr-metric').value) || 0,
            mtu: container.querySelector('#sr-mtu').value.trim() || '',
            type: 'unicast',
        };
        if (!isV6) route.netmask = container.querySelector('#sr-netmask')?.value || '255.255.255.0';
        if (!route.target) { toast.error('Target is required'); return; }

        if (isV6) _data.static_v6.push(route);
        else _data.static_v4.push(route);

        container.innerHTML = '';
        renderPage(_container);
        toast.success('Route added');
    });
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#routing-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.config', 'routing_save', {
            static_v4: _data.static_v4,
            static_v6: _data.static_v6,
            dynamic: {
                ripv2_enabled: _data.dynamic.ripv2_enabled,
                ospf_enabled: _data.dynamic.ospf_enabled,
                ripv2: {
                    network: _container.querySelector('#rip-network')?.value || '',
                    redistribute: _container.querySelector('#rip-redistribute')?.value || 'connected',
                },
                ospf: {
                    router_id: _container.querySelector('#ospf-router-id')?.value || '',
                    area: _container.querySelector('#ospf-area')?.value || '0.0.0.0',
                    network: _container.querySelector('#ospf-network')?.value || '',
                    redistribute: _container.querySelector('#ospf-redistribute')?.value || 'connected',
                },
            }
        });
        toast.success('Routing configuration saved and applied');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save & Apply';
}

export function cleanup() { _container = null; _data = null; }

export function init() {
    _container = document.querySelector('#page-content');
    if (_container) bindEvents(_container);
}
