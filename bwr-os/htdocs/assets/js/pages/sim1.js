/* ═══════════════════════════════════════════════════════════════
   BWR_OS — SIM1 Configuration Page (sim1.js)
   Interface → SIM1
   
   Features:
   - Auto/Manual APN with authentication (NONE/PAP/CHAP)
   - PIN code management
   - PDP type (IPv4/IPv6/IPv4v6)
   - Network type (AUTO/4G/3G/2G)
   - Band selection (Auto/Manual with checkboxes)
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

const SIM_INDEX = 1;
let _container = null;
let _state = {};
let _cellStatus = {};

/* ── LTE / UMTS / GSM Band Definitions ──────────────────────── */
const LTE_BANDS = [
    { id: 'B1',  freq: '2100 MHz', code: 101 },
    { id: 'B2',  freq: '1900 MHz', code: 102 },
    { id: 'B3',  freq: '1800 MHz', code: 103 },
    { id: 'B4',  freq: '1700 MHz', code: 104 },
    { id: 'B5',  freq: '850 MHz',  code: 105 },
    { id: 'B7',  freq: '2600 MHz', code: 107 },
    { id: 'B8',  freq: '900 MHz',  code: 108 },
    { id: 'B12', freq: '700 MHz',  code: 112 },
    { id: 'B13', freq: '700 MHz',  code: 113 },
    { id: 'B17', freq: '700 MHz',  code: 117 },
    { id: 'B18', freq: '850 MHz',  code: 118 },
    { id: 'B19', freq: '850 MHz',  code: 119 },
    { id: 'B20', freq: '800 MHz',  code: 120 },
    { id: 'B25', freq: '1900 MHz', code: 125 },
    { id: 'B26', freq: '850 MHz',  code: 126 },
    { id: 'B28', freq: '700 MHz',  code: 128 },
    { id: 'B38', freq: '2600 MHz', code: 138 },
    { id: 'B39', freq: '1900 MHz', code: 139 },
    { id: 'B40', freq: '2300 MHz', code: 140 },
    { id: 'B41', freq: '2500 MHz', code: 141 },
];

const UMTS_BANDS = [
    { id: 'B1',  freq: '2100 MHz' },
    { id: 'B2',  freq: '1900 MHz' },
    { id: 'B5',  freq: '850 MHz'  },
    { id: 'B8',  freq: '900 MHz'  },
];

const GSM_BANDS = [
    { id: '850',  freq: '850 MHz'  },
    { id: '900',  freq: '900 MHz'  },
    { id: '1800', freq: '1800 MHz' },
    { id: '1900', freq: '1900 MHz' },
];

