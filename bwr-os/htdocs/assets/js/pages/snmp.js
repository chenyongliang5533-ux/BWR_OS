/* ═══════════════════════════════════════════════════════════════
   BWR_OS — SNMP Settings Page (Service > SNMP)
   Enable/disable SNMP agent, configure community strings,
   system info, SNMPv3 users, and trap destinations.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;
let _activeTab = 'general';

/* ── Mock Data ──────────────────────────────────────────────── */
function getMockData() {
    return {
        enabled: false,
        port: '161',
        // SNMPv2c
        community_ro: 'public',
        community_rw: '',
        // System info (MIB-II sysGroup)
        sys_contact: '',
        sys_name: 'BWR352',
        sys_location: '',
        // SNMPv3
        v3_enabled: false,
        v3_users: [],
        // Trap
        trap_enabled: false,
        trap_community: 'public',
        trap_destinations: [],
    };
}

async function fetchData() {
    try {
        _data = await api.call('bwr.svcconfig', 'snmp_get');
    } catch (e) {
        _data = getMockData();
    }
    return _data;
}

/* ── Render ──────────────────────────────────────────────────── */
export async function render() {
    const d = await fetchData();

    return `<div id="page-content" class="page-content">
        <div class="page-header">
            <h1>${icons.get('monitor', 22)} SNMP Settings</h1>
            <p class="page-desc">Simple Network Management Protocol agent for remote monitoring.</p>
        </div>

        <div class="card">
            <div class="card-header">
                <h3>SNMP Agent</h3>
                <label class="toggle-switch">
                    <input type="checkbox" id="snmp-enabled" ${d.enabled ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            </div>

            <div id="snmp-config" style="${d.enabled ? '' : 'opacity:0.5;pointer-events:none'}">

                ${renderTabs()}

                <div id="tab-general" class="tab-panel" style="${_activeTab === 'general' ? '' : 'display:none'}">
                    <div class="form-grid">
                        <div class="form-group">
                            <label class="form-label">Listen Port</label>
                            <input type="number" class="form-input" id="snmp-port"
                                value="${escapeHtml(d.port)}" placeholder="161" min="1" max="65535">
                        </div>
                    </div>

                    <div class="form-section-title" style="margin-top:var(--sp-lg)">Community Strings (SNMPv2c)</div>
                    <div class="form-grid">
                        <div class="form-group">
                            <label class="form-label">Read-Only Community</label>
                            <input type="text" class="form-input" id="snmp-community-ro"
                                value="${escapeHtml(d.community_ro)}" placeholder="public">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Read-Write Community</label>
                            <input type="text" class="form-input" id="snmp-community-rw"
                                value="${escapeHtml(d.community_rw)}" placeholder="private (leave empty to disable)">
                            <small class="form-hint">Leave empty to disable write access.</small>
                        </div>
                    </div>

                    <div class="form-section-title" style="margin-top:var(--sp-lg)">System Information</div>
                    <div class="form-grid">
                        <div class="form-group">
                            <label class="form-label">System Name</label>
                            <input type="text" class="form-input" id="snmp-sys-name"
                                value="${escapeHtml(d.sys_name)}" placeholder="BWR352">
                        </div>
                        <div class="form-group">
                            <label class="form-label">System Contact</label>
                            <input type="text" class="form-input" id="snmp-sys-contact"
                                value="${escapeHtml(d.sys_contact)}" placeholder="admin@example.com">
                        </div>
                        <div class="form-group">
                            <label class="form-label">System Location</label>
                            <input type="text" class="form-input" id="snmp-sys-location"
                                value="${escapeHtml(d.sys_location)}" placeholder="Server Room, Building A">
                        </div>
                    </div>
                </div>

                <div id="tab-v3" class="tab-panel" style="${_activeTab === 'v3' ? '' : 'display:none'}">
                    <div class="form-group" style="margin-bottom:var(--sp-md)">
                        <label class="toggle-inline">
                            <input type="checkbox" id="snmp-v3-enabled" ${d.v3_enabled ? 'checked' : ''}>
                            <span>Enable SNMPv3</span>
                        </label>
                    </div>
                    <div id="snmp-v3-config" style="${d.v3_enabled ? '' : 'opacity:0.5;pointer-events:none'}">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Username</th>
                                    <th>Auth Protocol</th>
                                    <th>Privacy Protocol</th>
                                    <th>Access</th>
                                    <th style="width:80px">Actions</th>
                                </tr>
                            </thead>
                            <tbody id="snmp-v3-users-body">
                                ${d.v3_users.length === 0
                                    ? '<tr><td colspan="5" class="text-muted" style="text-align:center">No SNMPv3 users configured</td></tr>'
                                    : d.v3_users.map((u, i) => `<tr>
                                        <td>${escapeHtml(u.username)}</td>
                                        <td>${u.auth_proto || 'None'}</td>
                                        <td>${u.priv_proto || 'None'}</td>
                                        <td>${u.access || 'ro'}</td>
                                        <td>
                                            <button class="btn btn-sm btn-danger v3-user-delete" data-index="${i}">Delete</button>
                                        </td>
                                    </tr>`).join('')
                                }
                            </tbody>
                        </table>
                        <div class="form-section-title" style="margin-top:var(--sp-lg)">Add SNMPv3 User</div>
                        <div class="form-grid">
                            <div class="form-group">
                                <label class="form-label">Username</label>
                                <input type="text" class="form-input" id="v3-username" placeholder="monitor_user">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Auth Protocol</label>
                                <select class="form-select" id="v3-auth-proto">
                                    <option value="">None</option>
                                    <option value="MD5">MD5</option>
                                    <option value="SHA">SHA</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label class="form-label">Auth Password</label>
                                <input type="password" class="form-input" id="v3-auth-pass" placeholder="Min 8 characters">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Privacy Protocol</label>
                                <select class="form-select" id="v3-priv-proto">
                                    <option value="">None</option>
                                    <option value="DES">DES</option>
                                    <option value="AES">AES</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label class="form-label">Privacy Password</label>
                                <input type="password" class="form-input" id="v3-priv-pass" placeholder="Min 8 characters">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Access Level</label>
                                <select class="form-select" id="v3-access">
                                    <option value="ro">Read-Only</option>
                                    <option value="rw">Read-Write</option>
                                </select>
                            </div>
                        </div>
                        <button class="btn btn-secondary" id="v3-user-add" style="margin-top:var(--sp-sm)">
                            ${icons.get('plus', 14)} Add User
                        </button>
                    </div>
                </div>

                <div id="tab-traps" class="tab-panel" style="${_activeTab === 'traps' ? '' : 'display:none'}">
                    <div class="form-group" style="margin-bottom:var(--sp-md)">
                        <label class="toggle-inline">
                            <input type="checkbox" id="snmp-trap-enabled" ${d.trap_enabled ? 'checked' : ''}>
                            <span>Enable SNMP Traps</span>
                        </label>
                    </div>
                    <div id="snmp-trap-config" style="${d.trap_enabled ? '' : 'opacity:0.5;pointer-events:none'}">
                        <div class="form-group" style="margin-bottom:var(--sp-md)">
                            <label class="form-label">Trap Community</label>
                            <input type="text" class="form-input" id="snmp-trap-community"
                                value="${escapeHtml(d.trap_community)}" placeholder="public" style="max-width:300px">
                        </div>
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Host</th>
                                    <th>Port</th>
                                    <th>Version</th>
                                    <th style="width:80px">Actions</th>
                                </tr>
                            </thead>
                            <tbody id="snmp-trap-body">
                                ${d.trap_destinations.length === 0
                                    ? '<tr><td colspan="4" class="text-muted" style="text-align:center">No trap destinations configured</td></tr>'
                                    : d.trap_destinations.map((t, i) => `<tr>
                                        <td>${escapeHtml(t.host)}</td>
                                        <td>${t.port || '162'}</td>
                                        <td>${t.version || 'v2c'}</td>
                                        <td>
                                            <button class="btn btn-sm btn-danger trap-delete" data-index="${i}">Delete</button>
                                        </td>
                                    </tr>`).join('')
                                }
                            </tbody>
                        </table>
                        <div class="form-section-title" style="margin-top:var(--sp-lg)">Add Trap Destination</div>
                        <div class="form-grid">
                            <div class="form-group">
                                <label class="form-label">Host</label>
                                <input type="text" class="form-input" id="trap-host" placeholder="192.168.1.100">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Port</label>
                                <input type="number" class="form-input" id="trap-port" value="162" min="1" max="65535">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Version</label>
                                <select class="form-select" id="trap-version">
                                    <option value="v1">v1</option>
                                    <option value="v2c" selected>v2c</option>
                                </select>
                            </div>
                        </div>
                        <button class="btn btn-secondary" id="trap-add" style="margin-top:var(--sp-sm)">
                            ${icons.get('plus', 14)} Add Destination
                        </button>
                    </div>
                </div>

            </div>
        </div>

        <div class="form-actions" style="margin-top:var(--sp-lg)">
            <button class="btn btn-primary" id="snmp-save-btn">Save & Apply</button>
        </div>
    </div>`;
}

