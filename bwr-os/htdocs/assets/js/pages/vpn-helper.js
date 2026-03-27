/**
 * vpn-helper.js — Shared VPN instance list component
 * Used by all VPN page modules (L2TP, IPsec, OpenVPN, WireGuard, GRE, etc.)
 *
 * Usage:
 *   import VpnHelper from './vpn-helper.js';
 *   const helper = VpnHelper({
 *     vpnType: 'l2tp',
 *     title: 'L2TP',
 *     maxInstances: 0,        // 0 = unlimited
 *     statusColumns: [...],   // column definitions for status table
 *     configFields: [...],    // field definitions for edit form
 *     onBeforeSave: (name, data) => data,  // optional transform
 *   });
 *   // In render():  return helper.renderPage(instances);
 *   // In init():    helper.bindEvents();
 */

import icons from '../components/icons.js';
import toast from '../components/toast.js';
import api from '../core/api.js';

/**
 * Format bytes to human-readable string
 */
function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let val = +bytes;
    while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
    return val.toFixed(i > 0 ? 2 : 0) + ' ' + units[i];
}

/**
 * Format uptime seconds to HHh MMm SSs
 */
function formatUptime(seconds) {
    if (!seconds || seconds <= 0) return '-';
    const s = +seconds;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
}

/**
 * Render a status badge
 */
function statusBadge(status) {
    const map = {
        connected:    { cls: 'badge-success',  label: 'Connected' },
        up:           { cls: 'badge-success',  label: 'Up' },
        running:      { cls: 'badge-success',  label: 'Running' },
        disconnected: { cls: 'badge-default',  label: 'Disconnected' },
        down:         { cls: 'badge-default',  label: 'Down' },
        stopped:      { cls: 'badge-default',  label: 'Stopped' },
        error:        { cls: 'badge-danger',   label: 'Error' },
        connecting:   { cls: 'badge-warning',  label: 'Connecting...' },
    };
    const s = (status || 'disconnected').toLowerCase();
    const info = map[s] || { cls: 'badge-default', label: status || 'Unknown' };
    return `<span class="vpn-badge ${info.cls}">${info.label}</span>`;
}

/**
 * Render a form field from field definition
 * Field definition: { key, label, type, options?, placeholder?, help?, required?, default?, depends? }
 */
function renderField(field, values) {
    const val = values[field.key] !== undefined ? values[field.key] : (field.default || '');
    const req = field.required ? ' required' : '';
    const ph = field.placeholder ? ` placeholder="${field.placeholder}"` : '';
    const depStyle = field.depends ? checkDepends(field.depends, values) ? '' : ' style="display:none"' : '';
    const depAttr = field.depends ? ` data-depends="${encodeURIComponent(JSON.stringify(field.depends))}"` : '';

    let input = '';
    switch (field.type) {
        case 'text':
        case 'number':
        case 'password':
            input = `<input type="${field.type}" class="form-input" name="${field.key}" value="${val}"${ph}${req}>`;
            break;
        case 'select':
            input = `<select class="form-input" name="${field.key}"${req}>
                ${(field.options || []).map(o => {
                    const optVal = typeof o === 'object' ? o.value : o;
                    const optLabel = typeof o === 'object' ? o.label : o;
                    const sel = String(val) === String(optVal) ? ' selected' : '';
                    return `<option value="${optVal}"${sel}>${optLabel}</option>`;
                }).join('')}
            </select>`;
            break;
        case 'checkbox':
            const checked = val === '1' || val === true || val === 'true' ? ' checked' : '';
            input = `<label class="toggle-switch">
                <input type="checkbox" name="${field.key}"${checked}>
                <span class="toggle-slider"></span>
            </label>`;
            break;
        case 'textarea':
            input = `<textarea class="form-input" name="${field.key}" rows="${field.rows || 4}"${ph}${req}>${val}</textarea>`;
            break;
        case 'file':
            input = `<input type="file" class="form-input" name="${field.key}" accept="${field.accept || ''}"${req}>`;
            break;
        case 'separator':
            return `<div class="form-separator"${depStyle}${depAttr}><h4>${field.label}</h4></div>`;
        default:
            input = `<input type="text" class="form-input" name="${field.key}" value="${val}"${ph}${req}>`;
    }

    const helpHtml = field.help ? `<div class="field-help">${field.help}</div>` : '';

    return `<div class="form-row"${depStyle}${depAttr}>
        <label class="form-label">${field.label}${field.required ? ' <span class="text-danger">*</span>' : ''}</label>
        <div class="form-field">${input}${helpHtml}</div>
    </div>`;
}

