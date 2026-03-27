/* ═══════════════════════════════════════════════════════════════
   BWR_OS — WireGuard Configuration Page (VPN > WireGuard)
   
   Features:
   - Create/edit/delete WireGuard interfaces
   - Generate keypairs (private/public)
   - Multiple peers per interface
   - Status: endpoint, latest handshake, transfer, allowed IPs
   - Follows Teltonika-style instance list + config form
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _instances = [];
let _editingName = null;

/* ── Helpers ────────────────────────────────────────────────── */
function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0, val = +bytes;
    while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
    return val.toFixed(i > 0 ? 2 : 0) + ' ' + units[i];
}

function formatUptime(seconds) {
    if (!seconds || seconds <= 0) return '-';
    const s = +seconds;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
}

function timeAgo(ts) {
    if (!ts || ts === 0) return 'Never';
    const now = Math.floor(Date.now() / 1000);
    const diff = now - ts;
    if (diff < 60) return diff + 's ago';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    return Math.floor(diff / 86400) + 'd ago';
}

function statusBadge(status) {
    const map = {
        active:       { cls: 'badge-success', label: 'Active' },
        connected:    { cls: 'badge-success', label: 'Connected' },
        inactive:     { cls: 'badge-default', label: 'Inactive' },
        disabled:     { cls: 'badge-default', label: 'Disabled' },
        error:        { cls: 'badge-danger',  label: 'Error' },
    };
    const s = (status || 'inactive').toLowerCase();
    const info = map[s] || { cls: 'badge-default', label: status || 'Unknown' };
    return `<span class="vpn-badge ${info.cls}">${info.label}</span>`;
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function maskKey(key) {
    if (!key || key.length < 10) return key || '';
    return key.substring(0, 6) + '••••••' + key.substring(key.length - 4);
}

/* ── Load data ──────────────────────────────────────────────── */
async function loadInstances() {
    try {
        const result = await api.call('bwr.vpn', 'list', { vpn_type: 'wireguard' });
        return result?.instances || [];
    } catch (e) {
        // DEV_MODE mock
        return [
            {
                name: 'wg0',
                enabled: '1',
                status: 'active',
                listen_port: 51820,
                public_key: 'aB3dEfGhIjKlMnOpQrStUvWxYz1234567890abc=',
                local_ip: '10.0.0.1/24',
                rx_bytes: 154820,
                tx_bytes: 98432,
                uptime: 86420,
                peers: [
                    {
                        public_key: 'xY9zAbCdEfGhIjKlMnOpQrStUvWxYz0987654321=',
                        endpoint: '203.0.113.50:51820',
                        allowed_ips: '10.0.0.2/32',
                        latest_handshake: Math.floor(Date.now() / 1000) - 45,
                        rx_bytes: 154820,
                        tx_bytes: 98432,
                        preshared_key: false,
                    },
                    {
                        public_key: 'qW8eRtYuIoPaSdFgHjKlZxCvBnM1234567890xy=',
                        endpoint: '',
                        allowed_ips: '10.0.0.3/32, 192.168.10.0/24',
                        latest_handshake: 0,
                        rx_bytes: 0,
                        tx_bytes: 0,
                        preshared_key: true,
                    },
                ],
            },
        ];
    }
}

/* ── Render instance row ────────────────────────────────────── */
function renderInstanceRow(inst, idx) {
    const name = inst.name || `wg${idx}`;
    const enabled = inst.enabled !== '0' && inst.enabled !== false;
    const status = inst.status || (enabled ? 'inactive' : 'disabled');
    const peerCount = (inst.peers || []).length;

    return `<tr class="vpn-instance-row" data-name="${escapeHtml(name)}">
        <td data-label="#">${idx + 1}</td>
        <td data-label="Name"><strong class="vpn-instance-name">${escapeHtml(name)}</strong></td>
        <td data-label="Status">${statusBadge(status)}</td>
        <td data-label="Details">
            <div class="vpn-detail-stack">
                <span><strong>Listen Port:</strong> ${inst.listen_port || '-'}</span>
                <span><strong>Address:</strong> ${escapeHtml(inst.local_ip || '-')}</span>
                <span><strong>Public Key:</strong> <code style="font-size:11px;">${maskKey(inst.public_key)}</code></span>
                <span><strong>Peers:</strong> ${peerCount}</span>
            </div>
        </td>
        <td data-label="Traffic">
            <div class="vpn-detail-stack">
                <span><strong>RX:</strong> ${formatBytes(inst.rx_bytes)}</span>
                <span><strong>TX:</strong> ${formatBytes(inst.tx_bytes)}</span>
            </div>
        </td>
        <td data-label="Uptime">${formatUptime(inst.uptime)}</td>
        <td data-label="Actions" class="vpn-actions-cell">
            <button class="btn btn-sm btn-icon wg-btn-edit" data-name="${escapeHtml(name)}" title="Edit">
                ${icons.get('edit', 16)}
            </button>
            <button class="btn btn-sm btn-icon btn-danger wg-btn-delete" data-name="${escapeHtml(name)}" title="Delete">
                ${icons.get('trash', 16)}
            </button>
            <label class="toggle-switch toggle-sm" title="${enabled ? 'Enabled' : 'Disabled'}">
                <input type="checkbox" class="wg-toggle-enable" data-name="${escapeHtml(name)}" ${enabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </td>
    </tr>`;
}

/* ── Render peer row in edit form ───────────────────────────── */
function renderPeerForm(peer, idx) {
    return `<div class="wg-peer-card" data-peer-index="${idx}">
        <div class="wg-peer-header">
            <h4>Peer ${idx + 1}</h4>
            <button type="button" class="btn btn-sm btn-icon btn-danger wg-peer-remove" data-peer-index="${idx}" title="Remove peer">
                ${icons.get('trash', 14)}
            </button>
        </div>

        <div class="form-row">
            <label class="form-label">Public Key <span class="text-danger">*</span></label>
            <div class="form-field">
                <input type="text" class="form-input wg-peer-field" name="peer_${idx}_public_key"
                    value="${escapeHtml(peer.public_key || '')}" placeholder="Base64-encoded public key" required>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Preshared Key</label>
            <div class="form-field">
                <input type="password" class="form-input wg-peer-field" name="peer_${idx}_preshared_key"
                    value="${escapeHtml(peer.preshared_key_value || '')}" placeholder="Optional — adds extra layer of encryption">
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Endpoint</label>
            <div class="form-field">
                <input type="text" class="form-input wg-peer-field" name="peer_${idx}_endpoint"
                    value="${escapeHtml(peer.endpoint || '')}" placeholder="e.g. 203.0.113.50:51820">
                <div class="field-help">IP:port of the remote peer. Leave empty for incoming-only peers.</div>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Allowed IPs <span class="text-danger">*</span></label>
            <div class="form-field">
                <input type="text" class="form-input wg-peer-field" name="peer_${idx}_allowed_ips"
                    value="${escapeHtml(peer.allowed_ips || '')}" placeholder="e.g. 10.0.0.2/32, 192.168.1.0/24" required>
                <div class="field-help">Comma-separated list of IP ranges. Use 0.0.0.0/0 to route all traffic.</div>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Persistent Keepalive</label>
            <div class="form-field">
                <input type="number" class="form-input wg-peer-field" name="peer_${idx}_keepalive"
                    value="${peer.persistent_keepalive || ''}" placeholder="0 (disabled)" min="0" max="65535">
                <div class="field-help">Seconds between keepalive packets. Set 25 for peers behind NAT.</div>
            </div>
        </div>

        ${peer.latest_handshake ? `
        <div class="form-row">
            <label class="form-label">Last Handshake</label>
            <div class="form-field">
                <span style="font-size:13px;color:var(--c-text-muted);">${timeAgo(peer.latest_handshake)}</span>
            </div>
        </div>` : ''}

        ${(peer.rx_bytes || peer.tx_bytes) ? `
        <div class="form-row">
            <label class="form-label">Transfer</label>
            <div class="form-field">
                <span style="font-size:13px;color:var(--c-text-muted);">RX: ${formatBytes(peer.rx_bytes)} / TX: ${formatBytes(peer.tx_bytes)}</span>
            </div>
        </div>` : ''}
    </div>`;
}

/* ── Render edit form ───────────────────────────────────────── */
function renderEditForm(inst) {
    const name = inst.name || '';
    const peers = inst.peers || [];

    return `<form id="wg-edit-form" class="vpn-edit-form">
        <input type="hidden" name="_name" value="${escapeHtml(name)}">

        <div class="form-separator"><h4>Interface Settings</h4></div>

        <div class="form-row">
            <label class="form-label">Enable</label>
            <div class="form-field">
                <label class="toggle-switch">
                    <input type="checkbox" name="enabled" ${inst.enabled !== '0' ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Private Key <span class="text-danger">*</span></label>
            <div class="form-field">
                <div style="display:flex;gap:var(--sp-sm);">
                    <input type="password" class="form-input" name="private_key" id="wg-private-key"
                        value="${escapeHtml(inst.private_key || '')}" placeholder="Base64-encoded private key" required style="flex:1;">
                    <button type="button" class="btn btn-sm" id="wg-gen-keys" title="Generate keypair">
                        ${icons.get('refresh', 14)} Generate
                    </button>
                </div>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Public Key</label>
            <div class="form-field">
                <input type="text" class="form-input" id="wg-public-key" value="${escapeHtml(inst.public_key || '')}" readonly
                    style="background:var(--c-bg);color:var(--c-text-muted);font-family:'Courier New',monospace;font-size:12px;">
                <div class="field-help">Auto-derived from private key. Share this with peers.</div>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Listen Port <span class="text-danger">*</span></label>
            <div class="form-field">
                <input type="number" class="form-input" name="listen_port" value="${inst.listen_port || '51820'}" placeholder="51820" min="1" max="65535" required>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">IP Address <span class="text-danger">*</span></label>
            <div class="form-field">
                <input type="text" class="form-input" name="local_ip" value="${escapeHtml(inst.local_ip || '')}" placeholder="e.g. 10.0.0.1/24" required>
                <div class="field-help">The tunnel IP address for this device in CIDR notation.</div>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">MTU</label>
            <div class="form-field">
                <input type="number" class="form-input" name="mtu" value="${inst.mtu || ''}" placeholder="1420 (auto)" min="1280" max="1500">
                <div class="field-help">Leave empty for auto. Typical: 1420 for IPv4, 1400 for IPv6.</div>
            </div>
        </div>

        <div class="form-separator" style="display:flex;align-items:center;justify-content:space-between;">
            <h4 style="margin:0;">Peers</h4>
            <button type="button" class="btn btn-sm" id="wg-add-peer">${icons.get('plus', 14)} Add Peer</button>
        </div>

        <div id="wg-peers-container">
            ${peers.length > 0
                ? peers.map((p, i) => renderPeerForm(p, i)).join('')
                : '<p class="text-muted" style="font-size:13px;padding:var(--sp-md) 0;">No peers configured. Click "Add Peer" to add one.</p>'
            }
        </div>
    </form>`;
}

/* ── Render page ────────────────────────────────────────────── */
function renderPage() {
    const rows = _instances.length > 0
        ? _instances.map((inst, i) => renderInstanceRow(inst, i)).join('')
        : `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">
            No WireGuard interfaces configured. Click "Add" below to create one.
          </td></tr>`;

    return `<div class="page-header">
        <h2>${icons.get('shield', 22)} WireGuard</h2>
    </div>

    <div class="card">
        <div class="card-header">
            <h3>WireGuard Interfaces</h3>
        </div>
        <div class="card-body" style="padding:0;">
            <div class="table-responsive">
                <table class="table vpn-table" id="wg-instance-table">
                    <thead>
                        <tr>
                            <th style="width:40px;">#</th>
                            <th>Name</th>
                            <th>Status</th>
                            <th>Details</th>
                            <th>Traffic</th>
                            <th>Uptime</th>
                            <th style="width:140px;">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="wg-instance-tbody">
                        ${rows}
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Add new instance -->
    <div class="card" id="wg-add-section">
        <div class="card-header card-header-collapsible" id="wg-add-toggle">
            <h3>${icons.get('plus', 16)} Add New Interface</h3>
            <span class="collapse-icon">${icons.get('chevron-down', 16)}</span>
        </div>
        <div class="card-body" id="wg-add-body" style="display:none;">
            <div class="form-row">
                <label class="form-label">Interface name <span class="text-danger">*</span></label>
                <div class="form-field" style="display:flex;gap:var(--sp-sm);">
                    <input type="text" class="form-input" id="wg-new-name"
                        placeholder="e.g. wg0" style="flex:1;"
                        pattern="[a-zA-Z0-9_]+" title="Letters, numbers and underscore only">
                    <button class="btn btn-primary" id="wg-btn-add">Add</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Edit modal -->
    <div class="modal-overlay" id="wg-edit-overlay" style="display:none;">
        <div class="modal vpn-edit-modal" style="max-width:700px;max-height:90vh;">
            <div class="modal-header">
                <h3 id="wg-edit-title">Edit Interface</h3>
                <button class="btn btn-sm btn-icon modal-close" id="wg-edit-close">${icons.get('x', 18)}</button>
            </div>
            <div class="modal-body" id="wg-edit-form-container"></div>
            <div class="modal-footer">
                <button class="btn" id="wg-edit-cancel">Cancel</button>
                <button class="btn btn-primary" id="wg-edit-save">${icons.get('save', 16)} Save &amp; Apply</button>
            </div>
        </div>
    </div>`;
}

/* ── Actions ────────────────────────────────────────────────── */
async function addInstance() {
    const nameInput = document.getElementById('wg-new-name');
    const name = (nameInput?.value || '').trim();

    if (!name) { toast.info('Please enter an interface name.'); nameInput?.focus(); return; }
    if (!/^[a-zA-Z0-9_]+$/.test(name)) { toast.info('Name: letters, numbers and underscore only.'); nameInput?.focus(); return; }
    if (_instances.some(i => i.name === name)) { toast.info('An interface with this name already exists.'); nameInput?.focus(); return; }

    try {
        await api.call('bwr.vpn', 'add', { vpn_type: 'wireguard', name: name });
        toast.success('Interface "' + name + '" created.');
        nameInput.value = '';
        await refreshInstances();
        openEdit(name);
    } catch (e) {
        toast.error('Failed to create: ' + (e.message || e));
    }
}

async function deleteInstance(name) {
    if (!confirm('Delete WireGuard interface "' + name + '"? This cannot be undone.')) return;
    try {
        await api.call('bwr.vpn', 'delete', { vpn_type: 'wireguard', name: name });
        toast.success('Interface "' + name + '" deleted.');
        await refreshInstances();
    } catch (e) {
        toast.error('Failed to delete: ' + (e.message || e));
    }
}

async function toggleInstance(name, enabled) {
    try {
        await api.call('bwr.vpn', 'toggle', { vpn_type: 'wireguard', name: name, enabled: enabled ? '1' : '0' });
        toast.success('Interface "' + name + '" ' + (enabled ? 'enabled' : 'disabled') + '.');
        await refreshInstances();
    } catch (e) {
        toast.error('Failed to toggle: ' + (e.message || e));
    }
}

async function generateKeys() {
    try {
        const result = await api.call('bwr.vpn', 'wg_genkeys', {});
        if (result?.private_key && result?.public_key) {
            const privInput = document.getElementById('wg-private-key');
            const pubInput = document.getElementById('wg-public-key');
            if (privInput) privInput.value = result.private_key;
            if (pubInput) pubInput.value = result.public_key;
            toast.success('Keypair generated.');
        }
    } catch (e) {
        toast.error('Key generation failed. Is wireguard-tools installed?');
    }
}

async function openEdit(name) {
    _editingName = name;
    const overlay = document.getElementById('wg-edit-overlay');
    const titleEl = document.getElementById('wg-edit-title');
    const container = document.getElementById('wg-edit-form-container');

    titleEl.textContent = 'Edit: ' + name;

    let inst = _instances.find(i => i.name === name);
    // Fetch full config (including private key)
    try {
        const full = await api.call('bwr.vpn', 'get', { vpn_type: 'wireguard', name: name });
        if (full && !full.error) inst = { ...inst, ...full };
    } catch (e) { /* use list data */ }

    if (!inst) inst = { name: name };

    container.innerHTML = renderEditForm(inst);
    overlay.style.display = 'flex';
    bindEditFormEvents(container, inst);
}

function closeEdit() {
    _editingName = null;
    document.getElementById('wg-edit-overlay').style.display = 'none';
}

function bindEditFormEvents(container, inst) {
    // Generate keys button
    const genBtn = container.querySelector('#wg-gen-keys');
    if (genBtn) genBtn.onclick = generateKeys;

    // Add peer button
    const addPeerBtn = container.querySelector('#wg-add-peer');
    if (addPeerBtn) {
        addPeerBtn.onclick = () => {
            const peersContainer = container.querySelector('#wg-peers-container');
            if (!peersContainer) return;
            const nopeers = peersContainer.querySelector('.text-muted');
            if (nopeers) nopeers.remove();

            const idx = peersContainer.querySelectorAll('.wg-peer-card').length;
            const div = document.createElement('div');
            div.innerHTML = renderPeerForm({}, idx);
            peersContainer.appendChild(div.firstElementChild);
            bindPeerRemoveButtons(peersContainer);
        };
    }

    // Bind existing peer remove buttons
    bindPeerRemoveButtons(container);
}

function bindPeerRemoveButtons(container) {
    container.querySelectorAll('.wg-peer-remove').forEach(btn => {
        btn.onclick = () => {
            const card = btn.closest('.wg-peer-card');
            if (card) {
                card.remove();
                // Renumber remaining peers
                const cards = container.querySelectorAll('.wg-peer-card');
                cards.forEach((c, i) => {
                    c.querySelector('h4').textContent = 'Peer ' + (i + 1);
                });
            }
        };
    });
}

async function saveInstance() {
    const form = document.getElementById('wg-edit-form');
    if (!form) return;

    const name = form.querySelector('input[name="_name"]')?.value;
    const data = {};

    // Collect interface fields
    form.querySelectorAll('input[name], select[name], textarea[name]').forEach(el => {
        if (el.name.startsWith('_') || el.name.startsWith('peer_')) return;
        if (el.type === 'checkbox') {
            data[el.name] = el.checked ? '1' : '0';
        } else {
            data[el.name] = el.value;
        }
    });

    // Collect peers
    const peerCards = form.querySelectorAll('.wg-peer-card');
    const peers = [];
    peerCards.forEach((card, idx) => {
        const peer = {};
        card.querySelectorAll('.wg-peer-field').forEach(el => {
            // Extract field name without peer_ prefix
            const key = el.name.replace('peer_' + idx + '_', '');
            peer[key] = el.value;
        });
        if (peer.public_key) peers.push(peer);
    });
    data.peers = peers;

    // Validation
    if (!data.private_key) { toast.info('Private key is required.'); return; }
    if (!data.local_ip) { toast.info('IP address is required.'); return; }
    if (!data.listen_port) { toast.info('Listen port is required.'); return; }

    try {
        await api.call('bwr.vpn', 'set', {
            vpn_type: 'wireguard',
            name: name,
            config: data,
        });
        toast.success('Configuration saved. Applying changes...');
        closeEdit();
        await refreshInstances();
    } catch (e) {
        toast.error('Failed to save: ' + (e.message || e));
    }
}

/* ── Refresh ────────────────────────────────────────────────── */
async function refreshInstances() {
    _instances = await loadInstances();
    const tbody = document.getElementById('wg-instance-tbody');
    if (tbody) {
        tbody.innerHTML = _instances.length > 0
            ? _instances.map((inst, i) => renderInstanceRow(inst, i)).join('')
            : `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">
                No WireGuard interfaces configured. Click "Add" below to create one.
              </td></tr>`;
        bindTableEvents();
    }
}

/* ── Event binding ──────────────────────────────────────────── */
function bindTableEvents() {
    if (!_container) return;
    _container.querySelectorAll('.wg-btn-edit').forEach(btn => {
        btn.onclick = () => openEdit(btn.dataset.name);
    });
    _container.querySelectorAll('.wg-btn-delete').forEach(btn => {
        btn.onclick = () => deleteInstance(btn.dataset.name);
    });
    _container.querySelectorAll('.wg-toggle-enable').forEach(cb => {
        cb.onchange = () => toggleInstance(cb.dataset.name, cb.checked);
    });
}

function bindEvents() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Add section collapse
    const addToggle = document.getElementById('wg-add-toggle');
    const addBody = document.getElementById('wg-add-body');
    if (addToggle && addBody) {
        addToggle.onclick = () => {
            const visible = addBody.style.display !== 'none';
            addBody.style.display = visible ? 'none' : '';
            addToggle.querySelector('.collapse-icon')?.classList.toggle('rotated', !visible);
        };
    }

    // Add button
    const addBtn = document.getElementById('wg-btn-add');
    if (addBtn) addBtn.onclick = addInstance;

    const nameInput = document.getElementById('wg-new-name');
    if (nameInput) nameInput.onkeydown = (e) => { if (e.key === 'Enter') addInstance(); };

    // Edit modal
    const editClose = document.getElementById('wg-edit-close');
    const editCancel = document.getElementById('wg-edit-cancel');
    const editSave = document.getElementById('wg-edit-save');
    if (editClose) editClose.onclick = closeEdit;
    if (editCancel) editCancel.onclick = closeEdit;
    if (editSave) editSave.onclick = saveInstance;

    const overlay = document.getElementById('wg-edit-overlay');
    if (overlay) overlay.onclick = (e) => { if (e.target === overlay) closeEdit(); };

    bindTableEvents();
}

/* ── Page lifecycle ─────────────────────────────────────────── */
export async function render() {
    _instances = await loadInstances();
    return renderPage();
}

export function init() {
    bindEvents();
}

export function cleanup() {
    _container = null;
    _instances = [];
    _editingName = null;
}