function renderTabs() {
    const tabs = [
        { id: 'general', label: 'General', icon: 'settings' },
        { id: 'v3', label: 'SNMPv3 Users', icon: 'users' },
        { id: 'traps', label: 'Traps', icon: 'alert' },
    ];
    return `<div class="tabs" style="margin-bottom:var(--sp-lg)">
        ${tabs.map(t => `
            <button class="tab-btn ${_activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">
                ${icons.get(t.icon, 14)} ${t.label}
            </button>
        `).join('')}
    </div>`;
}

/* ── Init (event binding) ────────────────────────────────────── */
export function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Enable/disable toggle
    _container.querySelector('#snmp-enabled').addEventListener('change', e => {
        const cfg = _container.querySelector('#snmp-config');
        cfg.style.opacity = e.target.checked ? '' : '0.5';
        cfg.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Tabs
    _container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            _activeTab = btn.dataset.tab;
            _container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            _container.querySelectorAll('.tab-panel').forEach(p => p.style.display = 'none');
            _container.querySelector('#tab-' + _activeTab).style.display = '';
        });
    });

    // SNMPv3 toggle
    _container.querySelector('#snmp-v3-enabled').addEventListener('change', e => {
        const cfg = _container.querySelector('#snmp-v3-config');
        cfg.style.opacity = e.target.checked ? '' : '0.5';
        cfg.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Add v3 user
    _container.querySelector('#v3-user-add').addEventListener('click', addV3User);

    // Delete v3 user
    _container.addEventListener('click', e => {
        const btn = e.target.closest('.v3-user-delete');
        if (btn) {
            _data.v3_users.splice(+btn.dataset.index, 1);
            rerenderTable('v3');
        }
    });

    // Trap toggle
    _container.querySelector('#snmp-trap-enabled').addEventListener('change', e => {
        const cfg = _container.querySelector('#snmp-trap-config');
        cfg.style.opacity = e.target.checked ? '' : '0.5';
        cfg.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Add trap
    _container.querySelector('#trap-add').addEventListener('click', addTrap);

    // Delete trap
    _container.addEventListener('click', e => {
        const btn = e.target.closest('.trap-delete');
        if (btn) {
            _data.trap_destinations.splice(+btn.dataset.index, 1);
            rerenderTable('traps');
        }
    });

    // Save
    _container.querySelector('#snmp-save-btn').addEventListener('click', saveAndApply);
}

/* ── Actions ─────────────────────────────────────────────────── */
function addV3User() {
    const username  = _container.querySelector('#v3-username').value.trim();
    const authProto = _container.querySelector('#v3-auth-proto').value;
    const authPass  = _container.querySelector('#v3-auth-pass').value;
    const privProto = _container.querySelector('#v3-priv-proto').value;
    const privPass  = _container.querySelector('#v3-priv-pass').value;
    const access    = _container.querySelector('#v3-access').value;

    if (!username) { toast.error('Username is required'); return; }
    if (authProto && authPass.length < 8) { toast.error('Auth password must be at least 8 characters'); return; }
    if (privProto && privPass.length < 8) { toast.error('Privacy password must be at least 8 characters'); return; }

    _data.v3_users.push({ username, auth_proto: authProto, auth_pass: authPass, priv_proto: privProto, priv_pass: privPass, access });
    _container.querySelector('#v3-username').value = '';
    _container.querySelector('#v3-auth-pass').value = '';
    _container.querySelector('#v3-priv-pass').value = '';
    rerenderTable('v3');
    toast.info('User added — click Save & Apply to commit');
}

function addTrap() {
    const host    = _container.querySelector('#trap-host').value.trim();
    const port    = _container.querySelector('#trap-port').value.trim();
    const version = _container.querySelector('#trap-version').value;

    if (!host) { toast.error('Trap host is required'); return; }
    _data.trap_destinations.push({ host, port: port || '162', version });
    _container.querySelector('#trap-host').value = '';
    rerenderTable('traps');
    toast.info('Trap destination added — click Save & Apply to commit');
}

function rerenderTable(which) {
    if (which === 'v3') {
        const tbody = _container.querySelector('#snmp-v3-users-body');
        tbody.innerHTML = _data.v3_users.length === 0
            ? '<tr><td colspan="5" class="text-muted" style="text-align:center">No SNMPv3 users configured</td></tr>'
            : _data.v3_users.map((u, i) => `<tr>
                <td>${escapeHtml(u.username)}</td>
                <td>${u.auth_proto || 'None'}</td>
                <td>${u.priv_proto || 'None'}</td>
                <td>${u.access || 'ro'}</td>
                <td><button class="btn btn-sm btn-danger v3-user-delete" data-index="${i}">Delete</button></td>
            </tr>`).join('');
    } else if (which === 'traps') {
        const tbody = _container.querySelector('#snmp-trap-body');
        tbody.innerHTML = _data.trap_destinations.length === 0
            ? '<tr><td colspan="4" class="text-muted" style="text-align:center">No trap destinations configured</td></tr>'
            : _data.trap_destinations.map((t, i) => `<tr>
                <td>${escapeHtml(t.host)}</td>
                <td>${t.port || '162'}</td>
                <td>${t.version || 'v2c'}</td>
                <td><button class="btn btn-sm btn-danger trap-delete" data-index="${i}">Delete</button></td>
            </tr>`).join('');
    }
}

function collectFormData() {
    return {
        enabled:       _container.querySelector('#snmp-enabled').checked,
        port:          _container.querySelector('#snmp-port').value.trim(),
        community_ro:  _container.querySelector('#snmp-community-ro').value.trim(),
        community_rw:  _container.querySelector('#snmp-community-rw').value.trim(),
        sys_name:      _container.querySelector('#snmp-sys-name').value.trim(),
        sys_contact:   _container.querySelector('#snmp-sys-contact').value.trim(),
        sys_location:  _container.querySelector('#snmp-sys-location').value.trim(),
        v3_enabled:    _container.querySelector('#snmp-v3-enabled').checked,
        v3_users:      _data.v3_users,
        trap_enabled:  _container.querySelector('#snmp-trap-enabled').checked,
        trap_community: _container.querySelector('#snmp-trap-community').value.trim(),
        trap_destinations: _data.trap_destinations,
    };
}

async function saveAndApply() {
    const d = collectFormData();
    if (d.enabled && !d.community_ro) { toast.error('Read-only community string is required'); return; }

    const btn = _container.querySelector('#snmp-save-btn');
    btn.disabled = true;
    btn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.svcconfig', 'snmp_set', d);
        toast.success('SNMP configuration saved');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    btn.disabled = false;
    btn.innerHTML = 'Save & Apply';
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function cleanup() {
    _container = null;
    _data = null;
    _activeTab = 'general';
}