/* ── Render ──────────────────────────────────────────────────── */
async function render() {
    _state = await api.getSimConfig(SIM_INDEX);
    _cellStatus = await api.getCellularInfo();

    const sim = SIM_INDEX === 1 ? _cellStatus.sim1 : _cellStatus.sim2;
    const isActive = sim && sim.active;
    const statusColor = isActive ? 'var(--c-success)' : 'var(--c-text-muted)';
    const statusText = isActive ? 'ACTIVE' : 'INACTIVE';
    const statusBg = isActive ? 'var(--c-success-light, #e8f5e9)' : 'var(--c-bg-subtle, #f5f5f5)';

    return `
    <div class="page-header">
        <h1 class="page-title">SIM ${SIM_INDEX} Settings</h1>
        <p class="page-description">Configure SIM card ${SIM_INDEX} parameters including APN, authentication, network type, and band selection</p>
    </div>

    <!-- SIM Status Card -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header">
            <span class="card-title">${icons.get('sim', 18)} SIM ${SIM_INDEX} Status</span>
            <span style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:12px;background:${statusBg};color:${statusColor};font-size:12px;font-weight:600">
                <span style="width:8px;height:8px;border-radius:50%;background:${statusColor}"></span>
                ${statusText}
            </span>
        </div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
                <div class="info-row"><span class="info-label">Operator</span><span class="info-value">${sim?.carrier || '—'}</span></div>
                <div class="info-row"><span class="info-label">Network Type</span><span class="info-value">${sim?.network || '—'}</span></div>
                <div class="info-row"><span class="info-label">IP Address</span><span class="info-value">${sim?.ip || '—'}</span></div>
                <div class="info-row"><span class="info-label">ICCID</span><span class="info-value">${sim?.iccid || '—'}</span></div>
                <div class="info-row"><span class="info-label">IMSI</span><span class="info-value">${sim?.imsi || '—'}</span></div>
                <div class="info-row"><span class="info-label">Signal</span><span class="info-value">${sim?.rssi ? sim.rssi + ' dBm' : '—'}</span></div>
            </div>
        </div>
    </div>

    <!-- APN Configuration -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">APN Configuration</span></div>
        <div class="card-body">
            <div class="form-group" style="margin-bottom:16px">
                <div style="display:flex;align-items:center;justify-content:space-between">
                    <label class="form-label">Auto APN</label>
                    <label class="toggle-switch">
                        <input type="checkbox" id="sim-auto-apn" ${_state.auto_apn ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
                <span class="form-hint">When enabled, APN is automatically configured by the carrier</span>
            </div>

            <div id="sim-manual-apn" style="${_state.auto_apn ? 'display:none' : ''}">
                <div class="form-group" style="margin-bottom:16px">
                    <label class="form-label" for="sim-apn">APN</label>
                    <input type="text" id="sim-apn" class="form-input" value="${_state.apn || ''}" placeholder="e.g. internet, broadband">
                </div>

                <div class="form-group" style="margin-bottom:16px">
                    <label class="form-label" for="sim-auth-type">Authentication Type</label>
                    <select id="sim-auth-type" class="form-select">
                        <option value="none" ${_state.auth_type === 'none' ? 'selected' : ''}>NONE</option>
                        <option value="pap" ${_state.auth_type === 'pap' ? 'selected' : ''}>PAP</option>
                        <option value="chap" ${_state.auth_type === 'chap' ? 'selected' : ''}>CHAP</option>
                    </select>
                </div>

                <div id="sim-auth-credentials" style="${_state.auth_type === 'none' || !_state.auth_type ? 'display:none' : ''}">
                    <div class="form-group" style="margin-bottom:16px">
                        <label class="form-label" for="sim-username">Username</label>
                        <input type="text" id="sim-username" class="form-input" value="${_state.username || ''}" placeholder="Enter username">
                    </div>
                    <div class="form-group" style="margin-bottom:16px">
                        <label class="form-label" for="sim-password">Password</label>
                        <div style="position:relative">
                            <input type="password" id="sim-password" class="form-input" value="${_state.password || ''}" placeholder="Enter password" style="padding-right:40px">
                            <button type="button" id="sim-pw-toggle" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--c-text-muted);padding:4px" title="Show password">
                                ${icons.get('eye', 18)}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- PIN Code -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">PIN Code</span></div>
        <div class="card-body">
            <div class="form-group" style="margin-bottom:16px">
                <div style="display:flex;align-items:center;justify-content:space-between">
                    <label class="form-label">Enable PIN</label>
                    <label class="toggle-switch">
                        <input type="checkbox" id="sim-pin-enable" ${_state.pin_enabled ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
            </div>
            <div id="sim-pin-field" style="${_state.pin_enabled ? '' : 'display:none'}">
                <div class="form-group">
                    <label class="form-label" for="sim-pin">PIN Code</label>
                    <input type="password" id="sim-pin" class="form-input" value="${_state.pin_code || ''}" placeholder="Enter 4-8 digit PIN" maxlength="8" style="max-width:200px">
                </div>
            </div>
        </div>
    </div>

    <!-- Network Settings -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">Network Settings</span></div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
                <div class="form-group">
                    <label class="form-label" for="sim-pdp-type">PDP Type</label>
                    <select id="sim-pdp-type" class="form-select">
                        <option value="ipv4" ${_state.pdp_type === 'ipv4' ? 'selected' : ''}>IPv4</option>
                        <option value="ipv6" ${_state.pdp_type === 'ipv6' ? 'selected' : ''}>IPv6</option>
                        <option value="ipv4v6" ${_state.pdp_type === 'ipv4v6' ? 'selected' : ''}>IPv4/IPv6</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label" for="sim-network-type">Network Type</label>
                    <select id="sim-network-type" class="form-select">
                        <option value="auto" ${_state.network_type === 'auto' ? 'selected' : ''}>AUTO</option>
                        <option value="4g" ${_state.network_type === '4g' ? 'selected' : ''}>ONLY 4G (LTE)</option>
                        <option value="3g" ${_state.network_type === '3g' ? 'selected' : ''}>ONLY 3G (WCDMA)</option>
                        <option value="2g" ${_state.network_type === '2g' ? 'selected' : ''}>ONLY 2G (GSM)</option>
                    </select>
                </div>
            </div>
        </div>
    </div>

    <!-- Band Selection -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">Band Selection</span></div>
        <div class="card-body">
            <div class="form-group" style="margin-bottom:16px">
                <label class="form-label" for="sim-band-mode">Band Selection Mode</label>
                <select id="sim-band-mode" class="form-select" style="max-width:200px">
                    <option value="auto" ${_state.band_mode === 'auto' ? 'selected' : ''}>Automatic</option>
                    <option value="manual" ${_state.band_mode === 'manual' ? 'selected' : ''}>Manual</option>
                </select>
            </div>

            <div id="sim-band-manual" style="${_state.band_mode === 'manual' ? '' : 'display:none'}">
                <!-- LTE Bands -->
                <div style="margin-bottom:16px">
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                        <span style="font-size:13px;font-weight:600;color:var(--c-text)">LTE Bands</span>
                        <label style="font-size:12px;color:var(--c-primary);cursor:pointer" id="sim-lte-selectall">
                            <input type="checkbox" id="sim-lte-all" style="margin-right:4px">Select all
                        </label>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px" id="sim-lte-bands">
                        ${LTE_BANDS.map(function(b) {
                            const checked = !_state.lte_bands || _state.lte_bands.indexOf(b.id) >= 0 ? 'checked' : '';
                            return '<label class="band-checkbox">'
                                + '<input type="checkbox" name="lte_band" value="' + b.id + '" ' + checked + '>'
                                + '<span class="band-label">' + b.id + '</span>'
                                + '<span class="band-freq">' + b.freq + '</span>'
                                + '</label>';
                        }).join('')}
                    </div>
                </div>

                <!-- UMTS Bands -->
                <div style="margin-bottom:16px">
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                        <span style="font-size:13px;font-weight:600;color:var(--c-text)">UMTS Bands</span>
                        <label style="font-size:12px;color:var(--c-primary);cursor:pointer" id="sim-umts-selectall">
                            <input type="checkbox" id="sim-umts-all" style="margin-right:4px">Select all
                        </label>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px" id="sim-umts-bands">
                        ${UMTS_BANDS.map(function(b) {
                            const checked = !_state.umts_bands || _state.umts_bands.indexOf(b.id) >= 0 ? 'checked' : '';
                            return '<label class="band-checkbox">'
                                + '<input type="checkbox" name="umts_band" value="' + b.id + '" ' + checked + '>'
                                + '<span class="band-label">' + b.id + '</span>'
                                + '<span class="band-freq">' + b.freq + '</span>'
                                + '</label>';
                        }).join('')}
                    </div>
                </div>

                <!-- GSM Bands -->
                <div>
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                        <span style="font-size:13px;font-weight:600;color:var(--c-text)">GSM Bands</span>
                        <label style="font-size:12px;color:var(--c-primary);cursor:pointer" id="sim-gsm-selectall">
                            <input type="checkbox" id="sim-gsm-all" style="margin-right:4px">Select all
                        </label>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px" id="sim-gsm-bands">
                        ${GSM_BANDS.map(function(b) {
                            const checked = !_state.gsm_bands || _state.gsm_bands.indexOf(b.id) >= 0 ? 'checked' : '';
                            return '<label class="band-checkbox">'
                                + '<input type="checkbox" name="gsm_band" value="' + b.id + '" ' + checked + '>'
                                + '<span class="band-label">' + b.id + '</span>'
                                + '<span class="band-freq">' + b.freq + '</span>'
                                + '</label>';
                        }).join('')}
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Action Buttons -->
    <div style="display:flex;gap:12px;justify-content:flex-end;margin-bottom:40px">
        <button class="btn btn-secondary" id="sim-btn-reset">Cancel</button>
        <button class="btn btn-primary" id="sim-btn-save">Save & Apply</button>
    </div>
    `;
}

