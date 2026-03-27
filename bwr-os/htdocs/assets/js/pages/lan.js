/* ═══════════════════════════════════════════════════════════════
   BWR_OS — LAN Settings Page (Interface > LAN)
   Enable/disable LAN, configure interfaces, add addresses.
   Card-style list matching UI_EN spec.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;

/* ── Mock Data ──────────────────────────────────────────────── */
function getMockData() {
    return {
        interfaces: [
            {
                name: 'lan',
                enabled: true,
                type: 'bridge',
                proto: 'static',
                device: 'br-lan',
                ipaddr: '192.168.1.1',
                netmask: '255.255.255.0',
                ip6addr: '',
                mac: '20:97:27:64:82:FD',
                uptime: 173597,
                tx_bytes: 665034752,
                rx_bytes: 193880064,
            },
            {
                name: 'lan1',
                enabled: false,
                type: 'wired',
                proto: 'static',
                device: '',
                ipaddr: '192.168.2.1',
                netmask: '255.255.255.0',
                ip6addr: '',
                mac: '',
                uptime: 0,
                tx_bytes: 0,
                rx_bytes: 0,
            }
        ]
    };
}

async function fetchData() {
    try {
        _data = await api.call('bwr.config', 'lan_status');
    } catch (e) {
        _data = getMockData();
    }
    return _data;
}

/* ── Helpers ─────────────────────────────────────────────────── */
function formatUptime(seconds) {
    if (!seconds || seconds <= 0) return '-';
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    let parts = [];
    if (d) parts.push(d + 'd');
    if (h) parts.push(h + 'h');
    if (m) parts.push(m + 'm');
    if (s || parts.length === 0) parts.push(s + 's');
    return parts.join(' ');
}

function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(2) + ' GB';
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + ' MB';
    if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return bytes + ' B';
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ── Render Interface Cards ─────────────────────────────────── */
function renderInterfaceCards(interfaces) {
    if (!interfaces || interfaces.length === 0) {
        return `<div class="card" style="text-align:center;color:var(--c-text-muted);padding:var(--sp-2xl)">
            <p>No LAN interfaces configured</p>
        </div>`;
    }

    return interfaces.map((iface, idx) => {
        const statusColor = iface.enabled ? 'var(--c-success)' : 'var(--c-text-muted)';
        const statusText = iface.enabled ? 'Running' : 'Disabled';

        return `
        <div class="card" style="margin-bottom:var(--sp-md)">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:var(--sp-md)">
                <!-- Name & Status -->
                <div style="display:flex;align-items:center;gap:var(--sp-md);min-width:200px">
                    <span class="badge" style="background:var(--c-primary);color:white;font-size:12px;padding:2px 10px;border-radius:var(--r-sm)">${idx + 1}</span>
                    <div>
                        <div style="font-weight:600;font-size:15px;color:var(--c-text)">${iface.name}</div>
                        <div style="font-size:12px;color:var(--c-text-muted)">
                            Status: <span style="color:${statusColor};font-weight:500">${statusText}</span>
                            <br>Type: ${iface.type || 'Wired'}
                            <br>Device: ${iface.device || '-'}
                        </div>
                    </div>
                </div>

                <!-- IP & Protocol -->
                <div style="min-width:180px">
                    <div style="font-size:11px;color:var(--c-text-muted);margin-bottom:4px">IP Address</div>
                    <div style="font-family:var(--ff-mono);font-size:13px">
                        ${iface.ipaddr ? iface.ipaddr + '/' + netmaskToCIDR(iface.netmask) : '-'}
                        ${iface.ipaddr ? `<span style="cursor:pointer;margin-left:4px;color:var(--c-text-muted)" title="Copy">${icons.get('copy', 12)}</span>` : ''}
                    </div>
                    <div style="font-size:12px;color:var(--c-text-muted);margin-top:2px">
                        Protocol: ${iface.proto}
                    </div>
                    ${iface.mac ? `<div style="font-size:12px;color:var(--c-text-muted)">MAC: ${iface.mac}</div>` : ''}
                </div>

                <!-- Traffic -->
                <div style="min-width:140px">
                    <div style="font-size:11px;color:var(--c-text-muted);margin-bottom:4px">Uptime</div>
                    <div style="font-size:13px">${formatUptime(iface.uptime)}</div>
                    <div style="font-size:12px;color:var(--c-text-muted);margin-top:2px">
                        TX: ${formatBytes(iface.tx_bytes)}
                    </div>
                    <div style="font-size:12px;color:var(--c-text-muted)">
                        RX: ${formatBytes(iface.rx_bytes)}
                    </div>
                </div>

                <!-- Actions -->
                <div style="display:flex;align-items:center;gap:var(--sp-sm)">
                    <label class="toggle">
                        <input type="checkbox" class="lan-toggle" data-index="${idx}" ${iface.enabled ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                    <button class="btn btn-sm btn-ghost lan-edit-btn" data-index="${idx}">
                        ${icons.get('edit', 14)} Edit
                    </button>
                    ${idx > 0 ? `<button class="btn btn-sm btn-ghost lan-delete-btn" data-index="${idx}" style="color:var(--c-danger)">Delete</button>` : ''}
                </div>
            </div>
        </div>`;
    }).join('');
}

