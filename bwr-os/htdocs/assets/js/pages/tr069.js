/* ═══════════════════════════════════════════════════════════════
   BWR_OS — TR069 Settings Page (Service > TR069)
   CWMP client configuration for remote device management.
   Supports Friendly, ACSSystem, OpenACS platforms.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;

/* ── Platform Presets ───────────────────────────────────────── */
const PLATFORM_PRESETS = {
    custom:    { name: 'Custom',     url: '',                                    port: '7547' },
    friendly:  { name: 'Friendly',   url: 'https://acs.friendly-tech.com/ACS',   port: '7547' },
    acsystem:  { name: 'ACSSystem',  url: 'https://acs.acsystem.com/cwmp',       port: '7547' },
    openacs:   { name: 'OpenACS',    url: 'http://your-server:8080/openacs/acs',  port: '7547' },
};

/* ── Mock Data ──────────────────────────────────────────────── */
function getMockData() {
    return {
        enabled: false,
        platform: 'custom',
        acs_url: '',
        acs_username: '',
        acs_password: '',
        periodic_enabled: true,
        periodic_interval: '300',
        // Connection request (from ACS to device)
        cr_enabled: true,
        cr_port: '7547',
        cr_username: '',
        cr_password: '',
        // Device identification
        manufacturer: 'Bitswaving',
        oui: '',
        serial_number: '',
        product_class: 'BWR352',
    };
}

async function fetchData() {
    try {
        _data = await api.call('bwr.svcconfig', 'tr069_get');
    } catch (e) {
        _data = getMockData();
    }
    return _data;
}

/* ── Render ──────────────────────────────────────────────────── */
export async function render() {
    const d = await fetchData();
    const preset = PLATFORM_PRESETS[d.platform] || PLATFORM_PRESETS.custom;

    return `<div id="page-content" class="page-content">
        <div class="page-header">
            <h1>${icons.get('cloud', 22)} TR-069 Settings</h1>
            <p class="page-desc">Configure CWMP (CPE WAN Management Protocol) for remote device management via an ACS platform.</p>
        </div>

        <div class="card">
            <div class="card-header">
                <h3>TR-069 Client</h3>
                <label class="toggle-switch">
                    <input type="checkbox" id="tr069-enabled" ${d.enabled ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            </div>

            <div id="tr069-config" style="${d.enabled ? '' : 'opacity:0.5;pointer-events:none'}">

                <div class="form-section-title">ACS Platform</div>
                <div class="form-group" style="margin-bottom:var(--sp-md)">
                    <label class="form-label">Platform Preset</label>
                    <select class="form-select" id="tr069-platform" style="max-width:300px">
                        ${Object.entries(PLATFORM_PRESETS).map(([k, v]) =>
                            `<option value="${k}" ${d.platform === k ? 'selected' : ''}>${v.name}</option>`
                        ).join('')}
                    </select>
                    <small class="form-hint">Select a known platform to auto-fill the ACS URL, or choose Custom.</small>
                </div>

                <div class="form-grid">
                    <div class="form-group" style="grid-column: 1 / -1">
                        <label class="form-label">ACS URL <span class="required">*</span></label>
                        <input type="text" class="form-input" id="tr069-acs-url"
                            value="${escapeHtml(d.acs_url)}" placeholder="https://acs.example.com/cwmp">
                    </div>
                    <div class="form-group">
                        <label class="form-label">ACS Username</label>
                        <input type="text" class="form-input" id="tr069-acs-user"
                            value="${escapeHtml(d.acs_username)}" placeholder="Optional">
                    </div>
                    <div class="form-group">
                        <label class="form-label">ACS Password</label>
                        <div class="input-group">
                            <input type="password" class="form-input" id="tr069-acs-pass"
                                value="${escapeHtml(d.acs_password)}" placeholder="Optional">
                            <button class="btn btn-icon" id="tr069-acs-pw-toggle" title="Show/Hide">
                                ${icons.get('eye', 14)}
                            </button>
                        </div>
                    </div>
                </div>

                <div class="form-section-title" style="margin-top:var(--sp-lg)">Periodic Inform</div>
                <div class="form-group" style="margin-bottom:var(--sp-md)">
                    <label class="toggle-inline">
                        <input type="checkbox" id="tr069-periodic" ${d.periodic_enabled ? 'checked' : ''}>
                        <span>Enable periodic inform</span>
                    </label>
                </div>
                <div id="tr069-periodic-config" style="${d.periodic_enabled ? '' : 'opacity:0.5;pointer-events:none'}">
                    <div class="form-group">
                        <label class="form-label">Interval (seconds)</label>
                        <input type="number" class="form-input" id="tr069-periodic-interval"
                            value="${escapeHtml(d.periodic_interval)}" placeholder="300" min="30" max="86400"
                            style="max-width:200px">
                        <small class="form-hint">How often the device contacts the ACS (30–86400 seconds).</small>
                    </div>
                </div>

                <div class="form-section-title" style="margin-top:var(--sp-lg)">Connection Request</div>
                <p class="form-hint" style="margin-bottom:var(--sp-sm)">
                    Allows the ACS platform to initiate a connection to this device.
                </p>
                <div class="form-group" style="margin-bottom:var(--sp-md)">
                    <label class="toggle-inline">
                        <input type="checkbox" id="tr069-cr-enabled" ${d.cr_enabled ? 'checked' : ''}>
                        <span>Accept connection requests</span>
                    </label>
                </div>
                <div id="tr069-cr-config" style="${d.cr_enabled ? '' : 'opacity:0.5;pointer-events:none'}">
                    <div class="form-grid">
                        <div class="form-group">
                            <label class="form-label">Listen Port</label>
                            <input type="number" class="form-input" id="tr069-cr-port"
                                value="${escapeHtml(d.cr_port)}" placeholder="7547" min="1" max="65535">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Username</label>
                            <input type="text" class="form-input" id="tr069-cr-user"
                                value="${escapeHtml(d.cr_username)}" placeholder="Optional">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Password</label>
                            <input type="password" class="form-input" id="tr069-cr-pass"
                                value="${escapeHtml(d.cr_password)}" placeholder="Optional">
                        </div>
                    </div>
                </div>

                <div class="form-section-title" style="margin-top:var(--sp-lg)">Device Identification</div>
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">Manufacturer</label>
                        <input type="text" class="form-input" id="tr069-manufacturer"
                            value="${escapeHtml(d.manufacturer)}" placeholder="Bitswaving" readonly>
                    </div>
                    <div class="form-group">
                        <label class="form-label">OUI</label>
                        <input type="text" class="form-input" id="tr069-oui"
                            value="${escapeHtml(d.oui)}" placeholder="Auto-detected from WAN MAC">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Product Class</label>
                        <input type="text" class="form-input" id="tr069-product-class"
                            value="${escapeHtml(d.product_class)}" placeholder="BWR352" readonly>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Serial Number</label>
                        <input type="text" class="form-input" id="tr069-serial"
                            value="${escapeHtml(d.serial_number)}" placeholder="Auto-detected from device SN" readonly>
                    </div>
                </div>
            </div>
        </div>

        <div class="form-actions" style="margin-top:var(--sp-lg)">
            <button class="btn btn-primary" id="tr069-save-btn">Save & Apply</button>
        </div>
    </div>`;
}

