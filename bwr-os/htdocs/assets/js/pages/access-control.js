/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Access Control Page
   System → Access Control
   
   Features:
   - Web access settings (HTTP/HTTPS ports, redirect)
   - SSH access settings (port, root login)
   - Remote access toggle (WAN-side)
   - IP whitelist
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let config = {};
    try {
        config = await api.getAccessConfig();
    } catch (e) {
        console.warn('[AccessCtrl] Failed to load config:', e);
    }

    const httpPort = config.http_port || '80';
    const httpsPort = config.https_port || '443';
    const httpsRedirect = config.https_redirect !== false;
    const sshEnabled = config.ssh_enabled !== false;
    const sshPort = config.ssh_port || '22';
    const sshRootLogin = config.ssh_root_login !== false;
    const remoteWeb = config.remote_web === true;
    const remoteSsh = config.remote_ssh === true;
    const webWhitelist = config.web_whitelist || '';
    const sshWhitelist = config.ssh_whitelist || '';

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('process', 22)} Access Control</h1>
        <p class="page-description">Configure web UI, SSH access, and remote management settings</p>
    </div>

    <!-- Web Access -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Web Access</span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px;max-width:600px">
                <div class="form-group">
                    <label class="form-label">HTTP Port</label>
                    <input type="number" class="form-input" id="ac-http-port" value="${httpPort}" min="1" max="65535">
                </div>
                <div class="form-group">
                    <label class="form-label">HTTPS Port</label>
                    <input type="number" class="form-input" id="ac-https-port" value="${httpsPort}" min="1" max="65535">
                </div>
            </div>
            <div class="form-group" style="margin-top:8px">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                    <input type="checkbox" id="ac-https-redirect" ${httpsRedirect ? 'checked' : ''}>
                    <span class="form-label" style="margin:0">Redirect HTTP to HTTPS</span>
                </label>
                <div class="form-hint">Automatically redirect insecure HTTP requests to HTTPS</div>
            </div>
            <div class="form-group" style="max-width:600px">
                <label class="form-label">Allowed IP Addresses (optional)</label>
                <input type="text" class="form-input" id="ac-web-whitelist" value="${webWhitelist}" placeholder="e.g. 192.168.1.0/24, 10.0.0.5">
                <div class="form-hint">Comma-separated. Leave empty to allow all LAN clients.</div>
            </div>
        </div>
    </div>

    <!-- SSH Access -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} SSH Access</span>
            <label class="toggle-switch">
                <input type="checkbox" id="ac-ssh-enabled" ${sshEnabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </div>
        <div id="ac-ssh-config" class="card-body" style="display:${sshEnabled ? '' : 'none'}">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px;max-width:600px">
                <div class="form-group">
                    <label class="form-label">SSH Port</label>
                    <input type="number" class="form-input" id="ac-ssh-port" value="${sshPort}" min="1" max="65535">
                </div>
            </div>
            <div class="form-group" style="margin-top:8px">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                    <input type="checkbox" id="ac-ssh-root" ${sshRootLogin ? 'checked' : ''}>
                    <span class="form-label" style="margin:0">Allow root login</span>
                </label>
            </div>
            <div class="form-group" style="max-width:600px">
                <label class="form-label">Allowed IP Addresses (optional)</label>
                <input type="text" class="form-input" id="ac-ssh-whitelist" value="${sshWhitelist}" placeholder="e.g. 192.168.1.0/24">
                <div class="form-hint">Comma-separated. Leave empty to allow all LAN clients.</div>
            </div>
        </div>
    </div>

    <!-- Remote Access (WAN side) -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('cellular', 16)} Remote Access (WAN)</span>
        </div>
        <div class="card-body">
            <div style="padding:12px;background:var(--color-danger-bg, #fef2f2);border-radius:6px;margin-bottom:16px;font-size:0.85rem;color:var(--color-danger, #ef4444)">
                <strong>Warning:</strong> Enabling remote access exposes the device to the internet. Use strong passwords and consider IP whitelisting.
            </div>
            <div class="form-group">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                    <input type="checkbox" id="ac-remote-web" ${remoteWeb ? 'checked' : ''}>
                    <span class="form-label" style="margin:0">Allow web access from WAN</span>
                </label>
            </div>
            <div class="form-group">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                    <input type="checkbox" id="ac-remote-ssh" ${remoteSsh ? 'checked' : ''}>
                    <span class="form-label" style="margin:0">Allow SSH access from WAN</span>
                </label>
            </div>
        </div>
    </div>

    <!-- Save -->
    <div style="display:flex;gap:8px">
        <button class="btn btn-primary" id="ac-save-btn">Save &amp; Apply</button>
        <button class="btn btn-outline" id="ac-reset-btn">Reset</button>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // SSH enable/disable toggle
    const sshToggle = _container.querySelector('#ac-ssh-enabled');
    if (sshToggle) {
        sshToggle.addEventListener('change', function() {
            _container.querySelector('#ac-ssh-config').style.display = this.checked ? '' : 'none';
        });
    }

    // Save
    const saveBtn = _container.querySelector('#ac-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveAccessConfig);

    // Reset
    const resetBtn = _container.querySelector('#ac-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', function() {
        window.location.hash = '#/access-control';
    });
}

async function saveAccessConfig() {
    const data = {
        http_port:       document.querySelector('#ac-http-port').value,
        https_port:      document.querySelector('#ac-https-port').value,
        https_redirect:  document.querySelector('#ac-https-redirect').checked,
        ssh_enabled:     document.querySelector('#ac-ssh-enabled').checked,
        ssh_port:        document.querySelector('#ac-ssh-port').value,
        ssh_root_login:  document.querySelector('#ac-ssh-root').checked,
        remote_web:      document.querySelector('#ac-remote-web').checked,
        remote_ssh:      document.querySelector('#ac-remote-ssh').checked,
        web_whitelist:   document.querySelector('#ac-web-whitelist').value.trim(),
        ssh_whitelist:   document.querySelector('#ac-ssh-whitelist').value.trim(),
    };

    // Validate ports
    for (const key of ['http_port', 'https_port', 'ssh_port']) {
        const p = parseInt(data[key]);
        if (isNaN(p) || p < 1 || p > 65535) {
            toast.error('Invalid port number for ' + key.replace('_', ' ') + '.');
            return;
        }
    }

    try {
        await api.saveConfig('access_control', data);
        toast.success('Access control settings saved. Services restarting...');
    } catch (e) {
        toast.error('Failed to save access control settings.');
    }
}

function cleanup() { _container = null; }

export { render, init, cleanup };
