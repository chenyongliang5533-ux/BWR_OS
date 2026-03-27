/* ═══════════════════════════════════════════════════════════════
   BWR_OS — OpenVPN Configuration Page (VPN > OpenVPN)
   
   Features per spec:
   - Upload multiple .ovpn files
   - List uploaded .ovpn files with view/delete
   - Enable/disable individual instances
   - Show tunnel status (Connected/Disconnected, TUN/TAP, IPs, RX/TX, uptime)
   - Export config
   
   Follows Teltonika RUT241 OpenVPN layout.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _instances = [];
let _editingName = null;

/* ── Format helpers ─────────────────────────────────────────── */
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

function statusBadge(status) {
    const map = {
        connected:    { cls: 'badge-success',  label: 'Connected' },
        disconnected: { cls: 'badge-default',  label: 'Disconnected' },
        stopped:      { cls: 'badge-default',  label: 'Stopped' },
        connecting:   { cls: 'badge-warning',  label: 'Connecting...' },
        error:        { cls: 'badge-danger',   label: 'Error' },
        reconnecting: { cls: 'badge-warning',  label: 'Reconnecting...' },
    };
    const s = (status || 'disconnected').toLowerCase();
    const info = map[s] || { cls: 'badge-default', label: status || 'Unknown' };
    return `<span class="vpn-badge ${info.cls}">${info.label}</span>`;
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ── Fetch instances ────────────────────────────────────────── */
async function loadInstances() {
    try {
        const result = await api.call('bwr.vpn', 'list', { vpn_type: 'openvpn' });
        return result?.instances || [];
    } catch (e) {
        // DEV_MODE mock data matching Teltonika screenshots
        return [
            {
                name: 'instance1',
                enabled: '1',
                status: 'connected',
                tun_tap: 'TUN',
                local_ip: '172.16.1.6',
                remote_ip: '172.16.1.5',
                rx_bytes: 4780,
                tx_bytes: 3163,
                uptime: 151,
                log_count: 106,
                config_file: '/etc/openvpn/instance1.ovpn',
            },
        ];
    }
}

/* ── Render instance row ────────────────────────────────────── */
function renderInstanceRow(inst, idx) {
    const name = inst.name || `instance${idx}`;
    const enabled = inst.enabled !== '0' && inst.enabled !== false;
    const status = inst.status || (enabled ? 'disconnected' : 'stopped');

    return `<tr class="vpn-instance-row" data-name="${escapeHtml(name)}">
        <td data-label="#">${idx + 1}</td>
        <td data-label="Name"><strong class="vpn-instance-name">${escapeHtml(name)}</strong></td>
        <td data-label="Status">
            ${statusBadge(status)}
            ${inst.tun_tap ? `<br><small class="text-muted">${escapeHtml(inst.tun_tap)}</small>` : ''}
        </td>
        <td data-label="Details">
            <div class="vpn-detail-stack">
                <span><strong>Local IP:</strong> ${escapeHtml(inst.local_ip || '-')}</span>
                <span><strong>Remote IP:</strong> ${escapeHtml(inst.remote_ip || '-')}</span>
                <span><strong>Logs:</strong> <a href="#/system-log" class="text-link">${inst.log_count || '0'}</a></span>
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
            <button class="btn btn-sm btn-icon ovpn-btn-export" data-name="${escapeHtml(name)}" title="Export .ovpn">
                ${icons.get('download', 16)}
            </button>
            <button class="btn btn-sm btn-icon ovpn-btn-edit" data-name="${escapeHtml(name)}" title="Edit">
                ${icons.get('edit', 16)}
            </button>
            <button class="btn btn-sm btn-icon btn-danger ovpn-btn-delete" data-name="${escapeHtml(name)}" title="Delete">
                ${icons.get('trash', 16)}
            </button>
            <label class="toggle-switch toggle-sm" title="${enabled ? 'Enabled' : 'Disabled'}">
                <input type="checkbox" class="ovpn-toggle-enable" data-name="${escapeHtml(name)}" ${enabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </td>
    </tr>`;
}

/* ── Render full page ───────────────────────────────────────── */
function renderPage() {
    const rows = _instances.length > 0
        ? _instances.map((inst, i) => renderInstanceRow(inst, i)).join('')
        : `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">
            No OpenVPN instances configured. Upload an .ovpn file below to get started.
          </td></tr>`;

    return `<div class="page-header">
        <h2>${icons.get('shield', 22)} OpenVPN</h2>
    </div>

    <div class="card">
        <div class="card-header">
            <h3>OpenVPN Instances</h3>
        </div>
        <div class="card-body" style="padding:0;">
            <div class="table-responsive">
                <table class="table vpn-table" id="ovpn-instance-table">
                    <thead>
                        <tr>
                            <th style="width:40px;">#</th>
                            <th>Name</th>
                            <th>Status</th>
                            <th>Details</th>
                            <th>Traffic</th>
                            <th>Uptime</th>
                            <th style="width:160px;">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="ovpn-instance-tbody">
                        ${rows}
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Upload .ovpn file -->
    <div class="card" id="ovpn-upload-section">
        <div class="card-header card-header-collapsible" id="ovpn-upload-toggle">
            <h3>${icons.get('plus', 16)} Upload OpenVPN Configuration</h3>
            <span class="collapse-icon">${icons.get('chevron-down', 16)}</span>
        </div>
        <div class="card-body" id="ovpn-upload-body" style="display:none;">
            <div class="ovpn-upload-zone" id="ovpn-drop-zone">
                <div class="ovpn-upload-icon">${icons.get('upload', 32)}</div>
                <p class="ovpn-upload-text">Drag &amp; drop .ovpn file here, or click to browse</p>
                <p class="ovpn-upload-hint">Accepts .ovpn and .conf files. Certificates can be embedded or referenced.</p>
                <input type="file" id="ovpn-file-input" accept=".ovpn,.conf" style="display:none;" multiple>
            </div>

            <div id="ovpn-upload-queue" style="display:none; margin-top:var(--sp-md);">
                <h4 style="font-size:13px;font-weight:600;margin-bottom:var(--sp-sm);">Files to upload:</h4>
                <div id="ovpn-file-list"></div>
                <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-md);">
                    <button class="btn" id="ovpn-upload-cancel">Cancel</button>
                    <button class="btn btn-primary" id="ovpn-upload-submit">${icons.get('upload', 14)} Upload &amp; Apply</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Edit modal -->
    <div class="modal-overlay" id="ovpn-edit-overlay" style="display:none;">
        <div class="modal vpn-edit-modal" style="max-width:700px;">
            <div class="modal-header">
                <h3 id="ovpn-edit-title">Edit Instance</h3>
                <button class="btn btn-sm btn-icon modal-close" id="ovpn-edit-close">${icons.get('x', 18)}</button>
            </div>
            <div class="modal-body" id="ovpn-edit-form-container"></div>
            <div class="modal-footer">
                <button class="btn" id="ovpn-edit-cancel">Cancel</button>
                <button class="btn btn-primary" id="ovpn-edit-save">${icons.get('save', 16)} Save &amp; Apply</button>
            </div>
        </div>
    </div>`;
}

/* ── Edit form ──────────────────────────────────────────────── */
function renderEditForm(inst) {
    const name = inst.name || '';
    const enabled = inst.enabled !== '0';

    return `<form id="ovpn-edit-form" class="vpn-edit-form">
        <input type="hidden" name="_name" value="${escapeHtml(name)}">

        <div class="form-separator"><h4>General</h4></div>

        <div class="form-row">
            <label class="form-label">Enable</label>
            <div class="form-field">
                <label class="toggle-switch">
                    <input type="checkbox" name="enabled" ${enabled ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            </div>
        </div>

        <div class="form-separator"><h4>Connection</h4></div>

        <div class="form-row">
            <label class="form-label">Protocol</label>
            <div class="form-field">
                <select class="form-input" name="proto">
                    <option value="udp" ${inst.proto === 'udp' ? 'selected' : ''}>UDP</option>
                    <option value="tcp" ${inst.proto === 'tcp' ? 'selected' : ''}>TCP</option>
                </select>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Port</label>
            <div class="form-field">
                <input type="number" class="form-input" name="port" value="${inst.port || '1194'}" placeholder="1194">
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Device Type</label>
            <div class="form-field">
                <select class="form-input" name="dev_type">
                    <option value="tun" ${inst.dev_type !== 'tap' ? 'selected' : ''}>TUN (Routed)</option>
                    <option value="tap" ${inst.dev_type === 'tap' ? 'selected' : ''}>TAP (Bridged)</option>
                </select>
                <div class="field-help">TUN for routed point-to-point, TAP for bridged Ethernet.</div>
            </div>
        </div>

        <div class="form-separator"><h4>Authentication</h4></div>

        <div class="form-row">
            <label class="form-label">Username</label>
            <div class="form-field">
                <input type="text" class="form-input" name="username" value="${escapeHtml(inst.username || '')}" placeholder="Leave empty if not required">
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Password</label>
            <div class="form-field">
                <input type="password" class="form-input" name="password" value="${escapeHtml(inst.password || '')}" placeholder="Leave empty if not required">
            </div>
        </div>

        <div class="form-separator"><h4>Advanced</h4></div>

        <div class="form-row">
            <label class="form-label">Custom Options</label>
            <div class="form-field">
                <textarea class="form-input" name="extra_options" rows="4" placeholder="Additional OpenVPN directives, one per line">${escapeHtml(inst.extra_options || '')}</textarea>
                <div class="field-help">These are appended to the .ovpn config. Use for options not covered above.</div>
            </div>
        </div>

        <div class="form-separator"><h4>Configuration File</h4></div>

        <div class="form-row">
            <label class="form-label">Current .ovpn</label>
            <div class="form-field">
                <div style="display:flex;align-items:center;gap:var(--sp-sm);">
                    <code style="font-size:12px;color:var(--c-text-muted);flex:1;">${escapeHtml(inst.config_file || '/etc/openvpn/' + name + '.ovpn')}</code>
                    <button type="button" class="btn btn-sm ovpn-view-config" data-name="${escapeHtml(name)}">View</button>
                </div>
            </div>
        </div>

        <div class="form-row">
            <label class="form-label">Replace Config</label>
            <div class="form-field">
                <input type="file" class="form-input" name="replace_config" accept=".ovpn,.conf" style="padding:4px;">
                <div class="field-help">Upload a new .ovpn file to replace the current configuration.</div>
            </div>
        </div>
    </form>`;
}

/* ── Config viewer modal content ────────────────────────────── */
function renderConfigViewer(name, content) {
    return `<div style="margin-bottom:var(--sp-md)">
        <strong style="font-size:13px;">${escapeHtml(name)}.ovpn</strong>
    </div>
    <pre class="ovpn-config-viewer">${escapeHtml(content)}</pre>`;
}

/* ── File queue item ────────────────────────────────────────── */
function renderFileItem(file, idx) {
    const sizeKB = (file.size / 1024).toFixed(1);
    return `<div class="ovpn-file-item" data-index="${idx}">
        <div class="ovpn-file-info">
            <span class="ovpn-file-name">${icons.get('file', 14)} ${escapeHtml(file.name)}</span>
            <span class="ovpn-file-size">${sizeKB} KB</span>
        </div>
        <button class="btn btn-sm btn-icon btn-danger ovpn-file-remove" data-index="${idx}" title="Remove">
            ${icons.get('x', 14)}
        </button>
    </div>`;
}

/* ── Actions ────────────────────────────────────────────────── */
let _pendingFiles = [];

async function uploadFiles() {
    if (_pendingFiles.length === 0) {
        toast.info('No files selected.');
        return;
    }

    const submitBtn = document.getElementById('ovpn-upload-submit');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Uploading...';
    }

    let successCount = 0;
    for (const file of _pendingFiles) {
        try {
            // Read file content as text
            const content = await readFileText(file);
            const name = file.name.replace(/\.(ovpn|conf)$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_');

            await api.call('bwr.vpn', 'add', {
                vpn_type: 'openvpn',
                name: name,
                config_content: content,
            });
            successCount++;
        } catch (e) {
            toast.error('Failed to upload ' + file.name + ': ' + (e.message || e));
        }
    }

    if (successCount > 0) {
        toast.success(successCount + ' configuration(s) uploaded successfully.');
    }

    _pendingFiles = [];
    clearUploadQueue();
    await refreshInstances();

    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Upload & Apply';
    }
}

