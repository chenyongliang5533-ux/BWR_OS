/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Certificates Page
   System → Certificates
   
   Features:
   - View current TLS certificate details
   - Generate new self-signed certificate
   - Upload custom certificate + key
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let certInfo = {};
    try {
        certInfo = await api.getCertInfo();
    } catch (e) {
        console.warn('[Certs] Failed to load cert info:', e);
    }

    const issuer = certInfo.issuer || 'Self-Signed (BWR_OS)';
    const subject = certInfo.subject || 'BWR352';
    const notBefore = certInfo.not_before || '—';
    const notAfter = certInfo.not_after || '—';
    const fingerprint = certInfo.fingerprint || '—';
    const selfSigned = certInfo.self_signed !== false;

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('process', 22)} Certificates</h1>
        <p class="page-description">Manage TLS/SSL certificates for secure HTTPS access</p>
    </div>

    <!-- Current Certificate -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Current Certificate</span>
            <span style="font-size:0.75rem;padding:2px 8px;border-radius:4px;
                background:${selfSigned ? 'var(--color-warning-bg, #fef3c7)' : 'var(--color-success-bg, #dcfce7)'};
                color:${selfSigned ? 'var(--color-warning, #f59e0b)' : 'var(--color-success, #22c55e)'}">
                ${selfSigned ? 'Self-Signed' : 'Custom'}
            </span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px">
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Issuer</div>
                    <div style="font-weight:500;margin-top:2px;word-break:break-all">${issuer}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Subject</div>
                    <div style="font-weight:500;margin-top:2px;word-break:break-all">${subject}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Valid From</div>
                    <div style="font-weight:500;margin-top:2px">${notBefore}</div>
                </div>
                <div>
                    <div style="font-size:0.8rem;color:var(--color-text-muted)">Valid Until</div>
                    <div style="font-weight:500;margin-top:2px">${notAfter}</div>
                </div>
            </div>
            <div style="margin-top:16px">
                <div style="font-size:0.8rem;color:var(--color-text-muted)">SHA-256 Fingerprint</div>
                <div style="font-family:'Courier New',monospace;font-size:0.8rem;margin-top:2px;word-break:break-all;color:var(--color-text-muted)">${fingerprint}</div>
            </div>
            <div style="margin-top:16px">
                <button class="btn btn-sm btn-outline" id="cert-download-btn">Download Certificate</button>
            </div>
        </div>
    </div>

    <!-- Generate Self-Signed -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Generate Self-Signed Certificate</span>
        </div>
        <div class="card-body">
            <p style="font-size:0.85rem;color:var(--color-text-muted);margin-bottom:16px">
                Generate a new self-signed certificate. The web server will restart and you may need to accept the new certificate in your browser.
            </p>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px;max-width:640px">
                <div class="form-group">
                    <label class="form-label">Common Name (CN)</label>
                    <input type="text" class="form-input" id="cert-cn" value="BWR352" placeholder="e.g. BWR352 or 192.168.1.1">
                </div>
                <div class="form-group">
                    <label class="form-label">Validity (days)</label>
                    <input type="number" class="form-input" id="cert-days" value="3650" min="30" max="7300">
                </div>
                <div class="form-group">
                    <label class="form-label">Key Size</label>
                    <select class="form-select" id="cert-keysize">
                        <option value="2048" selected>2048-bit RSA</option>
                        <option value="4096">4096-bit RSA</option>
                        <option value="ec256">EC P-256</option>
                    </select>
                </div>
            </div>
            <div class="form-group" style="max-width:640px">
                <label class="form-label">Subject Alternative Names (optional)</label>
                <input type="text" class="form-input" id="cert-san" placeholder="e.g. 192.168.1.1, router.local">
                <div class="form-hint">Comma-separated IP addresses or hostnames. Browser will trust the cert for these names.</div>
            </div>
            <button class="btn btn-primary" id="cert-generate-btn" style="margin-top:8px">Generate Certificate</button>
        </div>
    </div>

    <!-- Upload Custom Certificate -->
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Upload Custom Certificate</span>
        </div>
        <div class="card-body">
            <p style="font-size:0.85rem;color:var(--color-text-muted);margin-bottom:16px">
                Upload a certificate and private key in PEM format. The web server will restart after upload.
            </p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:640px">
                <div class="form-group">
                    <label class="form-label">Certificate File (.pem / .crt)</label>
                    <div id="cert-upload-cert" class="upload-zone"
                        style="border:2px dashed var(--color-border, #e2e8f0);border-radius:8px;padding:24px;text-align:center;cursor:pointer;transition:border-color 0.2s">
                        <div style="color:var(--color-text-muted);font-size:0.85rem" id="cert-cert-label">Click or drag to upload certificate</div>
                        <input type="file" id="cert-cert-file" accept=".pem,.crt,.cer" style="display:none">
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Private Key File (.pem / .key)</label>
                    <div id="cert-upload-key" class="upload-zone"
                        style="border:2px dashed var(--color-border, #e2e8f0);border-radius:8px;padding:24px;text-align:center;cursor:pointer;transition:border-color 0.2s">
                        <div style="color:var(--color-text-muted);font-size:0.85rem" id="cert-key-label">Click or drag to upload private key</div>
                        <input type="file" id="cert-key-file" accept=".pem,.key" style="display:none">
                    </div>
                </div>
            </div>
            <button class="btn btn-primary" id="cert-upload-btn" style="margin-top:12px" disabled>Upload &amp; Apply</button>
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    let _certFileData = null;
    let _keyFileData = null;

    // File upload zones
    function setupUploadZone(zoneId, inputId, labelId, onFile) {
        const zone = _container.querySelector('#' + zoneId);
        const input = _container.querySelector('#' + inputId);
        const label = _container.querySelector('#' + labelId);
        if (!zone || !input) return;

        zone.addEventListener('click', function() { input.click(); });
        zone.addEventListener('dragover', function(e) {
            e.preventDefault();
            zone.style.borderColor = 'var(--color-primary, #3b82f6)';
        });
        zone.addEventListener('dragleave', function() {
            zone.style.borderColor = 'var(--color-border, #e2e8f0)';
        });
        zone.addEventListener('drop', function(e) {
            e.preventDefault();
            zone.style.borderColor = 'var(--color-border, #e2e8f0)';
            if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
        });
        input.addEventListener('change', function() {
            if (this.files.length) handleFile(this.files[0]);
        });

        function handleFile(file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                label.textContent = file.name;
                zone.style.borderColor = 'var(--color-success, #22c55e)';
                onFile(e.target.result);
                updateUploadBtn();
            };
            reader.readAsText(file);
        }
    }

    setupUploadZone('cert-upload-cert', 'cert-cert-file', 'cert-cert-label', function(data) { _certFileData = data; });
    setupUploadZone('cert-upload-key', 'cert-key-file', 'cert-key-label', function(data) { _keyFileData = data; });

    function updateUploadBtn() {
        const btn = _container.querySelector('#cert-upload-btn');
        if (btn) btn.disabled = !(_certFileData && _keyFileData);
    }

    // Generate self-signed
    const genBtn = _container.querySelector('#cert-generate-btn');
    if (genBtn) {
        genBtn.addEventListener('click', async function() {
            const cn = _container.querySelector('#cert-cn').value.trim() || 'BWR352';
            const days = _container.querySelector('#cert-days').value || '3650';
            const keysize = _container.querySelector('#cert-keysize').value;
            const san = _container.querySelector('#cert-san').value.trim();

            genBtn.disabled = true;
            genBtn.textContent = 'Generating...';
            try {
                await api.rpcCall('bwr.system', 'generate_cert', {
                    cn: cn, days: parseInt(days), keysize: keysize, san: san
                });
                toast.success('Certificate generated. Web server restarting...');
                setTimeout(function() { window.location.reload(); }, 5000);
            } catch (e) {
                toast.error('Failed to generate certificate.');
                genBtn.disabled = false;
                genBtn.textContent = 'Generate Certificate';
            }
        });
    }

    // Upload custom cert
    const uploadBtn = _container.querySelector('#cert-upload-btn');
    if (uploadBtn) {
        uploadBtn.addEventListener('click', async function() {
            if (!_certFileData || !_keyFileData) return;
            uploadBtn.disabled = true;
            uploadBtn.textContent = 'Uploading...';
            try {
                await api.rpcCall('bwr.system', 'upload_cert', {
                    cert: _certFileData, key: _keyFileData
                });
                toast.success('Certificate uploaded. Web server restarting...');
                setTimeout(function() { window.location.reload(); }, 5000);
            } catch (e) {
                toast.error('Failed to upload certificate.');
                uploadBtn.disabled = false;
                uploadBtn.textContent = 'Upload & Apply';
            }
        });
    }

    // Download current cert
    const dlBtn = _container.querySelector('#cert-download-btn');
    if (dlBtn) {
        dlBtn.addEventListener('click', async function() {
            try {
                const result = await api.rpcCall('bwr.system', 'get_cert_info', { include_pem: true });
                if (result && result.pem) {
                    const blob = new Blob([result.pem], { type: 'application/x-pem-file' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = 'bwr352.crt';
                    a.click();
                    URL.revokeObjectURL(a.href);
                }
            } catch (e) {
                toast.error('Failed to download certificate.');
            }
        });
    }
}

function cleanup() { _container = null; }

export { render, init, cleanup };
