/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Firmware Upgrade Page
   System → Firmware
   
   Features:
   - Current firmware info display
   - Upload sysupgrade .bin image
   - Checksum verification
   - Keep settings option
   - Flash with progress/countdown
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _flashTimer = null;

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let sysInfo = {};
    try {
        sysInfo = await api.getSystemInfo();
    } catch (e) {
        console.warn('[Firmware] Failed to load system info:', e);
    }

    const model = sysInfo.model || 'BWR352';
    const fwVersion = sysInfo.firmware_version || '—';
    const buildDate = sysInfo.build_date || '—';
    const kernel = sysInfo.kernel || '—';
    const hwVersion = sysInfo.hardware_version || 'V1.0';

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('process', 22)} Firmware Upgrade</h1>
        <p class="page-description">Upload and flash new firmware images</p>
    </div>

    <!-- Current Firmware -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Current Firmware</span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px">
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Device Model</div>
                    <div style="font-weight:600;margin-top:2px">${model}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Firmware Version</div>
                    <div style="font-weight:600;margin-top:2px">${fwVersion}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Build Date</div>
                    <div style="font-weight:600;margin-top:2px">${buildDate}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Kernel</div>
                    <div style="font-weight:600;margin-top:2px">${kernel}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Hardware Version</div>
                    <div style="font-weight:600;margin-top:2px">${hwVersion}</div>
                </div>
            </div>
        </div>
    </div>

    <!-- Upload Firmware -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Upload Firmware Image</span>
        </div>
        <div class="card-body">
            <div id="fw-upload-zone"
                style="border:2px dashed var(--color-border, #e2e8f0);border-radius:8px;padding:32px;text-align:center;cursor:pointer;transition:border-color 0.2s;margin-bottom:16px">
                <div style="margin-bottom:8px">${icons.get('device', 32)}</div>
                <div style="font-size:0.9rem;font-weight:500" id="fw-upload-label">Click or drag firmware image (.bin)</div>
                <div style="font-size:0.8rem;color:var(--color-text-muted);margin-top:4px">OpenWRT sysupgrade compatible image</div>
                <input type="file" id="fw-upload-file" accept=".bin,.img" style="display:none">
            </div>

            <!-- File info (shown after upload) -->
            <div id="fw-file-info" style="display:none;margin-bottom:16px">
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;padding:12px;background:var(--color-bg-subtle, #f8fafc);border-radius:6px">
                    <div>
                        <div style="font-size:0.78rem;color:var(--color-text-muted)">Filename</div>
                        <div style="font-weight:500;font-size:0.85rem" id="fw-filename">—</div>
                    </div>
                    <div>
                        <div style="font-size:0.78rem;color:var(--color-text-muted)">Size</div>
                        <div style="font-weight:500;font-size:0.85rem" id="fw-filesize">—</div>
                    </div>
                    <div>
                        <div style="font-size:0.78rem;color:var(--color-text-muted)">SHA-256</div>
                        <div style="font-family:'Courier New',monospace;font-size:0.75rem;word-break:break-all" id="fw-checksum">Calculating...</div>
                    </div>
                </div>
            </div>

            <!-- Options -->
            <div class="form-group">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                    <input type="checkbox" id="fw-keep-settings" checked>
                    <span style="font-size:0.9rem">Keep current settings after upgrade</span>
                </label>
                <div class="form-hint">Uncheck to perform a clean flash (all settings reset to defaults)</div>
            </div>

            <button class="btn btn-primary" id="fw-flash-btn" disabled style="margin-top:8px">
                Upload &amp; Flash
            </button>
        </div>
    </div>

    <!-- Flash Progress (hidden until flashing) -->
    <div id="fw-progress-card" class="card" style="display:none">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Flashing Firmware</span>
        </div>
        <div class="card-body">
            <div style="padding:12px;background:var(--color-warning-bg, #fef3c7);border-radius:6px;margin-bottom:16px;font-size:0.85rem;color:var(--color-warning-dark, #92400e)">
                <strong>Do not power off or disconnect the device!</strong> The firmware is being written to flash memory.
            </div>
            <div id="fw-progress-status" style="font-weight:600;font-size:1.1rem;margin-bottom:12px">Uploading firmware...</div>
            <div style="height:8px;background:var(--color-border, #e2e8f0);border-radius:4px;overflow:hidden;margin-bottom:8px">
                <div id="fw-progress-bar" style="height:100%;width:0%;background:var(--color-primary, #3b82f6);border-radius:4px;transition:width 0.5s"></div>
            </div>
            <div id="fw-progress-detail" style="font-size:0.8rem;color:var(--color-text-muted)">Please wait...</div>
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    let _firmwareData = null;

    // Upload zone
    const uploadZone = _container.querySelector('#fw-upload-zone');
    const uploadInput = _container.querySelector('#fw-upload-file');
    const flashBtn = _container.querySelector('#fw-flash-btn');

    if (uploadZone && uploadInput) {
        uploadZone.addEventListener('click', function() { uploadInput.click(); });
        uploadZone.addEventListener('dragover', function(e) {
            e.preventDefault();
            uploadZone.style.borderColor = 'var(--color-primary, #3b82f6)';
        });
        uploadZone.addEventListener('dragleave', function() {
            uploadZone.style.borderColor = 'var(--color-border, #e2e8f0)';
        });
        uploadZone.addEventListener('drop', function(e) {
            e.preventDefault();
            uploadZone.style.borderColor = 'var(--color-border, #e2e8f0)';
            if (e.dataTransfer.files.length) handleFirmwareFile(e.dataTransfer.files[0]);
        });
        uploadInput.addEventListener('change', function() {
            if (this.files.length) handleFirmwareFile(this.files[0]);
        });
    }

    async function handleFirmwareFile(file) {
        if (!file.name.endsWith('.bin') && !file.name.endsWith('.img')) {
            toast.error('Please select a firmware .bin or .img file.');
            return;
        }

        const reader = new FileReader();
        reader.onload = async function(e) {
            _firmwareData = e.target.result.split(',')[1]; // base64

            // Show file info
            _container.querySelector('#fw-file-info').style.display = '';
            _container.querySelector('#fw-filename').textContent = file.name;
            _container.querySelector('#fw-filesize').textContent = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

            uploadZone.style.borderColor = 'var(--color-success, #22c55e)';
            if (flashBtn) flashBtn.disabled = false;

            // Calculate SHA-256
            try {
                const buffer = Uint8Array.from(atob(_firmwareData), function(c) { return c.charCodeAt(0); });
                const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
                const hashArray = Array.from(new Uint8Array(hashBuffer));
                const hashHex = hashArray.map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
                _container.querySelector('#fw-checksum').textContent = hashHex;
            } catch (err) {
                _container.querySelector('#fw-checksum').textContent = '(unable to calculate)';
            }
        };
        reader.readAsDataURL(file);
    }

    // Flash button
    if (flashBtn) {
        flashBtn.addEventListener('click', function() {
            if (!_firmwareData) return;
            const keepSettings = _container.querySelector('#fw-keep-settings').checked;
            const msg = keepSettings
                ? 'Flash new firmware and keep settings?'
                : 'Flash new firmware with CLEAN install? All settings will be erased.';
            if (!confirm(msg)) return;
            doFlash(_firmwareData, keepSettings);
        });
    }
}