/* ── Edit Modal ─────────────────────────────────────────────── */
function renderEditModal(iface, index) {
    const isNew = index === undefined;
    const data = iface || {
        name: 'lan' + (_data.interfaces.length),
        enabled: true,
        type: 'wired',
        proto: 'static',
        device: '',
        ipaddr: '192.168.' + (_data.interfaces.length + 1) + '.1',
        netmask: '255.255.255.0',
        ip6addr: '',
    };

    return `
    <div class="modal-overlay lan-modal-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:500;display:flex;align-items:center;justify-content:center">
        <div class="card" style="width:480px;max-width:90vw;max-height:85vh;overflow-y:auto;margin:0">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
                <h3 style="margin:0;font-size:16px">${isNew ? 'Add LAN Interface' : `Edit: ${escapeHtml(data.name)}`}</h3>
                <button class="btn btn-sm btn-ghost lan-modal-close">${icons.get('close', 18)}</button>
            </div>

            <div class="form-group">
                <label class="form-label">Interface Name</label>
                <input type="text" class="form-input" id="lan-edit-name" value="${escapeHtml(data.name)}" ${!isNew ? 'readonly style="background:var(--c-bg)"' : ''} placeholder="e.g. lan2">
            </div>

            <div class="form-group">
                <label class="form-label">Protocol</label>
                <select class="form-input" id="lan-edit-proto">
                    <option value="static" ${data.proto === 'static' ? 'selected' : ''}>Static Address</option>
                    <option value="dhcp" ${data.proto === 'dhcp' ? 'selected' : ''}>DHCP Client</option>
                </select>
            </div>

            <div id="lan-static-fields" style="${data.proto === 'static' ? '' : 'display:none'}">
                <div style="display:grid;grid-template-columns:2fr 1fr;gap:var(--sp-md)">
                    <div class="form-group">
                        <label class="form-label">IPv4 Address</label>
                        <input type="text" class="form-input" id="lan-edit-ipaddr" value="${escapeHtml(data.ipaddr)}" placeholder="192.168.1.1">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Netmask</label>
                        <select class="form-input" id="lan-edit-netmask">
                            <option value="255.255.255.0" ${data.netmask === '255.255.255.0' ? 'selected' : ''}>/24 (255.255.255.0)</option>
                            <option value="255.255.0.0" ${data.netmask === '255.255.0.0' ? 'selected' : ''}>/16 (255.255.0.0)</option>
                            <option value="255.255.255.128" ${data.netmask === '255.255.255.128' ? 'selected' : ''}>/25 (255.255.255.128)</option>
                            <option value="255.255.255.192" ${data.netmask === '255.255.255.192' ? 'selected' : ''}>/26 (255.255.255.192)</option>
                        </select>
                    </div>
                </div>

                <div class="form-group">
                    <label class="form-label">IPv6 Address (optional)</label>
                    <input type="text" class="form-input" id="lan-edit-ip6addr" value="${escapeHtml(data.ip6addr || '')}" placeholder="e.g. fd00::1/64">
                </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-xl);padding-top:var(--sp-lg);border-top:1px solid var(--c-border)">
                <button class="btn btn-ghost lan-modal-close">Cancel</button>
                <button class="btn btn-primary lan-modal-save" data-index="${isNew ? -1 : index}">
                    ${isNew ? 'Add Interface' : 'Save Changes'}
                </button>
            </div>
        </div>
    </div>`;
}