function readFileText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
    });
}

function clearUploadQueue() {
    _pendingFiles = [];
    const queue = document.getElementById('ovpn-upload-queue');
    const list = document.getElementById('ovpn-file-list');
    const fileInput = document.getElementById('ovpn-file-input');
    if (queue) queue.style.display = 'none';
    if (list) list.innerHTML = '';
    if (fileInput) fileInput.value = '';
}

function updateFileQueue() {
    const queue = document.getElementById('ovpn-upload-queue');
    const list = document.getElementById('ovpn-file-list');
    if (!queue || !list) return;

    if (_pendingFiles.length === 0) {
        queue.style.display = 'none';
        return;
    }

    queue.style.display = '';
    list.innerHTML = _pendingFiles.map((f, i) => renderFileItem(f, i)).join('');

    // Bind remove buttons
    list.querySelectorAll('.ovpn-file-remove').forEach(btn => {
        btn.onclick = () => {
            _pendingFiles.splice(parseInt(btn.dataset.index), 1);
            updateFileQueue();
        };
    });
}

function handleFileDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    const zone = document.getElementById('ovpn-drop-zone');
    if (zone) zone.classList.remove('drag-over');

    const files = e.dataTransfer?.files || e.target?.files;
    if (!files) return;

    for (const file of files) {
        if (file.name.match(/\.(ovpn|conf)$/i)) {
            _pendingFiles.push(file);
        } else {
            toast.info('Skipped ' + file.name + ' — only .ovpn and .conf files are accepted.');
        }
    }
    updateFileQueue();
}

