/* ═══════════════════════════════════════════════════════════════
   BWR_OS — WAN/LAN Settings Page (Interface > WAN/LAN)
   Configure the shared port: WAN, LAN, or WiFi Client mode.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;

function getMockData() {
    return {
        enabled: true,
        mode: 'wan',           // 'wan' | 'lan' | 'wifi_client'
        wan: {
            proto: 'dhcp',     // 'dhcp' | 'static' | 'pppoe'
            ipaddr: '',
            netmask: '255.255.255.0',
            gateway: '',
            dns1: '',
            dns2: '',
            pppoe_user: '',
            pppoe_pass: '',
            mtu: 1500,
        },
        lan: {
            ipaddr: '192.168.2.1',
            netmask: '255.255.255.0',
        },
        wifi_client: {
            ssid: '',
            encryption: 'psk2',
            key: '',
        },
        status: {
            connected: true,
            uptime: 86400,
            ip: '10.0.0.100',
            gateway: '10.0.0.1',
            dns: '10.0.0.1',
            mac: 'AA:BB:CC:DD:EE:FF',
            speed: '100Mbps Full',
            rx: '184.72 MB',
            tx: '633.64 MB',
        }
    };
}

async function fetchData() {
    try { _data = await api.call('bwr.config', 'wanlan_status'); }
    catch (e) { _data = getMockData(); }
    return _data;
}

function escapeHtml(str) { return str ? str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') : ''; }

/* ── WAN Config Section ─────────────────────────────────────── */
function renderWanConfig(wan) {
    const proto = wan.proto || 'dhcp';
    return `
    <div class="form-group">
        <label class="form-label">Connection Type</label>
        <select class="form-input" id="wan-proto" style="max-width:250px">
            <option value="dhcp" ${proto === 'dhcp' ? 'selected' : ''}>DHCP (Automatic)</option>
            <option value="static" ${proto === 'static' ? 'selected' : ''}>Static IP</option>
            <option value="pppoe" ${proto === 'pppoe' ? 'selected' : ''}>PPPoE</option>
        </select>
    </div>

    <!-- Static IP fields -->
    <div id="wan-static-fields" style="${proto === 'static' ? '' : 'display:none'}">
        <div style="display:grid;grid-template-columns:2fr 1fr;gap:var(--sp-md)">
            <div class="form-group"><label class="form-label">IP Address</label><input type="text" class="form-input" id="wan-ipaddr" value="${escapeHtml(wan.ipaddr)}" placeholder="e.g. 10.0.0.100"></div>
            <div class="form-group"><label class="form-label">Netmask</label><input type="text" class="form-input" id="wan-netmask" value="${wan.netmask}" placeholder="255.255.255.0"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:var(--sp-md)">
            <div class="form-group"><label class="form-label">Gateway</label><input type="text" class="form-input" id="wan-gateway" value="${escapeHtml(wan.gateway)}" placeholder="e.g. 10.0.0.1"></div>
            <div class="form-group"><label class="form-label">DNS 1</label><input type="text" class="form-input" id="wan-dns1" value="${escapeHtml(wan.dns1)}" placeholder="8.8.8.8"></div>
            <div class="form-group"><label class="form-label">DNS 2</label><input type="text" class="form-input" id="wan-dns2" value="${escapeHtml(wan.dns2)}" placeholder="8.8.4.4"></div>
        </div>
    </div>

    <!-- PPPoE fields -->
    <div id="wan-pppoe-fields" style="${proto === 'pppoe' ? '' : 'display:none'}">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
            <div class="form-group"><label class="form-label">PPPoE Username</label><input type="text" class="form-input" id="wan-pppoe-user" value="${escapeHtml(wan.pppoe_user)}" placeholder="username"></div>
            <div class="form-group"><label class="form-label">PPPoE Password</label><input type="password" class="form-input" id="wan-pppoe-pass" value="${escapeHtml(wan.pppoe_pass)}" placeholder="password"></div>
        </div>
    </div>

    <div class="form-group">
        <label class="form-label">MTU</label>
        <input type="number" class="form-input" id="wan-mtu" value="${wan.mtu || 1500}" min="576" max="1500" style="max-width:120px">
    </div>`;
}

/* ── LAN Config Section ─────────────────────────────────────── */
function renderLanConfig(lan) {
    return `
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:var(--sp-md)">
        <div class="form-group"><label class="form-label">IP Address</label><input type="text" class="form-input" id="lan-ipaddr" value="${escapeHtml(lan.ipaddr)}" placeholder="192.168.2.1"></div>
        <div class="form-group"><label class="form-label">Netmask</label><input type="text" class="form-input" id="lan-netmask" value="${lan.netmask}" placeholder="255.255.255.0"></div>
    </div>`;
}