/* ── Init (event binding) ────────────────────────────────────── */
function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // --- Auto APN toggle ---
    const autoApnEl = _container.querySelector('#sim-auto-apn');
    if (autoApnEl) {
        autoApnEl.addEventListener('change', function() {
            const manualSection = _container.querySelector('#sim-manual-apn');
            if (manualSection) {
                manualSection.style.display = this.checked ? 'none' : '';
            }
        });
    }

    // --- Auth type change ---
    const authTypeEl = _container.querySelector('#sim-auth-type');
    if (authTypeEl) {
        authTypeEl.addEventListener('change', function() {
            const credSection = _container.querySelector('#sim-auth-credentials');
            if (credSection) {
                credSection.style.display = this.value === 'none' ? 'none' : '';
            }
        });
    }

    // --- Password visibility toggle ---
    const pwToggle = _container.querySelector('#sim-pw-toggle');
    if (pwToggle) {
        pwToggle.addEventListener('click', function() {
            const pwInput = _container.querySelector('#sim-password');
            if (pwInput) {
                const isPassword = pwInput.type === 'password';
                pwInput.type = isPassword ? 'text' : 'password';
                this.title = isPassword ? 'Hide password' : 'Show password';
            }
        });
    }

    // --- PIN toggle ---
    const pinEnableEl = _container.querySelector('#sim-pin-enable');
    if (pinEnableEl) {
        pinEnableEl.addEventListener('change', function() {
            const pinField = _container.querySelector('#sim-pin-field');
            if (pinField) {
                pinField.style.display = this.checked ? '' : 'none';
            }
        });
    }

    // --- Band mode toggle ---
    const bandModeEl = _container.querySelector('#sim-band-mode');
    if (bandModeEl) {
        bandModeEl.addEventListener('change', function() {
            const manualBands = _container.querySelector('#sim-band-manual');
            if (manualBands) {
                manualBands.style.display = this.value === 'manual' ? '' : 'none';
            }
        });
    }

    // --- Select All for each band group ---
    setupSelectAll('sim-lte-all', 'lte_band');
    setupSelectAll('sim-umts-all', 'umts_band');
    setupSelectAll('sim-gsm-all', 'gsm_band');

    // --- Save button ---
    const saveBtn = _container.querySelector('#sim-btn-save');
    if (saveBtn) {
        saveBtn.addEventListener('click', handleSave);
    }

    // --- Cancel button ---
    const resetBtn = _container.querySelector('#sim-btn-reset');
    if (resetBtn) {
        resetBtn.addEventListener('click', function() {
            window.location.hash = '#/sim' + SIM_INDEX;
        });
    }
}