async function deleteInstance(name) {
    if (!confirm('Delete OpenVPN instance "' + name + '"? This will remove the configuration file.')) return;

    try {
        await api.call('bwr.vpn', 'delete', { vpn_type: 'openvpn', name: name });
        toast.success('Instance "' + name + '" deleted.');
        await refreshInstances();
    } catch (e) {
        toast.error('Failed to delete: ' + (e.message || e));
    }
}

async function toggleInstance(name, enabled) {
    try {
        await api.call('bwr.vpn', 'toggle', { vpn_type: 'openvpn', name: name, enabled: enabled ? '1' : '0' });
        toast.success('Instance "' + name + '" ' + (enabled ? 'enabled' : 'disabled') + '.');
        await refreshInstances();
    } catch (e) {
        toast.error('Failed to toggle: ' + (e.message || e));
    }
}

async function openEdit(name) {
    _editingName = name;
    const overlay = document.getElementById('ovpn-edit-overlay');
    const titleEl = document.getElementById('ovpn-edit-title');
    const container = document.getElementById('ovpn-edit-form-container');

    titleEl.textContent = 'Edit: ' + name;

    let inst = _instances.find(i => i.name === name);
    if (!inst) {
        try {
            inst = await api.call('bwr.vpn', 'get', { vpn_type: 'openvpn', name: name });
        } catch (e) {
            inst = { name: name };
        }
    }

    container.innerHTML = renderEditForm(inst);
    overlay.style.display = 'flex';

    // Bind view config button
    container.querySelectorAll('.ovpn-view-config').forEach(btn => {
        btn.onclick = async () => {
            try {
                const result = await api.call('bwr.vpn', 'get', { vpn_type: 'openvpn', name: btn.dataset.name });
                const content = result?.config_content || '# Could not read config file';
                container.innerHTML = renderConfigViewer(btn.dataset.name, content);
                // Add back button
                const backBtn = document.createElement('button');
                backBtn.className = 'btn';
                backBtn.textContent = 'Back to Edit';
                backBtn.style.marginTop = 'var(--sp-md)';
                backBtn.onclick = () => { container.innerHTML = renderEditForm(inst); };
                container.appendChild(backBtn);
            } catch (e) {
                toast.error('Failed to read config: ' + (e.message || e));
            }
        };
    });
}

