/* ═══════════════════════════════════════════════════════════════
   BWR_OS — WiFi Settings Page (Network > WiFi)
   Card-based SSID list with edit/delete/add/toggle.
   Matches UI_EN spec: display SSIDs + basic params, edit via modal.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;
let _scanning = false;

/* ── Mock Data (DEV_MODE) ───────────────────────────────────── */
function getMockData() {
    return {
        radios: [
            {
                name: 'radio0',
                band: '2.4GHz',
                channel: 6,
                txpower: 20,
                htmode: 'HT40',
                hwmode: '11g',
                disabled: false,
            }
        ],
        interfaces: [
            {
                name: 'default_radio0',
                radio: 'radio0',
                ssid: 'BWR352_82FF',
                mode: 'ap',
                encryption: 'psk2',
                key: 'changeme123',
                hidden: false,
                isolate: false,
                disabled: false,
                band: '2.4GHz',
                bssid: '20:97:27:64:82:FF',
                clients: 3,
                signal: 0,
            },
            {
                name: 'guest_radio0',
                radio: 'radio0',
                ssid: 'BWR352_Guest',
                mode: 'ap',
                encryption: 'psk2',
                key: 'guestpass',
                hidden: false,
                isolate: true,
                disabled: true,
                band: '2.4GHz',
                bssid: '20:97:27:64:82:FE',
                clients: 0,
                signal: 0,
            }
        ],
        scan_results: []
    };
}

/* ── Data Fetching ──────────────────────────────────────────── */
async function fetchData() {
    try {
        _data = await api.call('bwr.config', 'wifi_status');
    } catch (e) {
        console.warn('[WiFi] Using mock data:', e);
        _data = getMockData();
    }
    return _data;
}

/* ── Encryption Display Helpers ─────────────────────────────── */
function encryptionLabel(enc) {
    const map = {
        'none': 'None (Open)',
        'psk': 'WPA-PSK',
        'psk2': 'WPA2-PSK (CCMP)',
        'psk-mixed': 'WPA/WPA2-PSK Mixed',
        'sae': 'WPA3-SAE',
        'sae-mixed': 'WPA2/WPA3 Mixed',
        'wep-open': 'WEP Open',
        'wep-shared': 'WEP Shared',
    };
    return map[enc] || enc || 'Unknown';
}

function modeLabel(mode) {
    const map = { 'ap': 'Access Point', 'sta': 'Station (Client)', 'adhoc': 'Ad-Hoc', 'monitor': 'Monitor' };
    return map[mode] || mode;
}