/* ── Flash Process ───────────────────────────────────────────── */
async function doFlash(base64Data, keepSettings) {
    const progressCard = document.querySelector('#fw-progress-card');
    const progressBar = document.querySelector('#fw-progress-bar');
    const progressStatus = document.querySelector('#fw-progress-status');
    const progressDetail = document.querySelector('#fw-progress-detail');
    const flashBtn = document.querySelector('#fw-flash-btn');

    if (progressCard) progressCard.style.display = '';
    if (flashBtn) flashBtn.disabled = true;

    // Stage 1: Upload
    if (progressStatus) progressStatus.textContent = 'Uploading firmware...';
    if (progressBar) progressBar.style.width = '20%';
    if (progressDetail) progressDetail.textContent = 'Transferring image to device...';

    try {
        await api.rpcCall('bwr.firmware', 'upload', { data: base64Data });

        // Stage 2: Verify
        if (progressStatus) progressStatus.textContent = 'Verifying image...';
        if (progressBar) progressBar.style.width = '40%';
        if (progressDetail) progressDetail.textContent = 'Checking image compatibility...';

        const verifyResult = await api.rpcCall('bwr.firmware', 'verify', {});
        if (verifyResult && verifyResult.valid === false) {
            toast.error('Firmware image is not valid for this device.');
            if (progressCard) progressCard.style.display = 'none';
            if (flashBtn) flashBtn.disabled = false;
            return;
        }

        // Stage 3: Flash
        if (progressStatus) progressStatus.textContent = 'Writing firmware...';
        if (progressBar) progressBar.style.width = '60%';
        if (progressDetail) progressDetail.textContent = 'Do NOT power off the device!';

        await api.rpcCall('bwr.firmware', 'flash', { keep_settings: keepSettings });

        // Stage 4: Rebooting
        if (progressStatus) progressStatus.textContent = 'Firmware written. Rebooting...';
        if (progressBar) progressBar.style.width = '80%';
        if (progressDetail) progressDetail.textContent = 'Device will restart in about 90 seconds...';

        // Countdown
        let remaining = 90;
        _flashTimer = setInterval(function() {
            remaining--;
            const pct = 80 + ((90 - remaining) / 90) * 20;
            if (progressBar) progressBar.style.width = pct + '%';
            if (progressDetail) progressDetail.textContent = 'Restarting... ' + remaining + 's remaining';
            if (remaining <= 0) {
                clearInterval(_flashTimer);
                window.location.href = '/index.html';
            }
        }, 1000);

    } catch (e) {
        toast.error('Firmware upgrade failed: ' + e.message);
        if (progressCard) progressCard.style.display = 'none';
        if (flashBtn) flashBtn.disabled = false;
    }
}

function cleanup() {
    if (_flashTimer) { clearInterval(_flashTimer); _flashTimer = null; }
    _container = null;
}

export { render, init, cleanup };