/* ── Select All helper ───────────────────────────────────────── */
function setupSelectAll(checkboxId, bandName) {
    const allCb = _container.querySelector('#' + checkboxId);
    if (!allCb) return;

    // Check/uncheck all when "Select all" is toggled
    allCb.addEventListener('change', function() {
        const boxes = _container.querySelectorAll('input[name="' + bandName + '"]');
        boxes.forEach(function(cb) { cb.checked = allCb.checked; });
    });

    // Update "Select all" state when individual boxes change
    const boxes = _container.querySelectorAll('input[name="' + bandName + '"]');
    boxes.forEach(function(cb) {
        cb.addEventListener('change', function() {
            const all = _container.querySelectorAll('input[name="' + bandName + '"]');
            const checked = _container.querySelectorAll('input[name="' + bandName + '"]:checked');
            allCb.checked = all.length === checked.length;
            allCb.indeterminate = checked.length > 0 && checked.length < all.length;
        });
    });

    // Set initial state
    const allBoxes = _container.querySelectorAll('input[name="' + bandName + '"]');
    const checkedBoxes = _container.querySelectorAll('input[name="' + bandName + '"]:checked');
    allCb.checked = allBoxes.length === checkedBoxes.length;
    allCb.indeterminate = checkedBoxes.length > 0 && checkedBoxes.length < allBoxes.length;
}