/* ── Init (event binding) ────────────────────────────────────── */
export function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Enable/disable
    _container.querySelector('#tr069-enabled').addEventListener('change', e => {
        const cfg = _container.querySelector('#tr069-config');
        cfg.style.opacity = e.target.checked ? '' : '0.5';
        cfg.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Platform preset
    _container.querySelector('#tr069-platform').addEventListener('change', e => {
        const preset = PLATFORM_PRESETS[e.target.value];
        if (preset && preset.url) {
            _container.querySelector('#tr069-acs-url').value = preset.url;
            _container.querySelector('#tr069-cr-port').value = preset.port;
        }
    });

    // Password toggle
    _container.querySelector('#tr069-acs-pw-toggle').addEventListener('click', () => {
        const pw = _container.querySelector('#tr069-acs-pass');
        pw.type = pw.type === 'password' ? 'text' : 'password';
    });

    // Periodic inform toggle
    _container.querySelector('#tr069-periodic').addEventListener('change', e => {
        const cfg = _container.querySelector('#tr069-periodic-config');
        cfg.style.opacity = e.target.checked ? '' : '0.5';
        cfg.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Connection request toggle
    _container.querySelector('#tr069-cr-enabled').addEventListener('change', e => {
        const cfg = _container.querySelector('#tr069-cr-config');
        cfg.style.opacity = e.target.checked ? '' : '0.5';
        cfg.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Save
    _container.querySelector('#tr069-save-btn').addEventListener('click', saveAndApply);
}

/* ── Actions ─────────────────────────────────────────────────── */
function collectFormData() {
    return {
        enabled:            _container.querySelector('#tr069-enabled').checked,
        platform:           _container.querySelector('#tr069-platform').value,
        acs_url:            _container.querySelector('#tr069-acs-url').value.trim(),
        acs_username:       _container.querySelector('#tr069-acs-user').value.trim(),
        acs_password:       _container.querySelector('#tr069-acs-pass').value.trim(),
        periodic_enabled:   _container.querySelector('#tr069-periodic').checked,
        periodic_interval:  _container.querySelector('#tr069-periodic-interval').value.trim(),
        cr_enabled:         _container.querySelector('#tr069-cr-enabled').checked,
        cr_port:            _container.querySelector('#tr069-cr-port').value.trim(),
        cr_username:        _container.querySelector('#tr069-cr-user').value.trim(),
        cr_password:        _container.querySelector('#tr069-cr-pass').value.trim(),
        oui:                _container.querySelector('#tr069-oui').value.trim(),
    };
}

async function saveAndApply() {
    const d = collectFormData();
    if (d.enabled && !d.acs_url) { toast.error('ACS URL is required'); return; }
    if (d.periodic_enabled) {
        const iv = +d.periodic_interval;
        if (isNaN(iv) || iv < 30 || iv > 86400) { toast.error('Periodic interval must be 30–86400 seconds'); return; }
    }

    const btn = _container.querySelector('#tr069-save-btn');
    btn.disabled = true;
    btn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.svcconfig', 'tr069_set', d);
        toast.success('TR-069 configuration saved');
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
}
