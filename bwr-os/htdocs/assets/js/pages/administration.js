/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Administration Page
   System → Administration
   
   Features:
   - Change password with strength indicator
   - Session timeout settings
   - User info display
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;

/* ── Password strength helper ────────────────────────────────── */
function getPasswordStrength(pw) {
    if (!pw) return { score: 0, label: '', color: '' };
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^a-zA-Z0-9]/.test(pw)) score++;

    const levels = [
        { label: 'Very Weak', color: '#ef4444' },
        { label: 'Weak',      color: '#f97316' },
        { label: 'Fair',      color: '#f59e0b' },
        { label: 'Good',      color: '#22c55e' },
        { label: 'Strong',    color: '#16a34a' },
    ];
    const idx = Math.min(score, levels.length) - 1;
    if (idx < 0) return { score: 0, label: 'Too Short', color: '#ef4444' };
    return { score: score, label: levels[idx].label, color: levels[idx].color };
}

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let sysInfo = {};
    try {
        sysInfo = await api.getSystemInfo();
    } catch (e) {
        console.warn('[Admin] Failed to load system info:', e);
    }

    const hostname = sysInfo.hostname || 'OpenWrt';
    const uptime = sysInfo.uptime || '—';

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('process', 22)} Administration</h1>
        <p class="page-description">Manage user accounts, passwords, and session settings</p>
    </div>

    <!-- Current Session Info -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Current Session</span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px">
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Username</div>
                    <div style="font-weight:600;margin-top:2px">root</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Hostname</div>
                    <div style="font-weight:600;margin-top:2px">${hostname}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">System Uptime</div>
                    <div style="font-weight:600;margin-top:2px">${uptime}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Role</div>
                    <div style="font-weight:600;margin-top:2px">Administrator</div>
                </div>
            </div>
        </div>
    </div>

    <!-- Change Password -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Change Password</span>
        </div>
        <div class="card-body">
            <div style="max-width:420px">
                <div class="form-group">
                    <label class="form-label">Current Password</label>
                    <div style="position:relative">
                        <input type="password" class="form-input" id="admin-cur-pw" autocomplete="current-password">
                        <button type="button" class="pw-toggle-btn" data-target="admin-cur-pw"
                            style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--color-text-muted);padding:4px">
                            ${icons.get('device', 16)}
                        </button>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">New Password</label>
                    <div style="position:relative">
                        <input type="password" class="form-input" id="admin-new-pw" autocomplete="new-password">
                        <button type="button" class="pw-toggle-btn" data-target="admin-new-pw"
                            style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--color-text-muted);padding:4px">
                            ${icons.get('device', 16)}
                        </button>
                    </div>
                    <!-- Strength bar -->
                    <div style="margin-top:6px;display:flex;align-items:center;gap:8px">
                        <div style="flex:1;height:4px;background:var(--color-border, #e2e8f0);border-radius:2px;overflow:hidden">
                            <div id="admin-pw-strength-bar" style="height:100%;width:0%;border-radius:2px;transition:all 0.3s"></div>
                        </div>
                        <span id="admin-pw-strength-label" style="font-size:0.75rem;min-width:60px"></span>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Confirm New Password</label>
                    <input type="password" class="form-input" id="admin-confirm-pw" autocomplete="new-password">
                    <div id="admin-pw-match" style="font-size:0.75rem;margin-top:4px"></div>
                </div>
                <button class="btn btn-primary" id="admin-change-pw-btn" style="margin-top:8px">Change Password</button>
            </div>
        </div>
    </div>

    <!-- Session Settings -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Session Settings</span>
        </div>
        <div class="card-body">
            <div style="max-width:420px">
                <div class="form-group">
                    <label class="form-label">Auto-Logout Timeout (minutes)</label>
                    <input type="number" class="form-input" id="admin-session-timeout" value="30" min="5" max="1440" style="max-width:160px">
                    <div class="form-hint">Session will expire after this period of inactivity (5–1440 min)</div>
                </div>
                <button class="btn btn-primary" id="admin-save-session-btn" style="margin-top:8px">Save Session Settings</button>
            </div>
        </div>
    </div>

    <!-- Hostname -->
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Device Identity</span>
        </div>
        <div class="card-body">
            <div style="max-width:420px">
                <div class="form-group">
                    <label class="form-label">Hostname</label>
                    <input type="text" class="form-input" id="admin-hostname" value="${hostname}">
                    <div class="form-hint">Device name shown in network and web UI header</div>
                </div>
                <button class="btn btn-primary" id="admin-save-hostname-btn" style="margin-top:8px">Save</button>
            </div>
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Password strength indicator
    const newPw = _container.querySelector('#admin-new-pw');
    const confirmPw = _container.querySelector('#admin-confirm-pw');
    if (newPw) {
        newPw.addEventListener('input', function() {
            const s = getPasswordStrength(this.value);
            const bar = _container.querySelector('#admin-pw-strength-bar');
            const label = _container.querySelector('#admin-pw-strength-label');
            if (bar) {
                bar.style.width = (s.score * 20) + '%';
                bar.style.background = s.color;
            }
            if (label) {
                label.textContent = s.label;
                label.style.color = s.color;
            }
            checkMatch();
        });
    }
    if (confirmPw) {
        confirmPw.addEventListener('input', checkMatch);
    }

    function checkMatch() {
        const nv = _container.querySelector('#admin-new-pw').value;
        const cv = _container.querySelector('#admin-confirm-pw').value;
        const el = _container.querySelector('#admin-pw-match');
        if (!el || !cv) { if (el) el.textContent = ''; return; }
        if (nv === cv) {
            el.textContent = 'Passwords match';
            el.style.color = 'var(--color-success, #22c55e)';
        } else {
            el.textContent = 'Passwords do not match';
            el.style.color = 'var(--color-danger, #ef4444)';
        }
    }

    // Password visibility toggles
    _container.querySelectorAll('.pw-toggle-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
            const target = _container.querySelector('#' + this.dataset.target);
            if (target) target.type = target.type === 'password' ? 'text' : 'password';
        });
    });

    // Change password
    const changePwBtn = _container.querySelector('#admin-change-pw-btn');
    if (changePwBtn) changePwBtn.addEventListener('click', changePassword);

    // Save session
    const saveSessionBtn = _container.querySelector('#admin-save-session-btn');
    if (saveSessionBtn) saveSessionBtn.addEventListener('click', saveSession);

    // Save hostname
    const saveHostBtn = _container.querySelector('#admin-save-hostname-btn');
    if (saveHostBtn) saveHostBtn.addEventListener('click', saveHostname);
}