/**
 * Check if a dependency condition is met
 * depends: { field: 'mode', value: 'client' } or { field: 'mode', values: ['client','both'] }
 */
function checkDepends(depends, values) {
    if (!depends) return true;
    const fieldVal = String(values[depends.field] || '');
    if (depends.value !== undefined) return fieldVal === String(depends.value);
    if (depends.values) return depends.values.map(String).includes(fieldVal);
    if (depends.not !== undefined) return fieldVal !== String(depends.not);
    return true;
}

/**
 * Create a VPN helper instance
 */
export default function VpnHelper(config) {
    const {
        vpnType,
        title,
        maxInstances = 0,
        statusColumns = [],
        configFields = [],
        onBeforeSave = null,
        modes = null,          // e.g. [{value:'client',label:'Client'},{value:'server',label:'Server'}]
    } = config;

    let _container = null;
    let _instances = [];
    let _editingName = null;

    /**
     * Build the status table rows for a single instance
     */
    function renderInstanceRow(inst, idx) {
        const name = inst.name || inst['.name'] || `instance${idx}`;
        const enabled = inst.enabled !== '0' && inst.enabled !== false;
        const status = inst.status || (enabled ? 'disconnected' : 'stopped');
        const mode = inst.mode || inst.role || '';

        // Build detail cells from statusColumns
        let detailCells = statusColumns.map(col => {
            let val = '';
            if (col.render) {
                val = col.render(inst);
            } else if (col.key) {
                val = inst[col.key] || '-';
            }
            if (col.format === 'bytes') val = formatBytes(val);
            if (col.format === 'uptime') val = formatUptime(val);
            return `<td data-label="${col.label}">${val}</td>`;
        }).join('');

        return `<tr class="vpn-instance-row" data-name="${name}">
            <td data-label="#">${idx + 1}</td>
            <td data-label="Name"><strong class="vpn-instance-name">${name}</strong></td>
            <td data-label="Status">
                ${statusBadge(status)}
                ${mode ? `<br><small class="text-muted">${mode}</small>` : ''}
            </td>
            ${detailCells}
            <td data-label="Actions" class="vpn-actions-cell">
                <button class="btn btn-sm btn-icon vpn-btn-edit" data-name="${name}" title="Edit">
                    ${icons.get('edit', 16)}
                </button>
                <button class="btn btn-sm btn-icon btn-danger vpn-btn-delete" data-name="${name}" title="Delete">
                    ${icons.get('trash', 16)}
                </button>
                <label class="toggle-switch toggle-sm" title="${enabled ? 'Enabled' : 'Disabled'}">
                    <input type="checkbox" class="vpn-toggle-enable" data-name="${name}" ${enabled ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            </td>
        </tr>`;
    }

    /**
     * Render the full page HTML
     */
    function renderPage(instances) {
        _instances = instances || [];

        // Table header
        const thCols = statusColumns.map(col => `<th>${col.label}</th>`).join('');
        const canAdd = maxInstances === 0 || _instances.length < maxInstances;

        const rows = _instances.length > 0
            ? _instances.map((inst, i) => renderInstanceRow(inst, i)).join('')
            : `<tr><td colspan="${4 + statusColumns.length}" class="text-center text-muted" style="padding:24px;">
                No ${title} instances configured. Click "Add" below to create one.
              </td></tr>`;

        return `<div class="page-header">
            <h2>${icons.get('shield', 22)} ${title}</h2>
        </div>

        <div class="card">
            <div class="card-header">
                <h3>${title} Instances</h3>
            </div>
            <div class="card-body" style="padding:0;">
                <div class="table-responsive">
                    <table class="table vpn-table" id="vpn-instance-table">
                        <thead>
                            <tr>
                                <th style="width:40px;">#</th>
                                <th>Name</th>
                                <th>Status</th>
                                ${thCols}
                                <th style="width:140px;">Actions</th>
                            </tr>
                        </thead>
                        <tbody id="vpn-instance-tbody">
                            ${rows}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        ${canAdd ? `
        <div class="card" id="vpn-add-section">
            <div class="card-header card-header-collapsible" id="vpn-add-toggle">
                <h3>${icons.get('plus', 16)} Add New Instance</h3>
                <span class="collapse-icon">${icons.get('chevron-down', 16)}</span>
            </div>
            <div class="card-body" id="vpn-add-body" style="display:none;">
                <div class="form-row">
                    <label class="form-label">Instance name <span class="text-danger">*</span></label>
                    <div class="form-field" style="display:flex;gap:8px;">
                        <input type="text" class="form-input" id="vpn-new-name"
                            placeholder="e.g. office_vpn" style="flex:1;"
                            pattern="[a-zA-Z0-9_-]+" title="Letters, numbers, underscore and hyphen only">
                        ${modes ? `
                        <select class="form-input" id="vpn-new-mode" style="width:auto;">
                            ${modes.map(m => `<option value="${m.value}">${m.label}</option>`).join('')}
                        </select>` : ''}
                        <button class="btn btn-primary" id="vpn-btn-add">Add</button>
                    </div>
                </div>
            </div>
        </div>` : `
        <div class="card">
            <div class="card-body text-center text-muted" style="padding:16px;">
                Maximum of ${maxInstances} instances reached.
            </div>
        </div>`}

        <!-- Edit modal (hidden by default) -->
        <div class="modal-overlay" id="vpn-edit-overlay" style="display:none;">
            <div class="modal vpn-edit-modal">
                <div class="modal-header">
                    <h3 id="vpn-edit-title">Edit Instance</h3>
                    <button class="btn btn-sm btn-icon modal-close" id="vpn-edit-close">${icons.get('x', 18)}</button>
                </div>
                <div class="modal-body" id="vpn-edit-form-container">
                    <!-- form fields rendered dynamically -->
                </div>
                <div class="modal-footer">
                    <button class="btn" id="vpn-edit-cancel">Cancel</button>
                    <button class="btn btn-primary" id="vpn-edit-save">${icons.get('save', 16)} Save &amp; Apply</button>
                </div>
            </div>
        </div>`;
    }

    /**
     * Render the edit form for a given instance
     */
    function renderEditForm(inst) {
        const values = inst || {};
        // Filter fields based on mode if modes are defined
        const fields = configFields.filter(f => {
            if (!f.forMode) return true;
            const instMode = values.mode || values.role || '';
            if (Array.isArray(f.forMode)) return f.forMode.includes(instMode);
            return f.forMode === instMode;
        });

        return `<form id="vpn-edit-form" class="vpn-edit-form">
            <input type="hidden" name="_name" value="${values.name || values['.name'] || ''}">
            ${fields.map(f => renderField(f, values)).join('')}
        </form>`;
    }

    /**
     * Collect form data from the edit form
     */
    function collectFormData() {
        const form = document.getElementById('vpn-edit-form');
        if (!form) return null;
        const data = {};
        const inputs = form.querySelectorAll('input, select, textarea');
        inputs.forEach(el => {
            if (!el.name || el.name.startsWith('_')) return;
            if (el.type === 'checkbox') {
                data[el.name] = el.checked ? '1' : '0';
            } else if (el.type === 'file') {
                // files handled separately
                if (el.files && el.files.length > 0) {
                    data[el.name] = el.files[0];
                }
            } else {
                data[el.name] = el.value;
            }
        });
        data._name = form.querySelector('input[name="_name"]')?.value || '';
        return data;
    }

    /**
     * Open the edit modal for an instance
     */
    async function openEdit(name) {
        _editingName = name;
        const overlay = document.getElementById('vpn-edit-overlay');
        const titleEl = document.getElementById('vpn-edit-title');
        const container = document.getElementById('vpn-edit-form-container');

        titleEl.textContent = `Edit: ${name}`;

        // Find instance data
        let inst = _instances.find(i => (i.name || i['.name']) === name);
        if (!inst) {
            // Fetch from backend
            try {
                inst = await api.call('bwr.vpn', 'get', { vpn_type: vpnType, name: name });
            } catch (e) {
                inst = { name: name };
            }
        }

        container.innerHTML = renderEditForm(inst);
        overlay.style.display = 'flex';

        // Wire up dependency visibility
        const form = document.getElementById('vpn-edit-form');
        if (form) {
            form.addEventListener('change', handleDependencyChange);
        }
    }

    /**
     * Close the edit modal
     */
    function closeEdit() {
        _editingName = null;
        document.getElementById('vpn-edit-overlay').style.display = 'none';
    }

    /**
     * Handle form field change — update dependent field visibility
     */
    function handleDependencyChange() {
        const form = document.getElementById('vpn-edit-form');
        if (!form) return;
        const values = {};
        form.querySelectorAll('input, select, textarea').forEach(el => {
            if (!el.name) return;
            values[el.name] = el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value;
        });

        form.querySelectorAll('[data-depends]').forEach(el => {
            try {
                const depends = JSON.parse(decodeURIComponent(el.dataset.depends));
                el.style.display = checkDepends(depends, values) ? '' : 'none';
            } catch (e) { /* ignore */ }
        });
    }

    /**
     * Save the current edit form
     */
    async function saveInstance() {
        let data = collectFormData();
        if (!data) return;

        const name = data._name;
        delete data._name;

        if (onBeforeSave) {
            data = onBeforeSave(name, data);
            if (!data) return; // validation failed
        }

        try {
            await api.call('bwr.vpn', 'set', {
                vpn_type: vpnType,
                name: name,
                config: data,
            });
            toast.success('Configuration saved. Applying changes...');
            closeEdit();
            // Refresh the page
            await refreshInstances();
        } catch (e) {
            toast.error('Failed to save: ' + (e.message || e));
        }
    }

    /**
     * Add a new instance
     */
    async function addInstance() {
        const nameInput = document.getElementById('vpn-new-name');
        const name = (nameInput?.value || '').trim();

        if (!name) {
            toast.info('Please enter an instance name.');
            nameInput?.focus();
            return;
        }

        if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
            toast.info('Name can only contain letters, numbers, underscore and hyphen.');
            nameInput?.focus();
            return;
        }

        // Check duplicate
        if (_instances.some(i => (i.name || i['.name']) === name)) {
            toast.info('An instance with this name already exists.');
            nameInput?.focus();
            return;
        }

        const modeSelect = document.getElementById('vpn-new-mode');
        const mode = modeSelect?.value || '';

        try {
            await api.call('bwr.vpn', 'add', {
                vpn_type: vpnType,
                name: name,
                mode: mode,
            });
            toast.success(`Instance "${name}" created.`);
            nameInput.value = '';
            await refreshInstances();
            // Auto-open edit
            openEdit(name);
        } catch (e) {
            toast.error('Failed to create: ' + (e.message || e));
        }
    }

    /**
     * Delete an instance
     */
    async function deleteInstance(name) {
        if (!confirm(`Delete instance "${name}"? This cannot be undone.`)) return;

        try {
            await api.call('bwr.vpn', 'delete', {
                vpn_type: vpnType,
                name: name,
            });
            toast.success(`Instance "${name}" deleted.`);
            await refreshInstances();
        } catch (e) {
            toast.error('Failed to delete: ' + (e.message || e));
        }
    }

    /**
     * Toggle an instance enabled/disabled
     */
    async function toggleInstance(name, enabled) {
        try {
            await api.call('bwr.vpn', 'toggle', {
                vpn_type: vpnType,
                name: name,
                enabled: enabled ? '1' : '0',
            });
            toast.success(`Instance "${name}" ${enabled ? 'enabled' : 'disabled'}.`);
            await refreshInstances();
        } catch (e) {
            toast.error('Failed to toggle: ' + (e.message || e));
        }
    }

    /**
     * Refresh instance list from backend
     */
    async function refreshInstances() {
        try {
            const result = await api.call('bwr.vpn', 'list', { vpn_type: vpnType });
            _instances = result?.instances || [];
        } catch (e) {
            _instances = [];
        }

        // Re-render the tbody
        const tbody = document.getElementById('vpn-instance-tbody');
        if (tbody) {
            if (_instances.length > 0) {
                tbody.innerHTML = _instances.map((inst, i) => renderInstanceRow(inst, i)).join('');
            } else {
                tbody.innerHTML = `<tr><td colspan="${4 + statusColumns.length}" class="text-center text-muted" style="padding:24px;">
                    No ${title} instances configured. Click "Add" below to create one.
                </td></tr>`;
            }
            // Rebind row events
            bindTableEvents();
        }

        // Update add section visibility
        if (maxInstances > 0) {
            const addSection = document.getElementById('vpn-add-section');
            if (addSection) {
                addSection.style.display = _instances.length >= maxInstances ? 'none' : '';
            }
        }
    }

    /**
     * Bind events on the table rows (edit/delete/toggle buttons)
     */
    function bindTableEvents() {
        _container = document.querySelector('#page-content');
        if (!_container) return;

        _container.querySelectorAll('.vpn-btn-edit').forEach(btn => {
            btn.onclick = () => openEdit(btn.dataset.name);
        });
        _container.querySelectorAll('.vpn-btn-delete').forEach(btn => {
            btn.onclick = () => deleteInstance(btn.dataset.name);
        });
        _container.querySelectorAll('.vpn-toggle-enable').forEach(cb => {
            cb.onchange = () => toggleInstance(cb.dataset.name, cb.checked);
        });
    }

    /**
     * Bind all page events — call from page init()
     */
    function bindEvents() {
        _container = document.querySelector('#page-content');
        if (!_container) return;

        // Add section collapse toggle
        const addToggle = document.getElementById('vpn-add-toggle');
        const addBody = document.getElementById('vpn-add-body');
        if (addToggle && addBody) {
            addToggle.onclick = () => {
                const visible = addBody.style.display !== 'none';
                addBody.style.display = visible ? 'none' : '';
                addToggle.querySelector('.collapse-icon')?.classList.toggle('rotated', !visible);
            };
        }

        // Add button
        const addBtn = document.getElementById('vpn-btn-add');
        if (addBtn) {
            addBtn.onclick = addInstance;
        }

        // Enter key on name input
        const nameInput = document.getElementById('vpn-new-name');
        if (nameInput) {
            nameInput.onkeydown = (e) => { if (e.key === 'Enter') addInstance(); };
        }

        // Edit modal buttons
        const editClose = document.getElementById('vpn-edit-close');
        const editCancel = document.getElementById('vpn-edit-cancel');
        const editSave = document.getElementById('vpn-edit-save');
        if (editClose) editClose.onclick = closeEdit;
        if (editCancel) editCancel.onclick = closeEdit;
        if (editSave) editSave.onclick = saveInstance;

        // Close modal on overlay click
        const overlay = document.getElementById('vpn-edit-overlay');
        if (overlay) {
            overlay.onclick = (e) => { if (e.target === overlay) closeEdit(); };
        }

        // Table row events
        bindTableEvents();
    }

    return {
        renderPage,
        bindEvents,
        refreshInstances,
        openEdit,
        closeEdit,
        formatBytes,
        formatUptime,
        statusBadge,
    };
}