/* ── WiFi Client Config ─────────────────────────────────────── */
function renderWifiClientConfig(wc) {
    return `
    <div class="form-group"><label class="form-label">SSID</label><input type="text" class="form-input" id="wc-ssid" value="${escapeHtml(wc.ssid)}" placeholder="Network name" style="max-width:300px"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-md)">
        <div class="form-group">
            <label class="form-label">Encryption</label>
            <select class="form-input" id="wc-encryption">
                <option value="psk2" ${wc.encryption === 'psk2' ? 'selected' : ''}>WPA2-PSK</option>
                <option value="psk" ${wc.encryption === 'psk' ? 'selected' : ''}>WPA-PSK</option>
                <option value="sae" ${wc.encryption === 'sae' ? 'selected' : ''}>WPA3-SAE</option>
                <option value="none" ${wc.encryption === 'none' ? 'selected' : ''}>None (Open)</option>
            </select>
        </div>
        <div class="form-group"><label class="form-label">Password</label><input type="password" class="form-input" id="wc-key" value="${escapeHtml(wc.key)}" placeholder="WiFi password"></div>
    </div>
    <button class="btn btn-sm btn-ghost" id="wc-scan-btn" style="margin-top:var(--sp-sm)">${icons.get('search', 14)} Scan Networks</button>`;
}

export async function render() {
    await fetchData();

    const modeCards = [
        { id: 'wan', label: 'WAN', desc: 'Use as internet uplink (DHCP/Static/PPPoE)', icon: 'port' },
        { id: 'lan', label: 'LAN', desc: 'Use as additional LAN port', icon: 'ethernet' },
        { id: 'wifi_client', label: 'WiFi Client', desc: 'Connect to upstream WiFi network', icon: 'wifi' },
    ];

    const s = _data.status || {};

    const html = `
    <div class="page-header">
        <h1 class="page-title">${icons.get('port', 22)} WAN/LAN Port</h1>
        <p class="page-subtitle">Configure the WAN/LAN shared port operating mode</p>
    </div>

    <!-- Enable/Disable -->
    <div class="card" style="margin-bottom:var(--sp-lg)">
        <div style="display:flex;align-items:center;justify-content:space-between">
            <div>
                <div style="font-weight:600;font-size:15px">Port Status</div>
                <div style="font-size:13px;color:var(--c-text-muted);margin-top:2px">Enable or disable the WAN/LAN port</div>
            </div>
            <label class="toggle">
                <input type="checkbox" id="wanlan-enabled" ${_data.enabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </div>
    </div>

    <div id="wanlan-config" style="${_data.enabled ? '' : 'opacity:0.5;pointer-events:none'}">
        <!-- Mode Selection -->
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--sp-md);margin-bottom:var(--sp-lg)">
            ${modeCards.map(m => `
                <div class="card mode-card ${_data.mode === m.id ? 'selected' : ''}" data-mode="${m.id}"
                     style="cursor:pointer;text-align:center;padding:var(--sp-lg);transition:all 0.2s;${_data.mode === m.id ? 'border-color:var(--c-primary);background:var(--c-primary-bg, rgba(59,130,246,0.05))' : ''}">
                    <div style="margin-bottom:var(--sp-sm)">${icons.get(m.icon, 28)}</div>
                    <div style="font-weight:600;font-size:14px">${m.label}</div>
                    <div style="font-size:11px;color:var(--c-text-muted);margin-top:4px">${m.desc}</div>
                </div>
            `).join('')}
        </div>

        <!-- Mode-specific Config -->
        <div class="card" style="margin-bottom:var(--sp-lg)">
            <h3 style="margin:0 0 var(--sp-lg);font-size:14px;font-weight:600">${_data.mode === 'wan' ? 'WAN Configuration' : _data.mode === 'lan' ? 'LAN Configuration' : 'WiFi Client Configuration'}</h3>
            <div id="mode-config-area">
                ${_data.mode === 'wan' ? renderWanConfig(_data.wan) : ''}
                ${_data.mode === 'lan' ? renderLanConfig(_data.lan) : ''}
                ${_data.mode === 'wifi_client' ? renderWifiClientConfig(_data.wifi_client) : ''}
            </div>
        </div>

        <!-- Current Status -->
        ${_data.enabled && s.connected ? `
        <div class="card" style="margin-bottom:var(--sp-lg);background:var(--c-bg)">
            <h3 style="margin:0 0 var(--sp-md);font-size:13px;font-weight:600;color:var(--c-text-secondary)">Current Connection Status</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:var(--sp-md);font-size:13px">
                <div><span style="color:var(--c-text-muted)">Status:</span> <span style="color:var(--c-success);font-weight:500">Connected</span></div>
                <div><span style="color:var(--c-text-muted)">IP:</span> <span style="font-family:var(--ff-mono);font-size:12px">${s.ip}</span></div>
                <div><span style="color:var(--c-text-muted)">Gateway:</span> <span style="font-family:var(--ff-mono);font-size:12px">${s.gateway}</span></div>
                <div><span style="color:var(--c-text-muted)">DNS:</span> <span style="font-family:var(--ff-mono);font-size:12px">${s.dns}</span></div>
                <div><span style="color:var(--c-text-muted)">MAC:</span> <span style="font-family:var(--ff-mono);font-size:12px">${s.mac}</span></div>
                <div><span style="color:var(--c-text-muted)">Speed:</span> ${s.speed}</div>
                <div><span style="color:var(--c-text-muted)">TX:</span> ${s.tx}</div>
                <div><span style="color:var(--c-text-muted)">RX:</span> ${s.rx}</div>
            </div>
        </div>
        ` : ''}
    </div>

    <div style="display:flex;justify-content:flex-end">
        <button class="btn btn-primary" id="wanlan-save-btn">Save & Apply</button>
    </div>
    `;

    
    
    _container = document.querySelector("#page-content");
    
    return html;
}

