/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Firewall Settings Page (Network > Firewall)
   Port forwarding, NAT rules, DMZ, DDoS protection.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;
let _activeTab = 'forwarding';

/* ── Mock Data ──────────────────────────────────────────────── */
function getMockData() {
    return {
        port_forwards: [
            { name: 'HTTP Server', proto: 'tcp', src_dport: '8080', dest_ip: '192.168.1.100', dest_port: '80', enabled: true },
            { name: 'SSH Access', proto: 'tcp', src_dport: '2222', dest_ip: '192.168.1.100', dest_port: '22', enabled: true },
            { name: 'Camera RTSP', proto: 'tcp', src_dport: '554', dest_ip: '192.168.1.200', dest_port: '554', enabled: false },
        ],
        nat_rules: [
            { name: 'Masquerade WAN', src: 'wan', target: 'MASQUERADE', proto: 'all', enabled: true },
        ],
        dmz: {
            enabled: false,
            host: '',
        },
        ddos: {
            enabled: true,
            syn_flood: true,
            syn_rate: '25/s',
            icmp_flood: true,
            icmp_rate: '10/s',
        },
        zones: [
            { name: 'lan', input: 'ACCEPT', output: 'ACCEPT', forward: 'ACCEPT', network: ['lan'] },
            { name: 'wan', input: 'REJECT', output: 'ACCEPT', forward: 'REJECT', network: ['wan', 'mob1s1a1'] },
        ]
    };
}

async function fetchData() {
    try {
        _data = await api.call('bwr.config', 'firewall_status');
    } catch (e) {
        _data = getMockData();
    }
    return _data;
}

/* ── Tabs ────────────────────────────────────────────────────── */
function renderTabs() {
    const tabs = [
        { id: 'forwarding', label: 'Port Forwarding', icon: 'routing' },
        { id: 'nat', label: 'NAT Rules', icon: 'firewall' },
        { id: 'dmz', label: 'DMZ', icon: 'port' },
        { id: 'ddos', label: 'DDoS Protection', icon: 'shield' },
    ];

    return `<div class="tabs" style="margin-bottom:var(--sp-lg)">
        ${tabs.map(t => `
            <button class="tab-btn ${_activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">
                ${icons.get(t.icon, 14)} ${t.label}
            </button>
        `).join('')}
    </div>`;
}

