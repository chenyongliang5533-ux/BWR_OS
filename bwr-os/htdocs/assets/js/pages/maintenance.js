/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Maintenance Page
   System → Maintenance
   
   Features:
   - Download configuration backup
   - Restore from backup archive
   - Factory reset with confirmation
   - Reboot with countdown
   - Scheduled auto-reboot
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _rebootTimer = null;

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let schedConfig = {};
    try {
        schedConfig = await api.getConfig('scheduled_reboot');
    } catch (e) {}

    const schedEnabled = schedConfig.enabled === true || schedConfig.enabled === '1';
    const schedFreq = schedConfig.frequency || 'daily';
    const schedTime = schedConfig.time || '04:00';
    const schedDay = schedConfig.day || '1';

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('process', 22)} Maintenance</h1>
        <p class="page-description">Backup, restore, reset, and reboot device</p>
    </div>

    <!-- Backup & Restore -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
        <!-- Backup -->
        <div class="card">
            <div class="card-header">
                <span class="card-title">${icons.get('device', 16)} Backup Configuration</span>
            </div>
            <div class="card-body">
                <p style="font-size:0.85rem;color:var(--color-text-muted);margin-bottom:16px">
                    Download a backup of all device settings. This includes network configuration, firewall rules, serial port settings, and all custom parameters.
                </p>
                <button class="btn btn-primary" id="maint-backup-btn">
                    Download Backup
                </button>
            </div>
        </div>

        <!-- Restore -->
        <div class="card">
            <div class="card-header">
                <span class="card-title">${icons.get('device', 16)} Restore Configuration</span>
            </div>
            <div class="card-body">
                <p style="font-size:0.85rem;color:var(--color-text-muted);margin-bottom:16px">
                    Upload a previously saved backup to restore all settings. The device will reboot after restoring.
                </p>
                <div id="maint-restore-zone"
                    style="border:2px dashed var(--color-border, #e2e8f0);border-radius:8px;padding:20px;text-align:center;cursor:pointer;margin-bottom:12px;transition:border-color 0.2s">
                    <div style="color:var(--color-text-muted);font-size:0.85rem" id="maint-restore-label">Click or drag backup file (.tar.gz)</div>
                    <input type="file" id="maint-restore-file" accept=".tar.gz,.tgz" style="display:none">
                </div>
                <button class="btn btn-primary" id="maint-restore-btn" disabled>Restore Backup</button>
            </div>
        </div>
    </div>

    <!-- Factory Reset & Reboot -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
        <!-- Factory Reset -->
        <div class="card">
            <div class="card-header">
                <span class="card-title">${icons.get('process', 16)} Factory Reset</span>
            </div>
            <div class="card-body">
                <p style="font-size:0.85rem;color:var(--color-text-muted);margin-bottom:16px">
                    Erase all custom settings and restore the device to factory defaults. This action cannot be undone.
                </p>
                <div class="form-group">
                    <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                        <input type="checkbox" id="maint-keep-network">
                        <span style="font-size:0.85rem">Keep current network settings (LAN IP, WiFi)</span>
                    </label>
                </div>
                <button class="btn" id="maint-reset-btn"
                    style="background:var(--color-danger, #ef4444);color:white;border:none">
                    Factory Reset
                </button>
            </div>
        </div>

        <!-- Reboot -->
        <div class="card">
            <div class="card-header">
                <span class="card-title">${icons.get('process', 16)} Reboot Device</span>
            </div>
            <div class="card-body">
                <p style="font-size:0.85rem;color:var(--color-text-muted);margin-bottom:16px">
                    Reboot the router. All active connections will be interrupted temporarily.
                </p>
                <div id="maint-reboot-countdown" style="display:none;margin-bottom:12px">
                    <div style="font-size:1.2rem;font-weight:600;color:var(--color-primary, #3b82f6)">
                        Rebooting... <span id="maint-countdown-num">60</span>s
                    </div>
                    <div style="margin-top:8px;height:4px;background:var(--color-border, #e2e8f0);border-radius:2px;overflow:hidden">
                        <div id="maint-countdown-bar" style="height:100%;background:var(--color-primary, #3b82f6);width:100%;transition:width 1s linear"></div>
                    </div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted);margin-top:4px">Page will reload automatically</div>
                </div>
                <button class="btn btn-primary" id="maint-reboot-btn">Reboot Now</button>
            </div>
        </div>
    </div>

    <!-- Scheduled Reboot -->
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Scheduled Reboot</span>
            <label class="toggle-switch">
                <input type="checkbox" id="maint-sched-enabled" ${schedEnabled ? 'checked' : ''}>
                <span class="toggle-slider"></span>
            </label>
        </div>
        <div id="maint-sched-config" class="card-body" style="display:${schedEnabled ? '' : 'none'}">
            <div style="display:flex;gap:16px;align-items:end;flex-wrap:wrap;max-width:600px">
                <div class="form-group">
                    <label class="form-label">Frequency</label>
                    <select class="form-select" id="maint-sched-freq">
                        <option value="daily" ${schedFreq === 'daily' ? 'selected' : ''}>Daily</option>
                        <option value="weekly" ${schedFreq === 'weekly' ? 'selected' : ''}>Weekly</option>
                    </select>
                </div>
                <div id="maint-sched-day-group" class="form-group" style="display:${schedFreq === 'weekly' ? '' : 'none'}">
                    <label class="form-label">Day of Week</label>
                    <select class="form-select" id="maint-sched-day">
                        ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(function(d, i) {
                            return '<option value="' + (i + 1) + '"' + (('' + (i + 1)) === schedDay ? ' selected' : '') + '>' + d + '</option>';
                        }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Time</label>
                    <input type="time" class="form-input" id="maint-sched-time" value="${schedTime}">
                </div>
                <button class="btn btn-primary" id="maint-sched-save-btn">Save Schedule</button>
            </div>
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    let _restoreFileData = null;

    // Backup
    const backupBtn = _container.querySelector('#maint-backup-btn');
    if (backupBtn) backupBtn.addEventListener('click', downloadBackup);

    // Restore zone
    const restoreZone = _container.querySelector('#maint-restore-zone');
    const restoreInput = _container.querySelector('#maint-restore-file');
    const restoreBtn = _container.querySelector('#maint-restore-btn');

    if (restoreZone && restoreInput) {
        restoreZone.addEventListener('click', function() { restoreInput.click(); });
        restoreZone.addEventListener('dragover', function(e) {
            e.preventDefault();
            restoreZone.style.borderColor = 'var(--color-primary, #3b82f6)';
        });
        restoreZone.addEventListener('dragleave', function() {
            restoreZone.style.borderColor = 'var(--color-border, #e2e8f0)';
        });
        restoreZone.addEventListener('drop', function(e) {
            e.preventDefault();
            restoreZone.style.borderColor = 'var(--color-border, #e2e8f0)';
            if (e.dataTransfer.files.length) handleRestoreFile(e.dataTransfer.files[0]);
        });
        restoreInput.addEventListener('change', function() {
            if (this.files.length) handleRestoreFile(this.files[0]);
        });
    }

    function handleRestoreFile(file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            _restoreFileData = e.target.result.split(',')[1]; // base64 part
            const label = _container.querySelector('#maint-restore-label');
            if (label) label.textContent = file.name + ' (' + Math.round(file.size / 1024) + ' KB)';
            restoreZone.style.borderColor = 'var(--color-success, #22c55e)';
            if (restoreBtn) restoreBtn.disabled = false;
        };
        reader.readAsDataURL(file);
    }

    if (restoreBtn) {
        restoreBtn.addEventListener('click', function() {
            if (!_restoreFileData) return;
            if (!confirm('Restore this backup? The device will reboot and all current settings will be replaced.')) return;
            restoreBackup(_restoreFileData);
        });
    }

    // Factory Reset
    const resetBtn = _container.querySelector('#maint-reset-btn');
    if (resetBtn) {
        resetBtn.addEventListener('click', function() {
            const keepNetwork = _container.querySelector('#maint-keep-network').checked;
            const msg = keepNetwork
                ? 'Perform factory reset but keep network settings? The device will reboot.'
                : 'Perform FULL factory reset? ALL settings will be erased. The device will reboot.';
            if (!confirm(msg)) return;
            if (!confirm('Are you sure? This cannot be undone.')) return;
            doFactoryReset(keepNetwork);
        });
    }

    // Reboot
    const rebootBtn = _container.querySelector('#maint-reboot-btn');
    if (rebootBtn) rebootBtn.addEventListener('click', doReboot);

    // Scheduled reboot toggle
    const schedToggle = _container.querySelector('#maint-sched-enabled');
    if (schedToggle) {
        schedToggle.addEventListener('change', function() {
            _container.querySelector('#maint-sched-config').style.display = this.checked ? '' : 'none';
        });
    }

    // Scheduled reboot frequency
    const schedFreq = _container.querySelector('#maint-sched-freq');
    if (schedFreq) {
        schedFreq.addEventListener('change', function() {
            _container.querySelector('#maint-sched-day-group').style.display = this.value === 'weekly' ? '' : 'none';
        });
    }

    // Save schedule
    const schedSaveBtn = _container.querySelector('#maint-sched-save-btn');
    if (schedSaveBtn) schedSaveBtn.addEventListener('click', saveSchedule);
}