/* ── Render SSIDs Card List ─────────────────────────────────── */
function renderSSIDList(interfaces) {
    if (!interfaces || interfaces.length === 0) {
        return `<div class="card" style="text-align:center;color:var(--c-text-muted);padding:var(--sp-2xl)">
            ${icons.get('wifi', 32)}
            <p style="margin-top:var(--sp-md)">No wireless interfaces configured</p>
        </div>`;
    }

    return interfaces.map((iface, idx) => {
        const statusColor = iface.disabled ? 'var(--c-text-muted)' : 'var(--c-success)';
        const statusText = iface.disabled ? 'Disabled' : 'Running';
        const toggleLabel = iface.disabled ? 'off' : 'on';

        return `
        <div class="card wifi-ssid-card" data-iface="${iface.name}" style="margin-bottom:var(--sp-md)">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:var(--sp-md)">
                <!-- SSID Name & Index -->
                <div style="display:flex;align-items:center;gap:var(--sp-md);min-width:180px">
                    <span class="badge" style="background:var(--c-primary);color:white;font-size:12px;padding:2px 8px;border-radius:var(--r-sm)">${idx + 1}</span>
                    <div>
                        <div style="font-weight:600;font-size:15px;color:var(--c-text)">${escapeHtml(iface.ssid)}</div>
                        <div style="font-size:12px;color:var(--c-text-muted)">${iface.band || '2.4GHz'}</div>
                    </div>
                </div>

                <!-- Status -->
                <div style="min-width:100px">
                    <div style="font-size:11px;color:var(--c-text-muted);margin-bottom:2px">Status</div>
                    <span style="color:${statusColor};font-size:13px;font-weight:500">${statusText}</span>
                    ${!iface.disabled ? `<span style="font-size:12px;color:var(--c-text-muted);margin-left:4px">Signal: ${iface.signal || 0}%</span>` : ''}
                </div>

                <!-- Mode & BSSID -->
                <div style="min-width:140px">
                    <div style="font-size:11px;color:var(--c-text-muted);margin-bottom:2px">Mode</div>
                    <div style="font-size:13px">${modeLabel(iface.mode)}</div>
                    <div style="font-size:11px;color:var(--c-text-muted)">BSSID: ${iface.bssid || 'N/A'}</div>
                </div>

                <!-- Clients -->
                <div style="min-width:70px">
                    <div style="font-size:11px;color:var(--c-text-muted);margin-bottom:2px">Clients</div>
                    <div style="font-size:13px;font-weight:500">${iface.clients || 0}</div>
                </div>

                <!-- Encryption -->
                <div style="min-width:140px">
                    <div style="font-size:11px;color:var(--c-text-muted);margin-bottom:2px">Encryption</div>
                    <div style="font-size:13px">${encryptionLabel(iface.encryption)}</div>
                </div>

                <!-- Actions -->
                <div style="display:flex;align-items:center;gap:var(--sp-sm)">
                    <button class="btn btn-sm btn-ghost wifi-edit-btn" data-iface="${iface.name}" title="Edit">
                        ${icons.get('edit', 14)} Edit
                    </button>
                    <button class="btn btn-sm btn-ghost wifi-delete-btn" data-iface="${iface.name}" title="Delete" style="color:var(--c-danger)">
                        Delete
                    </button>
                    <label class="toggle" title="${toggleLabel}">
                        <input type="checkbox" class="wifi-toggle" data-iface="${iface.name}" ${!iface.disabled ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
            </div>
        </div>`;
    }).join('');
}