function bindEvents(el) {
    // Enable toggle
    el.querySelector('#wanlan-enabled').addEventListener('change', e => {
        _data.enabled = e.target.checked;
        const config = el.querySelector('#wanlan-config');
        config.style.opacity = e.target.checked ? '' : '0.5';
        config.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Mode selection cards
    el.querySelectorAll('.mode-card').forEach(card => {
        card.addEventListener('click', () => {
            _data.mode = card.dataset.mode;
            // Re-render the whole page to update mode config
            render().then(newEl => {
                el.parentNode?.replaceChild(newEl, el);
            });
        });
    });

    // WAN proto change
    const protoSelect = el.querySelector('#wan-proto');
    if (protoSelect) {
        protoSelect.addEventListener('change', () => {
            const proto = protoSelect.value;
            const staticF = el.querySelector('#wan-static-fields');
            const pppoeF = el.querySelector('#wan-pppoe-fields');
            if (staticF) staticF.style.display = proto === 'static' ? '' : 'none';
            if (pppoeF) pppoeF.style.display = proto === 'pppoe' ? '' : 'none';
        });
    }

    // Save
    el.querySelector('#wanlan-save-btn').addEventListener('click', saveAndApply);
}

async function saveAndApply() {
    const saveBtn = _container.querySelector('#wanlan-save-btn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    // Collect current values from DOM
    const config = { enabled: _data.enabled, mode: _data.mode };

    if (_data.mode === 'wan') {
        const proto = _container.querySelector('#wan-proto')?.value || 'dhcp';
        config.wan = {
            proto,
            ipaddr: _container.querySelector('#wan-ipaddr')?.value || '',
            netmask: _container.querySelector('#wan-netmask')?.value || '255.255.255.0',
            gateway: _container.querySelector('#wan-gateway')?.value || '',
            dns1: _container.querySelector('#wan-dns1')?.value || '',
            dns2: _container.querySelector('#wan-dns2')?.value || '',
            pppoe_user: _container.querySelector('#wan-pppoe-user')?.value || '',
            pppoe_pass: _container.querySelector('#wan-pppoe-pass')?.value || '',
            mtu: parseInt(_container.querySelector('#wan-mtu')?.value) || 1500,
        };
    } else if (_data.mode === 'lan') {
        config.lan = {
            ipaddr: _container.querySelector('#lan-ipaddr')?.value || '',
            netmask: _container.querySelector('#lan-netmask')?.value || '255.255.255.0',
        };
    } else if (_data.mode === 'wifi_client') {
        config.wifi_client = {
            ssid: _container.querySelector('#wc-ssid')?.value || '',
            encryption: _container.querySelector('#wc-encryption')?.value || 'psk2',
            key: _container.querySelector('#wc-key')?.value || '',
        };
    }

    try {
        await api.call('bwr.config', 'wanlan_save', config);
        toast.success('WAN/LAN configuration saved and applied');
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
