/* ═══════════════════════════════════════════════════════════════
   BWR_OS — DNS Settings Page (Network > DNS)
   DNS server configuration and forwarding.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;

function getMockData() {
    return {
        primary_dns: '8.8.8.8',
        secondary_dns: '8.8.4.4',
        use_peer_dns: true,
        rebind_protection: true,
        dns_over_tls: false,
        dot_server: '',
        local_domain: 'lan',
        forwarding_rules: [
            { domain: 'internal.corp', server: '10.0.0.1' },
        ],
        host_overrides: [
            { hostname: 'router.local', ip: '192.168.1.1' },
            { hostname: 'nas.local', ip: '192.168.1.50' },
        ]
    };
}

async function fetchData() {
    try { _data = await api.call('bwr.config', 'dns_status'); }
    catch (e) { _data = getMockData(); }
    return _data;
}

export async function render() {
    await fetchData();

    const html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('dns', 22)} DNS Settings</h1>
        <p class="page-subtitle">Configure DNS servers, forwarding rules, and local hostname resolution</p>
    </div>

    <!-- General DNS Settings -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <h3 style="margin:0 0 var(--sp-lg);font-size:14px;font-weight:600">General Settings</h3>

        <div style="display:flex;align-items:center;gap:var(--sp-md);margin-bottom:var(--sp-lg)">
            <label style="display:flex;align-items:center;gap:var(--sp-sm);font-size:13px;cursor:pointer">
                <input type="checkbox" id="dns-peer" ${_data.use_peer_dns ? 'checked' : ''}> Use DNS from upstream (ISP/Carrier)
            </label>
        </div>

        <div id="dns-manual-section" style="${_data.use_peer_dns ? 'opacity:0.5;pointer-events:none' : ''}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
                <div class="form-group">
                    <label class="form-label">Primary DNS</label>
                    <input type="text" class="form-input" id="dns-primary" value="${_data.primary_dns}" placeholder="8.8.8.8">
                </div>
                <div class="form-group">
                    <label class="form-label">Secondary DNS</label>
                    <input type="text" class="form-input" id="dns-secondary" value="${_data.secondary_dns}" placeholder="8.8.4.4">
                </div>
            </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md);margin-top:var(--sp-md)">
            <div class="form-group">
                <label class="form-label">Local Domain</label>
                <input type="text" class="form-input" id="dns-local-domain" value="${_data.local_domain}" placeholder="lan">
            </div>
            <div class="form-group" style="display:flex;align-items:flex-end;gap:var(--sp-lg);padding-bottom:4px">
                <label style="display:flex;align-items:center;gap:var(--sp-sm);font-size:13px;cursor:pointer">
                    <input type="checkbox" id="dns-rebind" ${_data.rebind_protection ? 'checked' : ''}> DNS Rebind Protection
                </label>
            </div>
        </div>
    </div>

    <!-- DNS over TLS -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
            <div>
                <h3 style="margin:0;font-size:14px;font-weight:600">DNS over TLS (DoT)</h3>
                <p style="margin:4px 0 0;font-size:12px;color:var(--c-text-muted)">Encrypt DNS queries for privacy</p>
            </div>
            <label class="toggle">
                <input type="checkbox" id="dns-dot" ${_data.dns_over_tls ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </div>
        <div id="dot-config" style="${_data.dns_over_tls ? '' : 'opacity:0.5;pointer-events:none'}">
            <div class="form-group" style="margin-bottom:0">
                <label class="form-label">DoT Server</label>
                <input type="text" class="form-input" id="dns-dot-server" value="${_data.dot_server}" placeholder="e.g. 1.1.1.1#cloudflare-dns.com" style="max-width:400px">
            </div>
        </div>
    </div>

    <!-- Forwarding Rules -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
            <h3 style="margin:0;font-size:14px;font-weight:600">DNS Forwarding Rules</h3>
        </div>
        ${(_data.forwarding_rules || []).length > 0 ? `
            <table class="table">
                <thead><tr><th>Domain</th><th>DNS Server</th><th>Actions</th></tr></thead>
                <tbody>
                    ${_data.forwarding_rules.map((r, i) => `
                        <tr>
                            <td style="font-family:var(--ff-mono);font-size:12px">${escapeHtml(r.domain)}</td>
                            <td style="font-family:var(--ff-mono);font-size:12px">${r.server}</td>
                            <td><button class="btn btn-sm btn-ghost fwd-delete" data-index="${i}" style="color:var(--c-danger)">${icons.get('close', 13)}</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : '<p style="text-align:center;color:var(--c-text-muted);padding:var(--sp-sm)">No forwarding rules</p>'}
        <div style="display:flex;gap:var(--sp-sm);margin-top:var(--sp-md);align-items:flex-end">
            <div class="form-group" style="margin:0;flex:1"><input type="text" class="form-input" id="fwd-domain" placeholder="Domain (e.g. corp.local)" style="font-size:12px"></div>
            <div class="form-group" style="margin:0;flex:1"><input type="text" class="form-input" id="fwd-server" placeholder="DNS Server IP" style="font-size:12px"></div>
            <button class="btn btn-ghost" id="fwd-add">${icons.get('add', 14)} Add</button>
        </div>
    </div>

    <!-- Host Overrides -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-md)">
            <h3 style="margin:0;font-size:14px;font-weight:600">Host Overrides (/etc/hosts)</h3>
        </div>
        ${(_data.host_overrides || []).length > 0 ? `
            <table class="table">
                <thead><tr><th>Hostname</th><th>IP Address</th><th>Actions</th></tr></thead>
                <tbody>
                    ${_data.host_overrides.map((h, i) => `
                        <tr>
                            <td style="font-weight:500">${escapeHtml(h.hostname)}</td>
                            <td style="font-family:var(--ff-mono);font-size:12px">${h.ip}</td>
                            <td><button class="btn btn-sm btn-ghost host-delete" data-index="${i}" style="color:var(--c-danger)">${icons.get('close', 13)}</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : '<p style="text-align:center;color:var(--c-text-muted);padding:var(--sp-sm)">No host overrides</p>'}
        <div style="display:flex;gap:var(--sp-sm);margin-top:var(--sp-md);align-items:flex-end">
            <div class="form-group" style="margin:0;flex:1"><input type="text" class="form-input" id="host-name" placeholder="Hostname" style="font-size:12px"></div>
            <div class="form-group" style="margin:0;flex:1"><input type="text" class="form-input" id="host-ip" placeholder="IP Address" style="font-size:12px"></div>
            <button class="btn btn-ghost" id="host-add">${icons.get('add', 14)} Add</button>
        </div>
    </div>

    <div style="display:flex;justify-content:flex-end">
        <button class="btn btn-primary" id="dns-save-btn">Save & Apply</button>
    </div>
    `;

    
    
    _container = document.querySelector("#page-content");
    
    return html;
}

function bindEvents(el) {
    // Peer DNS toggle
    el.querySelector('#dns-peer').addEventListener('change', e => {
        el.querySelector('#dns-manual-section').style.opacity = e.target.checked ? '0.5' : '';
        el.querySelector('#dns-manual-section').style.pointerEvents = e.target.checked ? 'none' : '';
    });

    // DoT toggle
    el.querySelector('#dns-dot').addEventListener('change', e => {
        const config = el.querySelector('#dot-config');
        config.style.opacity = e.target.checked ? '' : '0.5';
        config.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Add forwarding rule
    el.querySelector('#fwd-add').addEventListener('click', () => {
        const domain = el.querySelector('#fwd-domain').value.trim();
        const server = el.querySelector('#fwd-server').value.trim();
        if (!domain || !server) { toast.error('Both domain and server are required'); return; }
        _data.forwarding_rules.push({ domain, server });
        el.querySelector('#fwd-domain').value = '';
        el.querySelector('#fwd-server').value = '';
        rerender();
    });

    // Delete forwarding rule
    el.addEventListener('click', e => {
        const btn = e.target.closest('.fwd-delete');
        if (btn) { _data.forwarding_rules.splice(parseInt(btn.dataset.index), 1); rerender(); }
    });

    // Add host override
    el.querySelector('#host-add').addEventListener('click', () => {
        const hostname = el.querySelector('#host-name').value.trim();
        const ip = el.querySelector('#host-ip').value.trim();
        if (!hostname || !ip) { toast.error('Both hostname and IP are required'); return; }
        _data.host_overrides.push({ hostname, ip });
        el.querySelector('#host-name').value = '';
        el.querySelector('#host-ip').value = '';
        rerender();
    });

    // Delete host override
    el.addEventListener('click', e => {
        const btn = e.target.closest('.host-delete');
        if (btn) { _data.host_overrides.splice(parseInt(btn.dataset.index), 1); rerender(); }
    });

    el.querySelector('#dns-save-btn').addEventListener('click', saveAndApply);
}

async function rerender() {
    const newEl = await render();
    _container.parentNode?.replaceChild(newEl, _container);
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#dns-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.config', 'dns_save', {
            primary_dns: _container.querySelector('#dns-primary').value.trim(),
            secondary_dns: _container.querySelector('#dns-secondary').value.trim(),
            use_peer_dns: _container.querySelector('#dns-peer').checked,
            rebind_protection: _container.querySelector('#dns-rebind').checked,
            dns_over_tls: _container.querySelector('#dns-dot').checked,
            dot_server: _container.querySelector('#dns-dot-server').value.trim(),
            local_domain: _container.querySelector('#dns-local-domain').value.trim(),
            forwarding_rules: _data.forwarding_rules,
            host_overrides: _data.host_overrides,
        });
        toast.success('DNS configuration saved and applied');
    } catch (e) {
        toast.error('Failed to save: ' + e.message);
    }

    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save & Apply';
}

function escapeHtml(str) { return str ? str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') : ''; }
export function cleanup() { _container = null; _data = null; }

export function init() {
    _container = document.querySelector('#page-content');
    if (_container) bindEvents(_container);
}
