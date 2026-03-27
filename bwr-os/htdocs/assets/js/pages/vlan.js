/* ═══════════════════════════════════════════════════════════════
   BWR_OS — VLAN Settings Page (Network > VLAN)
   Port VLAN and Tag VLAN configuration.
   Table-based UI matching UI_EN spec screenshots.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;
let _activeTab = 'port';

/* ── Mock Data ──────────────────────────────────────────────── */
function getMockData() {
    return {
        port_vlans: [
            { vid: 1, lan1: 'untagged', lan2: 'untagged', lan3: 'untagged', wan: 'off' },
            { vid: 2, lan1: 'off', lan2: 'off', lan3: 'off', wan: 'untagged' },
        ],
        tag_vlans: [
            { vid: 100, name: 'Management', lan1: 'tagged', lan2: 'off', lan3: 'off', wan: 'tagged' },
        ],
        ports: ['LAN 1', 'LAN 2', 'LAN 3', 'WAN'],
        port_keys: ['lan1', 'lan2', 'lan3', 'wan'],
    };
}

async function fetchData() {
    try {
        _data = await api.call('bwr.config', 'vlan_status');
    } catch (e) {
        _data = getMockData();
    }
    return _data;
}

/* ── Port VLAN Table ────────────────────────────────────────── */
function renderPortVlanTab() {
    const vlans = _data.port_vlans || [];
    const ports = _data.ports || [];
    const keys = _data.port_keys || [];
    const opts = ['untagged', 'tagged', 'off'];

    return `
    <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
            <h3 style="margin:0;font-size:14px;font-weight:600">Port Based VLAN</h3>
            <div style="display:flex;align-items:center;gap:var(--sp-sm)">
                <button class="btn btn-sm btn-ghost" id="vlan-port-refresh">${icons.get('refresh', 13)} Refresh</button>
            </div>
        </div>

        <table class="table">
            <thead>
                <tr>
                    <th>VLAN ID</th>
                    ${ports.map(p => `<th>${p}</th>`).join('')}
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${vlans.map((v, vi) => `
                    <tr>
                        <td>
                            <input type="number" class="form-input vlan-vid-input" data-type="port" data-index="${vi}" value="${v.vid}" style="width:70px;padding:4px 8px;font-size:13px" min="1" max="4094">
                        </td>
                        ${keys.map(k => `
                            <td>
                                <select class="form-input vlan-port-select" data-type="port" data-index="${vi}" data-port="${k}" style="padding:4px 8px;font-size:12px;min-width:90px">
                                    ${opts.map(o => `<option value="${o}" ${v[k] === o ? 'selected' : ''}>${capitalize(o)}</option>`).join('')}
                                </select>
                            </td>
                        `).join('')}
                        <td>
                            <button class="btn btn-sm btn-ghost vlan-delete-btn" data-type="port" data-index="${vi}" style="color:var(--c-danger)">Delete</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-md)">
            <button class="btn btn-ghost" id="vlan-port-add">${icons.get('add', 14)} Add</button>
        </div>
    </div>`;
}

/* ── Tag VLAN Table ─────────────────────────────────────────── */
function renderTagVlanTab() {
    const vlans = _data.tag_vlans || [];
    const ports = _data.ports || [];
    const keys = _data.port_keys || [];
    const opts = ['tagged', 'untagged', 'off'];

    return `
    <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
            <h3 style="margin:0;font-size:14px;font-weight:600">802.1Q Tag VLAN</h3>
            <div style="display:flex;align-items:center;gap:var(--sp-sm)">
                <button class="btn btn-sm btn-ghost" id="vlan-tag-refresh">${icons.get('refresh', 13)} Refresh</button>
            </div>
        </div>

        <table class="table">
            <thead>
                <tr>
                    <th>VLAN ID</th>
                    <th>Name</th>
                    ${ports.map(p => `<th>${p}</th>`).join('')}
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${vlans.length > 0 ? vlans.map((v, vi) => `
                    <tr>
                        <td>
                            <input type="number" class="form-input vlan-vid-input" data-type="tag" data-index="${vi}" value="${v.vid}" style="width:70px;padding:4px 8px;font-size:13px" min="1" max="4094">
                        </td>
                        <td>
                            <input type="text" class="form-input vlan-name-input" data-type="tag" data-index="${vi}" value="${escapeHtml(v.name || '')}" style="width:120px;padding:4px 8px;font-size:13px" placeholder="Name">
                        </td>
                        ${keys.map(k => `
                            <td>
                                <select class="form-input vlan-port-select" data-type="tag" data-index="${vi}" data-port="${k}" style="padding:4px 8px;font-size:12px;min-width:90px">
                                    ${opts.map(o => `<option value="${o}" ${v[k] === o ? 'selected' : ''}>${capitalize(o)}</option>`).join('')}
                                </select>
                            </td>
                        `).join('')}
                        <td>
                            <button class="btn btn-sm btn-ghost vlan-delete-btn" data-type="tag" data-index="${vi}" style="color:var(--c-danger)">Delete</button>
                        </td>
                    </tr>
                `).join('') : `
                    <tr><td colspan="${ports.length + 3}" style="text-align:center;color:var(--c-text-muted);padding:var(--sp-lg)">No tag VLANs configured</td></tr>
                `}
            </tbody>
        </table>

        <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-md)">
            <button class="btn btn-ghost" id="vlan-tag-add">${icons.get('add', 14)} Add</button>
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
    const tabs = [
        { id: 'port', label: 'Port VLAN' },
        { id: 'tag', label: 'Tag VLAN (802.1Q)' },
    ];

    _html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('vlan', 22)} VLAN Settings</h1>
        <p class="page-subtitle">Configure port-based and 802.1Q tag-based VLANs</p>
    </div>

    <div class="tabs" style="margin-bottom:var(--sp-lg)">
        ${tabs.map(t => `
            <button class="tab-btn ${_activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>
        `).join('')}
    </div>

    <div id="vlan-tab-content">
        ${_activeTab === 'port' ? renderPortVlanTab() : renderTagVlanTab()}
    </div>

    <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-lg)">
        <button class="btn btn-primary" id="vlan-save-btn">Save & Apply</button>
    </div>
    `;

    if (el) { el.innerHTML = _html; bindEvents(el); } else { return _html; }
    
}

function bindEvents(el) {
    // Tab switching
    el.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            _activeTab = btn.dataset.tab;
            renderPage(el);
        });
    });

    // VLAN ID changes
    el.addEventListener('input', e => {
        if (e.target.classList.contains('vlan-vid-input')) {
            const type = e.target.dataset.type;
            const idx = parseInt(e.target.dataset.index);
            const list = type === 'port' ? _data.port_vlans : _data.tag_vlans;
            if (list[idx]) list[idx].vid = parseInt(e.target.value) || 1;
        }
        if (e.target.classList.contains('vlan-name-input')) {
            const idx = parseInt(e.target.dataset.index);
            if (_data.tag_vlans[idx]) _data.tag_vlans[idx].name = e.target.value;
        }
    });

    // Port membership changes
    el.addEventListener('change', e => {
        if (e.target.classList.contains('vlan-port-select')) {
            const type = e.target.dataset.type;
            const idx = parseInt(e.target.dataset.index);
            const port = e.target.dataset.port;
            const list = type === 'port' ? _data.port_vlans : _data.tag_vlans;
            if (list[idx]) list[idx][port] = e.target.value;
        }
    });

    // Delete
    el.addEventListener('click', e => {
        const delBtn = e.target.closest('.vlan-delete-btn');
        if (delBtn) {
            const type = delBtn.dataset.type;
            const idx = parseInt(delBtn.dataset.index);
            const list = type === 'port' ? _data.port_vlans : _data.tag_vlans;
            if (confirm(`Delete VLAN ${list[idx]?.vid}?`)) {
                list.splice(idx, 1);
                renderPage(el);
                toast.info('VLAN removed');
            }
        }
    });

    // Add Port VLAN
    const portAdd = el.querySelector('#vlan-port-add');
    if (portAdd) portAdd.addEventListener('click', () => {
        const nextVid = Math.max(...(_data.port_vlans.map(v => v.vid)), 0) + 1;
        _data.port_vlans.push({ vid: nextVid, lan1: 'off', lan2: 'off', lan3: 'off', wan: 'off' });
        renderPage(el);
    });

    // Add Tag VLAN
    const tagAdd = el.querySelector('#vlan-tag-add');
    if (tagAdd) tagAdd.addEventListener('click', () => {
        const nextVid = Math.max(...(_data.tag_vlans.map(v => v.vid)), 100) + 1;
        _data.tag_vlans.push({ vid: nextVid, name: '', lan1: 'off', lan2: 'off', lan3: 'off', wan: 'off' });
        renderPage(el);
    });

    // Save
    const saveBtn = el.querySelector('#vlan-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveAndApply);
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#vlan-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.config', 'vlan_save', {
            port_vlans: _data.port_vlans,
            tag_vlans: _data.tag_vlans,
        });
        toast.success('VLAN configuration saved and applied');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save & Apply';
}

function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function cleanup() {
    _container = null;
    _data = null;
}

export function init() {
    _container = document.querySelector('#page-content');
    if (_container) bindEvents(_container);
}