/* ── Render Edit Modal ──────────────────────────────────────── */
function renderEditModal(iface) {
    const isNew = !iface;
    const title = isNew ? 'Add Wireless Interface' : `Edit: ${escapeHtml(iface.ssid)}`;
    const data = iface || {
        name: '', radio: 'radio0', ssid: '', mode: 'ap',
        encryption: 'psk2', key: '', hidden: false, isolate: false
    };

    const encOptions = [
        ['none', 'None (Open)'],
        ['psk', 'WPA-PSK'],
        ['psk2', 'WPA2-PSK'],
        ['psk-mixed', 'WPA/WPA2 Mixed'],
        ['sae', 'WPA3-SAE'],
        ['sae-mixed', 'WPA2/WPA3 Mixed'],
    ];

    const modeOptions = [
        ['ap', 'Access Point'],
        ['sta', 'Station (Client)'],
    ];

    const needsKey = data.encryption && data.encryption !== 'none';

    return `
    <div class="modal-overlay wifi-modal-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:500;display:flex;align-items:center;justify-content:center">
        <div class="card" style="width:520px;max-width:90vw;max-height:85vh;overflow-y:auto;margin:0">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
                <h3 style="margin:0;font-size:16px">${title}</h3>
                <button class="btn btn-sm btn-ghost wifi-modal-close" style="padding:4px">${icons.get('close', 18)}</button>
            </div>

            <div class="form-group">
                <label class="form-label">SSID (Network Name)</label>
                <input type="text" class="form-input" id="wifi-edit-ssid" value="${escapeHtml(data.ssid)}" placeholder="Enter network name" maxlength="32">
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
                <div class="form-group">
                    <label class="form-label">Mode</label>
                    <select class="form-input" id="wifi-edit-mode">
                        ${modeOptions.map(([v, l]) => `<option value="${v}" ${data.mode === v ? 'selected' : ''}>${l}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Radio</label>
                    <select class="form-input" id="wifi-edit-radio">
                        ${(_data.radios || []).map(r => `<option value="${r.name}" ${data.radio === r.name ? 'selected' : ''}>${r.name} (${r.band})</option>`).join('')}
                    </select>
                </div>
            </div>

            <div class="form-group">
                <label class="form-label">Encryption</label>
                <select class="form-input" id="wifi-edit-encryption">
                    ${encOptions.map(([v, l]) => `<option value="${v}" ${data.encryption === v ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
            </div>

            <div class="form-group" id="wifi-edit-key-group" style="${needsKey ? '' : 'display:none'}">
                <label class="form-label">Password</label>
                <div style="position:relative">
                    <input type="password" class="form-input" id="wifi-edit-key" value="${escapeHtml(data.key || '')}" placeholder="Minimum 8 characters" minlength="8">
                    <button type="button" class="btn btn-sm btn-ghost wifi-toggle-pw" style="position:absolute;right:4px;top:50%;transform:translateY(-50%);padding:4px 8px">
                        ${icons.get('eye', 14)}
                    </button>
                </div>
            </div>

            <div style="display:flex;gap:var(--sp-xl);margin-top:var(--sp-sm)">
                <label style="display:flex;align-items:center;gap:var(--sp-sm);font-size:13px;cursor:pointer">
                    <input type="checkbox" id="wifi-edit-hidden" ${data.hidden ? 'checked' : ''}> Hidden SSID
                </label>
                <label style="display:flex;align-items:center;gap:var(--sp-sm);font-size:13px;cursor:pointer">
                    <input type="checkbox" id="wifi-edit-isolate" ${data.isolate ? 'checked' : ''}> Client Isolation
                </label>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-xl);padding-top:var(--sp-lg);border-top:1px solid var(--c-border)">
                <button class="btn btn-ghost wifi-modal-close">Cancel</button>
                <button class="btn btn-primary wifi-modal-save" data-iface="${data.name || ''}" data-new="${isNew}">
                    ${isNew ? 'Add' : 'Save Changes'}
                </button>
            </div>
        </div>
    </div>`;
}

/* ── Scan Results Modal ─────────────────────────────────────── */
function renderScanModal(results) {
    const rows = (results || []).map(r => `
        <tr>
            <td style="font-weight:500">${escapeHtml(r.ssid || '(Hidden)')}</td>
            <td>${r.bssid}</td>
            <td>${r.channel}</td>
            <td>
                <div style="display:flex;align-items:center;gap:4px">
                    ${icons.get('signal', 14)}
                    <span>${r.signal} dBm</span>
                </div>
            </td>
            <td>${r.encryption || 'Open'}</td>
        </tr>
    `).join('');

    return `
    <div class="modal-overlay wifi-scan-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:500;display:flex;align-items:center;justify-content:center">
        <div class="card" style="width:650px;max-width:90vw;max-height:80vh;overflow-y:auto;margin:0">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
                <h3 style="margin:0;font-size:16px">WiFi Scan Results (2.4GHz)</h3>
                <button class="btn btn-sm btn-ghost wifi-scan-close">${icons.get('close', 18)}</button>
            </div>
            ${results && results.length > 0 ? `
                <table class="table">
                    <thead><tr><th>SSID</th><th>BSSID</th><th>Ch</th><th>Signal</th><th>Encryption</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            ` : '<p style="text-align:center;color:var(--c-text-muted);padding:var(--sp-xl)">No networks found</p>'}
            <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-lg)">
                <button class="btn btn-ghost wifi-scan-close">Close</button>
            </div>
        </div>
    </div>`;
}

/* ── Main Render ────────────────────────────────────────────── */
export async function render() {
    await fetchData();

    const html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('wifi', 22)} WiFi Settings</h1>
        <p class="page-subtitle">Manage wireless interfaces, security, and scan for nearby networks</p>
    </div>

    <!-- Radio Info -->
    ${(_data.radios || []).map(r => `
        <div class="card" style="margin-bottom:var(--sp-md);padding:var(--sp-md) var(--sp-lg)">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:var(--sp-sm)">
                <div style="display:flex;align-items:center;gap:var(--sp-md)">
                    ${icons.get('wifi', 18)}
                    <span style="font-weight:600">${r.name}</span>
                    <span class="badge" style="background:var(--c-bg);font-size:11px">${r.band}</span>
                </div>
                <div style="display:flex;gap:var(--sp-lg);font-size:13px;color:var(--c-text-secondary)">
                    <span>Channel: <strong>${r.channel}</strong></span>
                    <span>TX Power: <strong>${r.txpower} dBm</strong></span>
                    <span>Mode: <strong>${r.htmode}</strong></span>
                </div>
            </div>
        </div>
    `).join('')}

    <!-- SSIDs Section -->
    <div style="display:flex;align-items:center;justify-content:space-between;margin:var(--sp-lg) 0 var(--sp-md)">
        <h3 style="margin:0;font-size:14px;font-weight:600;color:var(--c-text-secondary)">SSIDs</h3>
    </div>
    <div id="wifi-ssid-list">
        ${renderSSIDList(_data.interfaces)}
    </div>

    <!-- Action Buttons -->
    <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-lg)">
        <button class="btn btn-ghost" id="wifi-scan-btn">
            ${icons.get('search', 14)} Scan 2.4GHz
        </button>
        <button class="btn btn-ghost" id="wifi-add-btn">
            ${icons.get('add', 14)} Add
        </button>
        <button class="btn btn-primary" id="wifi-save-btn">
            Save & Apply
        </button>
    </div>

    <!-- Modal Container -->
    <div id="wifi-modal-container"></div>
    `;

    
    
    
    return html;
}

/* ── Event Binding ──────────────────────────────────────────── */
function bindEvents(el) {
    _container = document.querySelector("#page-content");

    // Edit buttons
    el.addEventListener('click', e => {
        const editBtn = e.target.closest('.wifi-edit-btn');
        if (editBtn) {
            const ifaceName = editBtn.dataset.iface;
            const iface = _data.interfaces.find(i => i.name === ifaceName);
            if (iface) openEditModal(iface);
        }
    });

    // Delete buttons
    el.addEventListener('click', e => {
        const delBtn = e.target.closest('.wifi-delete-btn');
        if (delBtn) {
            const ifaceName = delBtn.dataset.iface;
            if (confirm(`Delete wireless interface "${ifaceName}"?`)) {
                deleteInterface(ifaceName);
            }
        }
    });

    // Toggle switches
    el.addEventListener('change', e => {
        if (e.target.classList.contains('wifi-toggle')) {
            const ifaceName = e.target.dataset.iface;
            const enabled = e.target.checked;
            toggleInterface(ifaceName, enabled);
        }
    });

    // Add button
    const addBtn = el.querySelector('#wifi-add-btn');
    if (addBtn) addBtn.addEventListener('click', () => openEditModal(null));

    // Scan button
    const scanBtn = el.querySelector('#wifi-scan-btn');
    if (scanBtn) scanBtn.addEventListener('click', startScan);

    // Save & Apply
    const saveBtn = el.querySelector('#wifi-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveAndApply);
}

/* ── Modal Handlers ─────────────────────────────────────────── */
function openEditModal(iface) {
    const container = _container.querySelector('#wifi-modal-container');
    container.innerHTML = renderEditModal(iface);

    // Encryption change → show/hide key field
    const encSelect = container.querySelector('#wifi-edit-encryption');
    const keyGroup = container.querySelector('#wifi-edit-key-group');
    encSelect.addEventListener('change', () => {
        keyGroup.style.display = encSelect.value === 'none' ? 'none' : '';
    });

    // Toggle password visibility
    const togglePw = container.querySelector('.wifi-toggle-pw');
    if (togglePw) {
        togglePw.addEventListener('click', () => {
            const input = container.querySelector('#wifi-edit-key');
            input.type = input.type === 'password' ? 'text' : 'password';
        });
    }

    // Close
    container.querySelectorAll('.wifi-modal-close').forEach(btn => {
        btn.addEventListener('click', () => { container.innerHTML = ''; });
    });

    // Save
    const saveBtn = container.querySelector('.wifi-modal-save');
    saveBtn.addEventListener('click', () => saveModalData(saveBtn.dataset.iface, saveBtn.dataset.new === 'true'));
}

function saveModalData(ifaceName, isNew) {
    const container = _container.querySelector('#wifi-modal-container');
    const ssid = container.querySelector('#wifi-edit-ssid').value.trim();
    const mode = container.querySelector('#wifi-edit-mode').value;
    const radio = container.querySelector('#wifi-edit-radio').value;
    const encryption = container.querySelector('#wifi-edit-encryption').value;
    const key = container.querySelector('#wifi-edit-key').value;
    const hidden = container.querySelector('#wifi-edit-hidden').checked;
    const isolate = container.querySelector('#wifi-edit-isolate').checked;

    // Validate
    if (!ssid) { toast.error('SSID is required'); return; }
    if (encryption !== 'none' && key.length < 8) { toast.error('Password must be at least 8 characters'); return; }

    const config = { ssid, mode, radio, encryption, key, hidden, isolate };

    if (isNew) {
        // Add to local data
        _data.interfaces.push({
            name: 'new_' + Date.now(),
            ...config,
            disabled: false,
            band: '2.4GHz',
            bssid: '',
            clients: 0,
            signal: 0,
        });
    } else {
        // Update existing
        const iface = _data.interfaces.find(i => i.name === ifaceName);
        if (iface) Object.assign(iface, config);
    }

    // Re-render list
    const list = _container.querySelector('#wifi-ssid-list');
    list.innerHTML = renderSSIDList(_data.interfaces);
    container.innerHTML = '';
    toast.success(isNew ? 'Interface added (Save & Apply to commit)' : 'Changes saved locally (Save & Apply to commit)');
}

/* ── Actions ────────────────────────────────────────────────── */
async function toggleInterface(ifaceName, enabled) {
    const iface = _data.interfaces.find(i => i.name === ifaceName);
    if (iface) iface.disabled = !enabled;
    toast.info(`${ifaceName} ${enabled ? 'enabled' : 'disabled'} (Save & Apply to commit)`);
}

async function deleteInterface(ifaceName) {
    _data.interfaces = _data.interfaces.filter(i => i.name !== ifaceName);
    const list = _container.querySelector('#wifi-ssid-list');
    list.innerHTML = renderSSIDList(_data.interfaces);
    toast.info('Interface removed (Save & Apply to commit)');
}

async function startScan() {
    const scanBtn = _container.querySelector('#wifi-scan-btn');
    if (_scanning) return;
    _scanning = true;
    scanBtn.disabled = true;
    scanBtn.innerHTML = `${icons.get('loading', 14)} Scanning...`;

    let results = [];
    try {
        const resp = await api.call('bwr.config', 'wifi_scan', { radio: 'radio0' });
        results = resp.results || [];
    } catch (e) {
        // Mock scan results for dev
        results = [
            { ssid: 'Neighbor_WiFi', bssid: 'AA:BB:CC:DD:EE:01', channel: 1, signal: -45, encryption: 'WPA2-PSK' },
            { ssid: 'CoffeeShop_5G', bssid: 'AA:BB:CC:DD:EE:02', channel: 11, signal: -72, encryption: 'WPA2-PSK' },
            { ssid: '', bssid: 'AA:BB:CC:DD:EE:03', channel: 6, signal: -80, encryption: 'WPA2-PSK' },
        ];
    }

    _scanning = false;
    scanBtn.disabled = false;
    scanBtn.innerHTML = `${icons.get('search', 14)} Scan 2.4GHz`;

    const container = _container.querySelector('#wifi-modal-container');
    container.innerHTML = renderScanModal(results);
    container.querySelectorAll('.wifi-scan-close').forEach(btn => {
        btn.addEventListener('click', () => { container.innerHTML = ''; });
    });
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#wifi-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.config', 'wifi_save', {
            interfaces: _data.interfaces.map(i => ({
                name: i.name,
                radio: i.radio,
                ssid: i.ssid,
                mode: i.mode,
                encryption: i.encryption,
                key: i.key,
                hidden: i.hidden,
                isolate: i.isolate,
                disabled: i.disabled,
            }))
        });
        toast.success('WiFi configuration saved and applied');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save & Apply';
}

/* ── Helpers ─────────────────────────────────────────────────── */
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