/* ── Collect selected bands ──────────────────────────────────── */
function getSelectedBands(bandName) {
    const checked = _container.querySelectorAll('input[name="' + bandName + '"]:checked');
    return Array.from(checked).map(function(cb) { return cb.value; });
}

/* ── Save handler ────────────────────────────────────────────── */
async function handleSave() {
    const saveBtn = _container.querySelector('#sim-btn-save');
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';
    }

    try {
        const autoApn = _container.querySelector('#sim-auto-apn').checked;

        const data = {
            auto_apn:     autoApn,
            apn:          autoApn ? '' : (_container.querySelector('#sim-apn')?.value || ''),
            auth_type:    autoApn ? 'none' : (_container.querySelector('#sim-auth-type')?.value || 'none'),
            username:     _container.querySelector('#sim-username')?.value || '',
            password:     _container.querySelector('#sim-password')?.value || '',
            pin_enabled:  _container.querySelector('#sim-pin-enable')?.checked || false,
            pin_code:     _container.querySelector('#sim-pin')?.value || '',
            pdp_type:     _container.querySelector('#sim-pdp-type')?.value || 'ipv4',
            network_type: _container.querySelector('#sim-network-type')?.value || 'auto',
            band_mode:    _container.querySelector('#sim-band-mode')?.value || 'auto',
            lte_bands:    getSelectedBands('lte_band'),
            umts_bands:   getSelectedBands('umts_band'),
            gsm_bands:    getSelectedBands('gsm_band'),
        };

        // Validate PIN if enabled
        if (data.pin_enabled && data.pin_code) {
            if (data.pin_code.length < 4 || data.pin_code.length > 8 || !/^\d+$/.test(data.pin_code)) {
                toast.error('PIN code must be 4-8 digits');
                return;
            }
        }

        // Validate APN if manual
        if (!data.auto_apn && !data.apn) {
            toast.error('APN is required when Auto APN is disabled');
            return;
        }

        // Validate credentials if auth is enabled
        if (data.auth_type !== 'none' && (!data.username || !data.password)) {
            toast.error('Username and password are required for ' + data.auth_type.toUpperCase() + ' authentication');
            return;
        }

        await api.saveSimConfig(SIM_INDEX, data);
        toast.success('SIM ' + SIM_INDEX + ' configuration saved. Applying changes...');

    } catch (err) {
        console.error('[SIM' + SIM_INDEX + '] Save error:', err);
        toast.error('Failed to save SIM ' + SIM_INDEX + ' configuration');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save & Apply';
        }
    }
}

/* ── Cleanup ─────────────────────────────────────────────────── */
function cleanup() {
    _container = null;
    _state = {};
    _cellStatus = {};
}

export { render, init, cleanup };