function closeEdit() {
    _editingName = null;
    document.getElementById('ovpn-edit-overlay').style.display = 'none';
}

async function saveInstance() {
    const form = document.getElementById('ovpn-edit-form');
    if (!form) return;

    const name = form.querySelector('input[name="_name"]')?.value;
    const data = {};

    form.querySelectorAll('input, select, textarea').forEach(el => {
        if (!el.name || el.name.startsWith('_')) return;
        if (el.type === 'checkbox') {
            data[el.name] = el.checked ? '1' : '0';
        } else if (el.type === 'file') {
            // Handle file replacement separately
        } else {
            data[el.name] = el.value;
        }
    });

    // Handle config file replacement
    const fileInput = form.querySelector('input[name="replace_config"]');
    if (fileInput?.files?.length > 0) {
        try {
            data.config_content = await readFileText(fileInput.files[0]);
        } catch (e) {
            toast.error('Failed to read replacement file.');
            return;
        }
    }

    try {
        await api.call('bwr.vpn', 'set', {
            vpn_type: 'openvpn',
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

async function exportConfig(name) {
    try {
        const result = await api.call('bwr.vpn', 'get', { vpn_type: 'openvpn', name: name });
        const content = result?.config_content || '';
        if (!content) {
            toast.info('No configuration content available to export.');
            return;
        }

        // Download as file
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name + '.ovpn';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (e) {
        toast.error('Failed to export: ' + (e.message || e));
    }
}

/* ── Refresh ────────────────────────────────────────────────── */
async function refreshInstances() {
    _instances = await loadInstances();
    const tbody = document.getElementById('ovpn-instance-tbody');
    if (tbody) {
        tbody.innerHTML = _instances.length > 0
            ? _instances.map((inst, i) => renderInstanceRow(inst, i)).join('')
            : `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">
                No OpenVPN instances configured. Upload an .ovpn file below to get started.
              </td></tr>`;
        bindTableEvents();
    }
}

/* ── Event binding ──────────────────────────────────────────── */
function bindTableEvents() {
    if (!_container) return;

    _container.querySelectorAll('.ovpn-btn-edit').forEach(btn => {
        btn.onclick = () => openEdit(btn.dataset.name);
    });
    _container.querySelectorAll('.ovpn-btn-delete').forEach(btn => {
        btn.onclick = () => deleteInstance(btn.dataset.name);
    });
    _container.querySelectorAll('.ovpn-toggle-enable').forEach(cb => {
        cb.onchange = () => toggleInstance(cb.dataset.name, cb.checked);
    });
    _container.querySelectorAll('.ovpn-btn-export').forEach(btn => {
        btn.onclick = () => exportConfig(btn.dataset.name);
    });
}

function bindEvents() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Upload section collapse
    const uploadToggle = document.getElementById('ovpn-upload-toggle');
    const uploadBody = document.getElementById('ovpn-upload-body');
    if (uploadToggle && uploadBody) {
        uploadToggle.onclick = () => {
            const visible = uploadBody.style.display !== 'none';
            uploadBody.style.display = visible ? 'none' : '';
            uploadToggle.querySelector('.collapse-icon')?.classList.toggle('rotated', !visible);
        };
    }

    // Drag & drop zone
    const dropZone = document.getElementById('ovpn-drop-zone');
    const fileInput = document.getElementById('ovpn-file-input');

    if (dropZone) {
        dropZone.onclick = () => fileInput?.click();
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });
        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('drag-over');
        });
        dropZone.addEventListener('drop', handleFileDrop);
    }

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            handleFileDrop(e);
            fileInput.value = '';
        });
    }

    // Upload buttons
    const uploadSubmit = document.getElementById('ovpn-upload-submit');
    const uploadCancel = document.getElementById('ovpn-upload-cancel');
    if (uploadSubmit) uploadSubmit.onclick = uploadFiles;
    if (uploadCancel) uploadCancel.onclick = clearUploadQueue;

    // Edit modal
    const editClose = document.getElementById('ovpn-edit-close');
    const editCancel = document.getElementById('ovpn-edit-cancel');
    const editSave = document.getElementById('ovpn-edit-save');
    if (editClose) editClose.onclick = closeEdit;
    if (editCancel) editCancel.onclick = closeEdit;
    if (editSave) editSave.onclick = saveInstance;

    const overlay = document.getElementById('ovpn-edit-overlay');
    if (overlay) {
        overlay.onclick = (e) => { if (e.target === overlay) closeEdit(); };
    }

    // Table events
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
    _pendingFiles = [];
    _editingName = null;
}