/* ── Actions ─────────────────────────────────────────────────── */
async function changePassword() {
    const cur = document.querySelector('#admin-cur-pw').value;
    const nw = document.querySelector('#admin-new-pw').value;
    const cf = document.querySelector('#admin-confirm-pw').value;

    if (!cur) { toast.error('Current password is required.'); return; }
    if (!nw || nw.length < 6) { toast.error('New password must be at least 6 characters.'); return; }
    if (nw !== cf) { toast.error('New passwords do not match.'); return; }

    try {
        await api.rpcCall('bwr.system', 'password', { current: cur, password: nw });
        toast.success('Password changed successfully.');
        document.querySelector('#admin-cur-pw').value = '';
        document.querySelector('#admin-new-pw').value = '';
        document.querySelector('#admin-confirm-pw').value = '';
    } catch (e) {
        toast.error('Failed to change password. Check current password.');
    }
}

async function saveSession() {
    const timeout = parseInt(document.querySelector('#admin-session-timeout').value);
    if (isNaN(timeout) || timeout < 5 || timeout > 1440) {
        toast.error('Timeout must be between 5 and 1440 minutes.');
        return;
    }
    try {
        await api.saveConfig('administration', { session_timeout: timeout });
        toast.success('Session settings saved.');
    } catch (e) {
        toast.error('Failed to save session settings.');
    }
}

async function saveHostname() {
    const hostname = document.querySelector('#admin-hostname').value.trim();
    if (!hostname) { toast.error('Hostname cannot be empty.'); return; }
    try {
        await api.saveConfig('system', { hostname: hostname });
        toast.success('Hostname saved. Reboot to apply.');
    } catch (e) {
        toast.error('Failed to save hostname.');
    }
}

function cleanup() { _container = null; }

export { render, init, cleanup };