/* ── Main Render ────────────────────────────────────────────── */
export async function render() {
    await fetchData();

    const html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('ethernet', 22)} LAN Settings</h1>
        <p class="page-subtitle">Configure LAN interfaces, IP addresses, and bridge settings</p>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
        <h3 style="margin:0;font-size:14px;font-weight:600;color:var(--c-text-secondary)">LAN Interfaces</h3>
    </div>

    <div id="lan-interface-list">
        ${renderInterfaceCards(_data.interfaces)}
    </div>

    <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-lg)">
        <button class="btn btn-ghost" id="lan-add-btn">${icons.get('add', 14)} Add</button>
        <button class="btn btn-primary" id="lan-save-btn">Save & Apply</button>
    </div>

    <div id="lan-modal-container"></div>
    `;

    
    
    _container = document.querySelector("#page-content");
    
    return html;
}

function bindEvents(el) {
    // Toggle
    el.addEventListener('change', e => {
        if (e.target.classList.contains('lan-toggle')) {
            const idx = parseInt(e.target.dataset.index);
            _data.interfaces[idx].enabled = e.target.checked;
            toast.info(`${_data.interfaces[idx].name} ${e.target.checked ? 'enabled' : 'disabled'}`);
        }
    });

    // Edit
    el.addEventListener('click', e => {
        const editBtn = e.target.closest('.lan-edit-btn');
        if (editBtn) {
            const idx = parseInt(editBtn.dataset.index);
            openEditModal(_data.interfaces[idx], idx);
        }

        const delBtn = e.target.closest('.lan-delete-btn');
        if (delBtn) {
            const idx = parseInt(delBtn.dataset.index);
            const iface = _data.interfaces[idx];
            if (confirm(`Delete interface "${iface.name}"?`)) {
                _data.interfaces.splice(idx, 1);
                el.querySelector('#lan-interface-list').innerHTML = renderInterfaceCards(_data.interfaces);
                toast.info('Interface removed (Save & Apply to commit)');
            }
        }
    });

    // Add
    el.querySelector('#lan-add-btn').addEventListener('click', () => openEditModal(null));

    // Save
    el.querySelector('#lan-save-btn').addEventListener('click', saveAndApply);
}

function openEditModal(iface, index) {
    const container = _container.querySelector('#lan-modal-container');
    container.innerHTML = renderEditModal(iface, index);

    // Protocol change → show/hide static fields
    const protoSelect = container.querySelector('#lan-edit-proto');
    protoSelect.addEventListener('change', () => {
        container.querySelector('#lan-static-fields').style.display = protoSelect.value === 'static' ? '' : 'none';
    });

    // Close
    container.querySelectorAll('.lan-modal-close').forEach(btn => {
        btn.addEventListener('click', () => { container.innerHTML = ''; });
    });

    // Save
    container.querySelector('.lan-modal-save').addEventListener('click', () => {
        const name = container.querySelector('#lan-edit-name').value.trim();
        const proto = container.querySelector('#lan-edit-proto').value;
        const ipaddr = container.querySelector('#lan-edit-ipaddr').value.trim();
        const netmask = container.querySelector('#lan-edit-netmask').value;
        const ip6addr = container.querySelector('#lan-edit-ip6addr').value.trim();

        if (!name) { toast.error('Interface name is required'); return; }
        if (proto === 'static' && !ipaddr) { toast.error('IP address is required for static protocol'); return; }

        // Validate IP format
        if (proto === 'static' && !/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ipaddr)) {
            toast.error('Invalid IPv4 address format');
            return;
        }

        const idx = parseInt(container.querySelector('.lan-modal-save').dataset.index);
        const ifaceData = {
            name, proto, ipaddr, netmask, ip6addr,
            enabled: true,
            type: 'wired',
            device: '',
            mac: '',
            uptime: 0,
            tx_bytes: 0,
            rx_bytes: 0,
        };

        if (idx === -1) {
            _data.interfaces.push(ifaceData);
        } else {
            Object.assign(_data.interfaces[idx], { name, proto, ipaddr, netmask, ip6addr });
        }

        container.innerHTML = '';
        _container.querySelector('#lan-interface-list').innerHTML = renderInterfaceCards(_data.interfaces);
        toast.success(idx === -1 ? 'Interface added' : 'Changes saved locally');
    });
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#lan-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.config', 'lan_save', {
            interfaces: _data.interfaces.map(i => ({
                name: i.name,
                enabled: i.enabled,
                proto: i.proto,
                ipaddr: i.ipaddr,
                netmask: i.netmask,
                ip6addr: i.ip6addr,
            }))
        });
        toast.success('LAN configuration saved and applied');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save & Apply';
}

function netmaskToCIDR(mask) {
    if (!mask) return '24';
    const bits = mask.split('.').reduce((acc, octet) => acc + (parseInt(octet) >>> 0).toString(2).replace(/0/g, '').length, 0);
    return bits;
}

export function cleanup() {
    _container = null;
    _data = null;
}

export function init() {
    _container = document.querySelector('#page-content');
    if (_container) bindEvents(_container);
}
