/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Storage Page
   System → Storage
   
   Features:
   - Flash partition usage breakdown
   - RAM usage details
   - Temporary storage (/tmp) usage
   - Overlay filesystem info
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;

/* ── Helper: format bytes ────────────────────────────────────── */
function fmtSize(bytes) {
    if (bytes === 0 || bytes == null) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let val = +bytes;
    while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
    return val.toFixed(i > 0 ? 1 : 0) + ' ' + units[i];
}

function pctBar(used, total, label, color) {
    const pct = total > 0 ? Math.round((used / total) * 100) : 0;
    const barColor = color || (pct > 90 ? 'var(--color-danger, #ef4444)' : pct > 70 ? 'var(--color-warning, #f59e0b)' : 'var(--color-primary, #3b82f6)');
    return `
    <div style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px">
            <span style="font-size:0.85rem;font-weight:500">${label}</span>
            <span style="font-size:0.85rem;color:var(--color-text-muted)">${fmtSize(used)} / ${fmtSize(total)} (${pct}%)</span>
        </div>
        <div style="height:8px;background:var(--color-border, #e2e8f0);border-radius:4px;overflow:hidden">
            <div style="height:100%;width:${pct}%;background:${barColor};border-radius:4px;transition:width 0.5s"></div>
        </div>
    </div>`;
}

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    let storage = {};
    let sysRes = {};
    try {
        storage = await api.getStorageInfo();
        sysRes = await api.getSystemInfo();
    } catch (e) {
        console.warn('[Storage] Failed to load data:', e);
    }

    // Flash data
    const rootfs = storage.rootfs || { used: 0, total: 0 };
    const overlay = storage.overlay || { used: 0, total: 0 };
    const tmpfs = storage.tmpfs || { used: 0, total: 0 };

    // RAM data
    const ram = sysRes.memory || {};
    const ramTotal = ram.total || 128 * 1024 * 1024;
    const ramUsed = (ram.total || 0) - (ram.free || 0) - (ram.buffered || 0) - (ram.cached || 0);
    const ramBuffered = ram.buffered || 0;
    const ramCached = ram.cached || 0;
    const ramFree = ram.free || 0;

    // MTD partitions
    const mtd = storage.mtd || [];

    return `
    <div class="page-header">
        <h1 class="page-title">${icons.get('device', 22)} Storage</h1>
        <p class="page-description">Flash memory, RAM, and filesystem usage overview</p>
    </div>

    <!-- Flash Usage -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Flash Memory (32 MB SPI)</span>
        </div>
        <div class="card-body">
            ${pctBar(rootfs.used, rootfs.total, 'Root Filesystem (SquashFS, read-only)')}
            ${pctBar(overlay.used, overlay.total, 'Overlay (JFFS2, user config & packages)')}
            <div style="margin-top:8px;padding:12px;background:var(--color-bg-subtle, #f8fafc);border-radius:6px;font-size:0.85rem;color:var(--color-text-muted)">
                <strong>Overlay</strong> stores all user-modified files. Factory reset clears this partition.
                Free overlay space: <strong>${fmtSize((overlay.total || 0) - (overlay.used || 0))}</strong>
            </div>
        </div>
    </div>

    <!-- RAM Usage -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} RAM (128 MB DDR2)</span>
        </div>
        <div class="card-body">
            ${pctBar(ramUsed, ramTotal, 'Used (active)')}
            ${pctBar(ramBuffered, ramTotal, 'Buffers', 'var(--color-info, #06b6d4)')}
            ${pctBar(ramCached, ramTotal, 'Cached', 'var(--color-info, #06b6d4)')}
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;margin-top:12px">
                <div style="text-align:center;padding:8px;background:var(--color-bg-subtle, #f8fafc);border-radius:6px">
                    <div style="font-size:0.75rem;color:var(--color-text-muted)">Total</div>
                    <div style="font-weight:600;font-size:0.9rem">${fmtSize(ramTotal)}</div>
                </div>
                <div style="text-align:center;padding:8px;background:var(--color-bg-subtle, #f8fafc);border-radius:6px">
                    <div style="font-size:0.75rem;color:var(--color-text-muted)">Used</div>
                    <div style="font-weight:600;font-size:0.9rem">${fmtSize(ramUsed)}</div>
                </div>
                <div style="text-align:center;padding:8px;background:var(--color-bg-subtle, #f8fafc);border-radius:6px">
                    <div style="font-size:0.75rem;color:var(--color-text-muted)">Free</div>
                    <div style="font-weight:600;font-size:0.9rem">${fmtSize(ramFree)}</div>
                </div>
                <div style="text-align:center;padding:8px;background:var(--color-bg-subtle, #f8fafc);border-radius:6px">
                    <div style="font-size:0.75rem;color:var(--color-text-muted)">Buffers/Cache</div>
                    <div style="font-weight:600;font-size:0.9rem">${fmtSize(ramBuffered + ramCached)}</div>
                </div>
            </div>
        </div>
    </div>

    <!-- Temporary Storage -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Temporary Storage (/tmp)</span>
            <button class="btn btn-sm btn-outline" id="storage-clear-tmp-btn">Clear Temp Files</button>
        </div>
        <div class="card-body">
            ${pctBar(tmpfs.used, tmpfs.total, 'tmpfs (RAM-backed)')}
            <div style="font-size:0.85rem;color:var(--color-text-muted)">
                Temporary files are stored in RAM and cleared on reboot. This includes modem cache, log buffers, and uploaded files.
            </div>
        </div>
    </div>

    <!-- MTD Partition Table -->
    <div class="card">
        <div class="card-header">
            <span class="card-title">${icons.get('device', 16)} Flash Partition Table</span>
            <button class="btn btn-sm btn-outline" id="storage-refresh-btn">Refresh</button>
        </div>
        <div class="card-body" style="padding:0">
            ${mtd.length > 0 ? `
            <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
                <thead>
                    <tr style="background:var(--color-bg-subtle, #f8fafc)">
                        <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Device</th>
                        <th style="padding:10px 16px;text-align:left;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Name</th>
                        <th style="padding:10px 16px;text-align:right;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Size</th>
                        <th style="padding:10px 16px;text-align:right;font-weight:600;border-bottom:1px solid var(--color-border, #e2e8f0)">Erase Size</th>
                    </tr>
                </thead>
                <tbody>
                    ${mtd.map(function(p) {
                        return '<tr style="border-bottom:1px solid var(--color-border, #e2e8f0)">' +
                            '<td style="padding:8px 16px;font-family:\'Courier New\',monospace">' + p.device + '</td>' +
                            '<td style="padding:8px 16px">' + p.name + '</td>' +
                            '<td style="padding:8px 16px;text-align:right">' + fmtSize(p.size) + '</td>' +
                            '<td style="padding:8px 16px;text-align:right">' + fmtSize(p.erase_size) + '</td>' +
                            '</tr>';
                    }).join('')}
                </tbody>
            </table>` : '<div style="padding:24px;text-align:center;color:var(--color-text-muted)">Partition table not available</div>'}
        </div>
    </div>
    `;
}

/* ── Init ────────────────────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Clear temp files
    const clearBtn = _container.querySelector('#storage-clear-tmp-btn');
    if (clearBtn) {
        clearBtn.addEventListener('click', async function() {
            if (!confirm('Clear temporary files in /tmp? Modem cache and log buffers will be regenerated.')) return;
            try {
                await api.rpcCall('bwr.system', 'clear_tmp', {});
                toast.success('Temporary files cleared.');
                window.location.hash = '#/storage';
            } catch (e) {
                toast.error('Failed to clear temporary files.');
            }
        });
    }

    // Refresh
    const refreshBtn = _container.querySelector('#storage-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', function() {
        window.location.hash = '#/storage';
    });
}

function cleanup() { _container = null; }

export { render, init, cleanup };
