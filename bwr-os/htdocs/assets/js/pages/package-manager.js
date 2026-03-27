/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Package Manager Page
   System → Package Manager
   
   Features:
   - List installed packages with search
   - Install .ipk package via file upload
   - Remove packages
   - Storage usage display
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _packages = [];
let _searchTerm = '';

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let pkgList = [];
    let storage = {};
    try {
        pkgList = await api.getInstalledPackages();
        storage = await api.getStorageInfo();
    } catch (e) {
        console.warn('[PkgMgr] Failed to load data:', e);
    }

    _packages = pkgList || [];
    const flashUsed = storage.flash_used || 0;
    const flashTotal = storage.flash_total || 32;
    const flashPct = flashTotal > 0 ? Math.round((flashUsed / flashTotal) * 100) : 0;

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('process', 22)} Package Manager</h1>
        <p class="page-description">View and manage installed software packages</p>
    </div>

    <!-- Storage Overview -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Flash Storage</span>
        </div>
        <div class="card-body">
            <div style="display:flex;align-items:center;gap:16px">
                <div style="flex:1">
                    <div style="height:8px;background:var(--color-border, #e2e8f0);border-radius:4px;overflow:hidden">
                        <div style="height:100%;width:${flashPct}%;background:${flashPct > 90 ? 'var(--color-danger, #ef4444)' : flashPct > 70 ? 'var(--color-warning, #f59e0b)' : 'var(--color-primary, #3b82f6)'};border-radius:4px;transition:width 0.3s"></div>
                    </div>
                </div>
                <div style="font-size:0.85rem;white-space:nowrap">
                    <strong>${flashUsed} MB</strong> / ${flashTotal} MB (${flashPct}%)
                </div>
            </div>
        </div>
    </div>

    <!-- Install Package -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('process', 16)} Install Package</span>
        </div>
        <div class="card-body">
            <div style="display:flex;gap:12px;align-items:end;flex-wrap:wrap">
                <div style="flex:1;min-width:200px">
                    <div id="pkg-upload-zone"
                        style="border:2px dashed var(--color-border, #e2e8f0);border-radius:8px;padding:16px;text-align:center;cursor:pointer;transition:border-color 0.2s">
                        <div style="color:var(--color-text-muted);font-size:0.85rem" id="pkg-upload-label">Click or drag .ipk file to install</div>
                        <input type="file" id="pkg-upload-file" accept=".ipk" style="display:none">
                    </div>
                </div>
                <button class="btn btn-primary" id="pkg-install-btn" disabled>Install</button>
            </div>
        </div>
    </div>

    <!-- Installed Packages -->
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Installed Packages (${_packages.length})</span>
            <div style="display:flex;gap:8px;align-items:center">
                <input type="text" class="form-input" id="pkg-search" placeholder="Search packages..."
                    style="width:200px;height:32px;font-size:0.85rem">
                <button class="btn btn-sm btn-outline" id="pkg-refresh-btn">Refresh</button>
            </div>
        </div>
        <div class="card-body" style="padding:0">
            <div id="pkg-table-container" style="max-height:500px;overflow-y:auto">
                ${renderPackageTable(_packages)}
            </div>
        </div>
    </div>
    `;
}

function renderPackageTable(pkgs) {
    if (!pkgs || pkgs.length === 0) {
        return '<div style="padding:24px;text-align:center;color:var(--color-text-muted)">No packages found</div>';
    }
    return `
    <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
        <thead>
            <tr style="background:var(--color-bg-subtle, #f8fafc);position:sticky;top:0">
                <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Package</th>
                <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Version</th>
                <th style="padding:10px 16px;text-align:right;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Size</th>
                <th style="padding:10px 16px;text-align:center;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0);width:80px">Action</th>
            </tr>
        </thead>
        <tbody>
            ${pkgs.map(function(pkg) {
                return `<tr style="border-bottom:1px solid var(--color-border, #e2e8f0)" data-pkg="${pkg.name}">
                    <td style="padding:8px 16px">
                        <div style="font-weight:500">${pkg.name}</div>
                        ${pkg.description ? '<div style="font-size:0.78rem;color:var(--color-text-muted);margin-top:1px">' + pkg.description + '</div>' : ''}
                    </td>
                    <td style="padding:8px 16px;font-family:'Courier New',monospace;font-size:0.8rem">${pkg.version || '—'}</td>
                    <td style="padding:8px 16px;text-align:right">${pkg.size ? pkg.size + ' KB' : '—'}</td>
                    <td style="padding:8px 16px;text-align:center">
                        <button class="btn btn-sm pkg-remove-btn" data-pkg="${pkg.name}"
                            style="background:none;border:1px solid var(--color-danger, #ef4444);color:var(--color-danger, #ef4444);font-size:0.75rem;padding:2px 8px;border-radius:4px;cursor:pointer">
                            Remove
                        </button>
                    </td>
                </tr>`;
            }).join('')}
        </tbody>
    </table>`;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    let _uploadFileData = null;

    // Search
    const searchInput = _container.querySelector('#pkg-search');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            _searchTerm = this.value.toLowerCase();
            const filtered = _packages.filter(function(p) {
                return p.name.toLowerCase().indexOf(_searchTerm) >= 0 ||
                       (p.description && p.description.toLowerCase().indexOf(_searchTerm) >= 0);
            });
            const tableEl = _container.querySelector('#pkg-table-container');
            if (tableEl) tableEl.innerHTML = renderPackageTable(filtered);
            bindRemoveButtons();
        });
    }

    // Upload zone
    const uploadZone = _container.querySelector('#pkg-upload-zone');
    const uploadInput = _container.querySelector('#pkg-upload-file');
    const installBtn = _container.querySelector('#pkg-install-btn');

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
            if (e.dataTransfer.files.length) handleUpload(e.dataTransfer.files[0]);
        });
        uploadInput.addEventListener('change', function() {
            if (this.files.length) handleUpload(this.files[0]);
        });
    }

    function handleUpload(file) {
        if (!file.name.endsWith('.ipk')) {
            toast.error('Please select an .ipk package file.');
            return;
        }
        const reader = new FileReader();
        reader.onload = function(e) {
            _uploadFileData = e.target.result.split(',')[1];
            const label = _container.querySelector('#pkg-upload-label');
            if (label) label.textContent = file.name + ' (' + Math.round(file.size / 1024) + ' KB)';
            uploadZone.style.borderColor = 'var(--color-success, #22c55e)';
            if (installBtn) installBtn.disabled = false;
        };
        reader.readAsDataURL(file);
    }

    if (installBtn) {
        installBtn.addEventListener('click', async function() {
            if (!_uploadFileData) return;
            installBtn.disabled = true;
            installBtn.textContent = 'Installing...';
            try {
                await api.rpcCall('bwr.packages', 'install', { data: _uploadFileData });
                toast.success('Package installed successfully.');
                window.location.hash = '#/package-manager';
            } catch (e) {
                toast.error('Failed to install package.');
                installBtn.disabled = false;
                installBtn.textContent = 'Install';
            }
        });
    }

    // Refresh
    const refreshBtn = _container.querySelector('#pkg-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', function() {
        window.location.hash = '#/package-manager';
    });

    // Remove buttons
    bindRemoveButtons();
}

function bindRemoveButtons() {
    if (!_container) return;
    _container.querySelectorAll('.pkg-remove-btn').forEach(function(btn) {
        btn.addEventListener('click', async function() {
            const name = this.dataset.pkg;
            if (!confirm('Remove package "' + name + '"?')) return;
            try {
                await api.rpcCall('bwr.packages', 'remove', { name: name });
                toast.success('Package "' + name + '" removed.');
                window.location.hash = '#/package-manager';
            } catch (e) {
                toast.error('Failed to remove package.');
            }
        });
    });
}

function cleanup() { _container = null; }

export { render, init, cleanup };
