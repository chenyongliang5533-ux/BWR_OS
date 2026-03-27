/* ═══════════════════════════════════════════════════════════════
   BWR_OS — SMTP Settings Page (Service > SMTP)
   Configure SMTP server for alert/notification emails.
   Test button sends a verification email.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _data = null;

/* ── Mock Data ──────────────────────────────────────────────── */
function getMockData() {
    return {
        enabled: false,
        server: '',
        port: '587',
        security: 'starttls',   // none | ssl | starttls
        auth: true,
        username: '',
        password: '',
        sender_name: 'BWR352 Router',
        sender_email: '',
        recipient: '',
    };
}

async function fetchData() {
    try {
        _data = await api.call('bwr.svcconfig', 'smtp_get');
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
            <h1>${icons.get('mail', 22)} SMTP Settings</h1>
            <p class="page-desc">Configure outgoing email server for alert notifications and event reports.</p>
        </div>

        <div class="card">
            <div class="card-header">
                <h3>SMTP Configuration</h3>
                <label class="toggle-switch">
                    <input type="checkbox" id="smtp-enabled" ${d.enabled ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            </div>

            <div id="smtp-config" style="${d.enabled ? '' : 'opacity:0.5;pointer-events:none'}">
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">SMTP Server <span class="required">*</span></label>
                        <input type="text" class="form-input" id="smtp-server"
                            value="${escapeHtml(d.server)}" placeholder="smtp.gmail.com">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Port <span class="required">*</span></label>
                        <input type="number" class="form-input" id="smtp-port"
                            value="${escapeHtml(d.port)}" placeholder="587" min="1" max="65535">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Security</label>
                        <select class="form-select" id="smtp-security">
                            <option value="none" ${d.security === 'none' ? 'selected' : ''}>None</option>
                            <option value="ssl" ${d.security === 'ssl' ? 'selected' : ''}>SSL/TLS</option>
                            <option value="starttls" ${d.security === 'starttls' ? 'selected' : ''}>STARTTLS</option>
                        </select>
                    </div>
                </div>

                <div class="form-section-title" style="margin-top:var(--sp-lg)">Authentication</div>
                <div class="form-group" style="margin-bottom:var(--sp-md)">
                    <label class="toggle-inline">
                        <input type="checkbox" id="smtp-auth" ${d.auth ? 'checked' : ''}>
                        <span>Require authentication</span>
                    </label>
                </div>
                <div id="smtp-auth-fields" style="${d.auth ? '' : 'opacity:0.5;pointer-events:none'}">
                    <div class="form-grid">
                        <div class="form-group">
                            <label class="form-label">Username</label>
                            <input type="text" class="form-input" id="smtp-username"
                                value="${escapeHtml(d.username)}" placeholder="user@gmail.com">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Password</label>
                            <div class="input-group">
                                <input type="password" class="form-input" id="smtp-password"
                                    value="${escapeHtml(d.password)}" placeholder="App password">
                                <button class="btn btn-icon" id="smtp-pw-toggle" title="Show/Hide password">
                                    ${icons.get('eye', 14)}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="form-section-title" style="margin-top:var(--sp-lg)">Sender / Recipient</div>
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">Sender Name</label>
                        <input type="text" class="form-input" id="smtp-sender-name"
                            value="${escapeHtml(d.sender_name)}" placeholder="BWR352 Router">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Sender Email <span class="required">*</span></label>
                        <input type="email" class="form-input" id="smtp-sender-email"
                            value="${escapeHtml(d.sender_email)}" placeholder="router@example.com">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Default Recipient <span class="required">*</span></label>
                        <input type="email" class="form-input" id="smtp-recipient"
                            value="${escapeHtml(d.recipient)}" placeholder="admin@example.com">
                        <small class="form-hint">Alert emails will be sent to this address by default.</small>
                    </div>
                </div>

                <div class="form-actions" style="margin-top:var(--sp-lg)">
                    <button class="btn btn-secondary" id="smtp-test-btn">
                        ${icons.get('mail', 14)} Send Test Email
                    </button>
                </div>
            </div>
        </div>

        <div class="form-actions" style="margin-top:var(--sp-lg)">
            <button class="btn btn-primary" id="smtp-save-btn">Save & Apply</button>
        </div>
    </div>`;
}

/* ── Init (event binding) ────────────────────────────────────── */
export function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Enable/disable toggle
    _container.querySelector('#smtp-enabled').addEventListener('change', e => {
        const cfg = _container.querySelector('#smtp-config');
        cfg.style.opacity = e.target.checked ? '' : '0.5';
        cfg.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Auth toggle
    _container.querySelector('#smtp-auth').addEventListener('change', e => {
        const fields = _container.querySelector('#smtp-auth-fields');
        fields.style.opacity = e.target.checked ? '' : '0.5';
        fields.style.pointerEvents = e.target.checked ? '' : 'none';
    });

    // Password visibility toggle
    _container.querySelector('#smtp-pw-toggle').addEventListener('click', () => {
        const pw = _container.querySelector('#smtp-password');
        pw.type = pw.type === 'password' ? 'text' : 'password';
    });

    // Test email button
    _container.querySelector('#smtp-test-btn').addEventListener('click', sendTestEmail);

    // Save
    _container.querySelector('#smtp-save-btn').addEventListener('click', saveAndApply);
}

/* ── Actions ─────────────────────────────────────────────────── */
function collectFormData() {
    return {
        enabled:      _container.querySelector('#smtp-enabled').checked,
        server:       _container.querySelector('#smtp-server').value.trim(),
        port:         _container.querySelector('#smtp-port').value.trim(),
        security:     _container.querySelector('#smtp-security').value,
        auth:         _container.querySelector('#smtp-auth').checked,
        username:     _container.querySelector('#smtp-username').value.trim(),
        password:     _container.querySelector('#smtp-password').value.trim(),
        sender_name:  _container.querySelector('#smtp-sender-name').value.trim(),
        sender_email: _container.querySelector('#smtp-sender-email').value.trim(),
        recipient:    _container.querySelector('#smtp-recipient').value.trim(),
    };
}

function validate(d) {
    if (!d.enabled) return true;
    if (!d.server) { toast.error('SMTP server address is required'); return false; }
    if (!d.port || +d.port < 1 || +d.port > 65535) { toast.error('Invalid port number'); return false; }
    if (!d.sender_email) { toast.error('Sender email is required'); return false; }
    if (!d.recipient) { toast.error('Recipient email is required'); return false; }
    return true;
}

async function sendTestEmail() {
    const d = collectFormData();
    if (!validate(d)) return;

    const btn = _container.querySelector('#smtp-test-btn');
    btn.disabled = true;
    btn.innerHTML = `${icons.get('loading', 14)} Sending...`;

    try {
        await api.call('bwr.svcconfig', 'smtp_test', d);
        toast.success('Test email sent successfully');
    } catch (e) {
        toast.error('Test failed: ' + e.message);
    }

    btn.disabled = false;
    btn.innerHTML = `${icons.get('mail', 14)} Send Test Email`;
}

async function saveAndApply() {
    const d = collectFormData();
    if (!validate(d)) return;

    const btn = _container.querySelector('#smtp-save-btn');
    btn.disabled = true;
    btn.innerHTML = `${icons.get('loading', 14)} Applying...`;

    try {
        await api.call('bwr.svcconfig', 'smtp_set', d);
        toast.success('SMTP configuration saved');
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