/* ── Port Forwarding Tab ────────────────────────────────────── */
function renderForwardingTab() {
    const rules = _data.port_forwards || [];

    return `
    <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
            <h3 style="margin:0;font-size:14px;font-weight:600">Port Forwarding Rules</h3>
            <div style="font-size:12px;color:var(--c-text-muted)">${rules.length} rule${rules.length !== 1 ? 's' : ''}</div>
        </div>
        ${rules.length > 0 ? `
            <table class="table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Protocol</th>
                        <th>External Port</th>
                        <th>Internal IP</th>
                        <th>Internal Port</th>
                        <th>Enabled</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${rules.map((r, i) => `
                        <tr>
                            <td style="font-weight:500">${escapeHtml(r.name)}</td>
                            <td><span class="badge" style="background:var(--c-bg);font-size:11px;text-transform:uppercase">${r.proto}</span></td>
                            <td>${r.src_dport}</td>
                            <td style="font-family:var(--ff-mono);font-size:12px">${r.dest_ip}</td>
                            <td>${r.dest_port}</td>
                            <td>
                                <label class="toggle">
                                    <input type="checkbox" class="fw-rule-toggle" data-index="${i}" ${r.enabled ? 'checked' : ''}>
                                    <span class="toggle-slider"></span>
                                </label>
                            </td>
                            <td>
                                <button class="btn btn-sm btn-ghost fw-edit-btn" data-index="${i}">${icons.get('edit', 13)}</button>
                                <button class="btn btn-sm btn-ghost fw-delete-btn" data-index="${i}" style="color:var(--c-danger)">${icons.get('close', 13)}</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : `
            <p style="text-align:center;color:var(--c-text-muted);padding:var(--sp-lg)">No port forwarding rules configured</p>
        `}
        <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-md)">
            <button class="btn btn-ghost" id="fw-add-btn">${icons.get('add', 14)} Add Rule</button>
        </div>
    </div>`;
}

/* ── NAT Tab ────────────────────────────────────────────────── */
function renderNatTab() {
    const rules = _data.nat_rules || [];

    return `
    <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
            <h3 style="margin:0;font-size:14px;font-weight:600">NAT Rules</h3>
        </div>
        ${rules.length > 0 ? `
            <table class="table">
                <thead><tr><th>Name</th><th>Source Zone</th><th>Protocol</th><th>Target</th><th>Enabled</th></tr></thead>
                <tbody>
                    ${rules.map((r, i) => `
                        <tr>
                            <td style="font-weight:500">${escapeHtml(r.name)}</td>
                            <td>${r.src}</td>
                            <td>${r.proto}</td>
                            <td><span class="badge" style="background:var(--c-info-bg, var(--c-bg));font-size:11px">${r.target}</span></td>
                            <td>
                                <label class="toggle">
                                    <input type="checkbox" class="nat-rule-toggle" data-index="${i}" ${r.enabled ? 'checked' : ''}>
                                    <span class="toggle-slider"></span>
                                </label>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : '<p style="text-align:center;color:var(--c-text-muted);padding:var(--sp-lg)">No custom NAT rules</p>'}
    </div>

    <!-- Zone Overview -->
    <div class="card" style="margin-top:var(--sp-lg)">
        <h3 style="margin:0 0 var(--sp-md);font-size:14px;font-weight:600">Firewall Zones</h3>
        <table class="table">
            <thead><tr><th>Zone</th><th>Input</th><th>Output</th><th>Forward</th><th>Networks</th></tr></thead>
            <tbody>
                ${(_data.zones || []).map(z => `
                    <tr>
                        <td style="font-weight:600">${z.name}</td>
                        <td><span class="badge" style="background:${z.input === 'ACCEPT' ? 'var(--c-success)' : 'var(--c-danger)'};color:white;font-size:10px">${z.input}</span></td>
                        <td><span class="badge" style="background:${z.output === 'ACCEPT' ? 'var(--c-success)' : 'var(--c-danger)'};color:white;font-size:10px">${z.output}</span></td>
                        <td><span class="badge" style="background:${z.forward === 'ACCEPT' ? 'var(--c-success)' : 'var(--c-danger)'};color:white;font-size:10px">${z.forward}</span></td>
                        <td style="font-size:12px;font-family:var(--ff-mono)">${(z.network || []).join(', ')}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>`;
}

/* ── DMZ Tab ────────────────────────────────────────────────── */
function renderDmzTab() {
    const dmz = _data.dmz || {};

    return `
    <div class="card">
        <h3 style="margin:0 0 var(--sp-md);font-size:14px;font-weight:600">DMZ (Demilitarized Zone)</h3>
        <p style="font-size:13px;color:var(--c-text-secondary);margin-bottom:var(--sp-lg)">
            When enabled, all incoming traffic from the WAN that is not covered by a port forwarding rule will be directed to the specified DMZ host.
        </p>

        <div style="display:flex;align-items:center;gap:var(--sp-md);margin-bottom:var(--sp-lg)">
            <label class="toggle">
                <input type="checkbox" id="dmz-enabled" ${dmz.enabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
            <span style="font-size:14px;font-weight:500">${dmz.enabled ? 'Enabled' : 'Disabled'}</span>
        </div>

        <div id="dmz-config" style="${dmz.enabled ? '' : 'opacity:0.5;pointer-events:none'}">
            <div class="form-group">
                <label class="form-label">DMZ Host IP Address</label>
                <input type="text" class="form-input" id="dmz-host" value="${escapeHtml(dmz.host || '')}" placeholder="e.g. 192.168.1.100" style="max-width:300px">
            </div>
            <div style="padding:var(--sp-md);background:var(--c-warning-bg, #fff8e1);border-radius:var(--r-md);font-size:12px;color:var(--c-text-secondary);margin-top:var(--sp-sm)">
                ${icons.get('warning', 14)} <strong>Warning:</strong> The DMZ host is fully exposed to the internet. Ensure it has its own firewall and up-to-date security patches.
            </div>
        </div>
    </div>`;
}

/* ── DDoS Tab ───────────────────────────────────────────────── */
function renderDdosTab() {
    const ddos = _data.ddos || {};

    return `
    <div class="card">
        <h3 style="margin:0 0 var(--sp-md);font-size:14px;font-weight:600">DDoS Protection</h3>
        <p style="font-size:13px;color:var(--c-text-secondary);margin-bottom:var(--sp-lg)">
            Enable protections against common denial-of-service attack patterns.
        </p>

        <div style="display:flex;align-items:center;gap:var(--sp-md);margin-bottom:var(--sp-xl)">
            <label class="toggle">
                <input type="checkbox" id="ddos-enabled" ${ddos.enabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
            <span style="font-size:14px;font-weight:500">DDoS Protection ${ddos.enabled ? 'Enabled' : 'Disabled'}</span>
        </div>

        <div id="ddos-config" style="${ddos.enabled ? '' : 'opacity:0.5;pointer-events:none'}">
            <!-- SYN Flood -->
            <div class="card" style="background:var(--c-bg);margin-bottom:var(--sp-md)">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-sm)">
                    <div>
                        <div style="font-weight:600;font-size:14px">SYN Flood Protection</div>
                        <div style="font-size:12px;color:var(--c-text-muted)">Limit incoming SYN packets to prevent TCP SYN flood attacks</div>
                    </div>
                    <label class="toggle">
                        <input type="checkbox" id="ddos-syn" ${ddos.syn_flood ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
                <div class="form-group" style="margin-bottom:0">
                    <label class="form-label">Rate Limit</label>
                    <input type="text" class="form-input" id="ddos-syn-rate" value="${escapeHtml(ddos.syn_rate || '25/s')}" style="max-width:150px" placeholder="25/s">
                </div>
            </div>

            <!-- ICMP Flood -->
            <div class="card" style="background:var(--c-bg)">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-sm)">
                    <div>
                        <div style="font-weight:600;font-size:14px">ICMP Flood Protection</div>
                        <div style="font-size:12px;color:var(--c-text-muted)">Limit incoming ICMP echo requests to prevent ping flood attacks</div>
                    </div>
                    <label class="toggle">
                        <input type="checkbox" id="ddos-icmp" ${ddos.icmp_flood ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
                <div class="form-group" style="margin-bottom:0">
                    <label class="form-label">Rate Limit</label>
                    <input type="text" class="form-input" id="ddos-icmp-rate" value="${escapeHtml(ddos.icmp_rate || '10/s')}" style="max-width:150px" placeholder="10/s">
                </div>
            </div>
        </div>
    </div>`;
}

/* ── Port Forward Add/Edit Modal ────────────────────────────── */
function renderForwardModal(rule, index) {
    const isNew = index === undefined;
    const r = rule || { name: '', proto: 'tcp', src_dport: '', dest_ip: '', dest_port: '', enabled: true };

    return `
    <div class="modal-overlay fw-modal-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:500;display:flex;align-items:center;justify-content:center">
        <div class="card" style="width:460px;max-width:90vw;margin:0">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-lg)">
                <h3 style="margin:0;font-size:16px">${isNew ? 'Add Port Forward' : 'Edit Rule'}</h3>
                <button class="btn btn-sm btn-ghost fw-modal-close">${icons.get('close', 18)}</button>
            </div>

            <div class="form-group">
                <label class="form-label">Name</label>
                <input type="text" class="form-input" id="fw-name" value="${escapeHtml(r.name)}" placeholder="e.g. Web Server">
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
                <div class="form-group">
                    <label class="form-label">Protocol</label>
                    <select class="form-input" id="fw-proto">
                        <option value="tcp" ${r.proto === 'tcp' ? 'selected' : ''}>TCP</option>
                        <option value="udp" ${r.proto === 'udp' ? 'selected' : ''}>UDP</option>
                        <option value="tcp udp" ${r.proto === 'tcp udp' ? 'selected' : ''}>TCP + UDP</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">External Port</label>
                    <input type="text" class="form-input" id="fw-src-dport" value="${r.src_dport}" placeholder="e.g. 8080">
                </div>
            </div>

            <div style="display:grid;grid-template-columns:2fr 1fr;gap:var(--sp-md)">
                <div class="form-group">
                    <label class="form-label">Internal IP Address</label>
                    <input type="text" class="form-input" id="fw-dest-ip" value="${r.dest_ip}" placeholder="e.g. 192.168.1.100">
                </div>
                <div class="form-group">
                    <label class="form-label">Internal Port</label>
                    <input type="text" class="form-input" id="fw-dest-port" value="${r.dest_port}" placeholder="e.g. 80">
                </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:var(--sp-sm);margin-top:var(--sp-lg);padding-top:var(--sp-lg);border-top:1px solid var(--c-border)">
                <button class="btn btn-ghost fw-modal-close">Cancel</button>
                <button class="btn btn-primary fw-modal-save" data-index="${isNew ? -1 : index}">
                    ${isNew ? 'Add Rule' : 'Save'}
                </button>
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
    const tabContent = {
        forwarding: renderForwardingTab,
        nat: renderNatTab,
        dmz: renderDmzTab,
        ddos: renderDdosTab,
    };

    _html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('firewall', 22)} Firewall</h1>
        <p class="page-subtitle">Port forwarding, NAT rules, DMZ configuration, and DDoS protection</p>
    </div>

    ${renderTabs()}

    <div id="fw-tab-content">
        ${tabContent[_activeTab]()}
    </div>

    <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-lg)">
        <button class="btn btn-primary" id="fw-save-btn">Save & Apply</button>
    </div>

    <div id="fw-modal-container"></div>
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

    // Port forward: add
    const addBtn = el.querySelector('#fw-add-btn');
    if (addBtn) addBtn.addEventListener('click', () => openForwardModal(null));

    // Port forward: edit/delete/toggle
    el.addEventListener('click', e => {
        const editBtn = e.target.closest('.fw-edit-btn');
        if (editBtn) {
            const idx = parseInt(editBtn.dataset.index);
            openForwardModal(_data.port_forwards[idx], idx);
        }

        const delBtn = e.target.closest('.fw-delete-btn');
        if (delBtn) {
            const idx = parseInt(delBtn.dataset.index);
            if (confirm('Delete this port forwarding rule?')) {
                _data.port_forwards.splice(idx, 1);
                renderPage(el);
                toast.info('Rule deleted (Save & Apply to commit)');
            }
        }
    });

    el.addEventListener('change', e => {
        if (e.target.classList.contains('fw-rule-toggle')) {
            const idx = parseInt(e.target.dataset.index);
            _data.port_forwards[idx].enabled = e.target.checked;
        }
        if (e.target.classList.contains('nat-rule-toggle')) {
            const idx = parseInt(e.target.dataset.index);
            _data.nat_rules[idx].enabled = e.target.checked;
        }
    });

    // DMZ toggle
    const dmzToggle = el.querySelector('#dmz-enabled');
    if (dmzToggle) {
        dmzToggle.addEventListener('change', () => {
            _data.dmz.enabled = dmzToggle.checked;
            const config = el.querySelector('#dmz-config');
            config.style.opacity = dmzToggle.checked ? '' : '0.5';
            config.style.pointerEvents = dmzToggle.checked ? '' : 'none';
            dmzToggle.parentElement.nextElementSibling.textContent = dmzToggle.checked ? 'Enabled' : 'Disabled';
        });
    }

    // DDoS toggle
    const ddosToggle = el.querySelector('#ddos-enabled');
    if (ddosToggle) {
        ddosToggle.addEventListener('change', () => {
            _data.ddos.enabled = ddosToggle.checked;
            const config = el.querySelector('#ddos-config');
            config.style.opacity = ddosToggle.checked ? '' : '0.5';
            config.style.pointerEvents = ddosToggle.checked ? '' : 'none';
        });
    }

    // Save & Apply
    const saveBtn = el.querySelector('#fw-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveAndApply);
}

function openForwardModal(rule, index) {
    const container = _container.querySelector('#fw-modal-container');
    container.innerHTML = renderForwardModal(rule, index);

    container.querySelectorAll('.fw-modal-close').forEach(btn => {
        btn.addEventListener('click', () => { container.innerHTML = ''; });
    });

    const saveBtn = container.querySelector('.fw-modal-save');
    saveBtn.addEventListener('click', () => {
        const name = container.querySelector('#fw-name').value.trim();
        const proto = container.querySelector('#fw-proto').value;
        const src_dport = container.querySelector('#fw-src-dport').value.trim();
        const dest_ip = container.querySelector('#fw-dest-ip').value.trim();
        const dest_port = container.querySelector('#fw-dest-port').value.trim();

        if (!name || !src_dport || !dest_ip || !dest_port) {
            toast.error('All fields are required');
            return;
        }

        const ruleData = { name, proto, src_dport, dest_ip, dest_port, enabled: true };
        const idx = parseInt(saveBtn.dataset.index);

        if (idx === -1) {
            _data.port_forwards.push(ruleData);
        } else {
            _data.port_forwards[idx] = { ..._data.port_forwards[idx], ...ruleData };
        }

        container.innerHTML = '';
        renderPage(_container);
        toast.success(idx === -1 ? 'Rule added' : 'Rule updated');
    });
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#fw-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    // Collect DMZ config from DOM
    const dmzHost = _container.querySelector('#dmz-host');
    if (dmzHost) _data.dmz.host = dmzHost.value.trim();

    // Collect DDoS config
    const synRate = _container.querySelector('#ddos-syn-rate');
    if (synRate) _data.ddos.syn_rate = synRate.value.trim();
    const icmpRate = _container.querySelector('#ddos-icmp-rate');
    if (icmpRate) _data.ddos.icmp_rate = icmpRate.value.trim();
    const synCheck = _container.querySelector('#ddos-syn');
    if (synCheck) _data.ddos.syn_flood = synCheck.checked;
    const icmpCheck = _container.querySelector('#ddos-icmp');
    if (icmpCheck) _data.ddos.icmp_flood = icmpCheck.checked;

    try {
        await api.call('bwr.config', 'firewall_save', _data);
        toast.success('Firewall configuration saved and applied');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save & Apply';
}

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