/* ── Actions ─────────────────────────────────────────────────── */
async function downloadBackup() {
    try {
        const result = await api.rpcCall('bwr.system', 'backup', {});
        if (result && result.data) {
            const bytes = atob(result.data);
            const arr = new Uint8Array(bytes.length);
            for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
            const blob = new Blob([arr], { type: 'application/gzip' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            const d = new Date();
            a.download = 'bwr352-backup-' + d.toISOString().slice(0, 10) + '.tar.gz';
            a.click();
            URL.revokeObjectURL(a.href);
            toast.success('Backup downloaded.');
        }
    } catch (e) {
        toast.error('Failed to create backup.');
    }
}

async function restoreBackup(base64Data) {
    try {
        await api.rpcCall('bwr.system', 'restore', { data: base64Data });
        toast.success('Restore complete. Rebooting...');
        startRebootCountdown();
    } catch (e) {
        toast.error('Failed to restore backup.');
    }
}

async function doFactoryReset(keepNetwork) {
    try {
        await api.rpcCall('bwr.system', 'factory_reset', { keep_network: keepNetwork });
        toast.success('Factory reset initiated. Rebooting...');
        startRebootCountdown();
    } catch (e) {
        toast.error('Failed to perform factory reset.');
    }
}

async function doReboot() {
    if (!confirm('Reboot the device now?')) return;
    try {
        await api.rpcCall('bwr.system', 'reboot', {});
        toast.success('Rebooting...');
        const btn = document.querySelector('#maint-reboot-btn');
        if (btn) btn.disabled = true;
        startRebootCountdown();
    } catch (e) {
        toast.error('Failed to initiate reboot.');
    }
}

function startRebootCountdown() {
    const countdownEl = document.querySelector('#maint-reboot-countdown');
    const numEl = document.querySelector('#maint-countdown-num');
    const barEl = document.querySelector('#maint-countdown-bar');
    if (countdownEl) countdownEl.style.display = '';

    let remaining = 60;
    _rebootTimer = setInterval(function() {
        remaining--;
        if (numEl) numEl.textContent = remaining;
        if (barEl) barEl.style.width = ((remaining / 60) * 100) + '%';
        if (remaining <= 0) {
            clearInterval(_rebootTimer);
            window.location.href = '/index.html';
        }
    }, 1000);
}

async function saveSchedule() {
    const enabled = document.querySelector('#maint-sched-enabled').checked;
    const data = {
        enabled: enabled,
        frequency: document.querySelector('#maint-sched-freq').value,
        day: document.querySelector('#maint-sched-day').value,
        time: document.querySelector('#maint-sched-time').value,
    };
    try {
        await api.saveConfig('scheduled_reboot', data);
        toast.success('Reboot schedule saved.');
    } catch (e) {
        toast.error('Failed to save schedule.');
    }
}

function cleanup() {
    if (_rebootTimer) { clearInterval(_rebootTimer); _rebootTimer = null; }
    _container = null;
}

export { render, init, cleanup };
