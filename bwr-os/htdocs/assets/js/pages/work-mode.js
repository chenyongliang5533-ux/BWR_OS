import api from '../core/api.js';
import toast from '../components/toast.js';

let _state = {};

async function render() {
    _state = await api.getWorkMode();

    const isGw = _state.mode === 'gateway';

    return `
    <div class="page-header">
        <h1 class="page-title">Work Mode Configuration</h1>
        <p class="page-description">Configure device operating mode and network interface priority</p>
    </div>

    <!-- Operating Mode -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">Device Operating Mode</span></div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
                <div class="wm-mode-opt ${isGw ? 'selected' : ''}" data-mode="gateway" onclick="BWR_WM.selectMode('gateway')">
                    <div style="font-size:15px;font-weight:600;margin-bottom:4px">Gateway Mode</div>
                    <div style="font-size:12px;color:var(--c-text-muted)">Device acts as a network gateway with NAT, routing, and firewall</div>
                </div>
                <div class="wm-mode-opt ${!isGw ? 'selected' : ''}" data-mode="bridge" onclick="BWR_WM.selectMode('bridge')">
                    <div style="font-size:15px;font-weight:600;margin-bottom:4px">Bridge Mode</div>
                    <div style="font-size:12px;color:var(--c-text-muted)">Transparent bridge, passing traffic without NAT</div>
                </div>
            </div>
            <div id="wm-bridge-alert" class="alert alert-warning" style="margin-top:16px;${isGw ? 'display:none' : ''}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                <span>In Bridge Mode, you need a static IP address to access the web UI.</span>
            </div>
        </div>
    </div>

    <!-- Interface Priority (Gateway mode only) -->
    <div id="wm-gw-options" style="${isGw ? '' : 'display:none'}">
        <div class="card" style="margin-bottom:20px">
            <div class="card-header"><span class="card-title">Interface Priority</span></div>
            <div class="card-body">
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
                    ${['wired_only','cellular_only','wired_priority','cellular_priority'].map(function(opt) {
                        const labels = {
                            wired_only: 'Wired Only',
                            cellular_only: 'Cellular Only',
                            wired_priority: 'Wired Priority',
                            cellular_priority: 'Cellular Priority'
                        };
                        const sel = _state.interface_priority === opt ? 'selected' : '';
                        return '<div class="wm-prio-opt ' + sel + '" data-prio="' + opt + '" onclick="BWR_WM.selectPrio(\'' + opt + '\')">'
                             + '<div style="font-size:13px;font-weight:500">' + labels[opt] + '</div></div>';
                    }).join('')}
                </div>
            </div>
        </div>

        <!-- Failover Settings -->
        <div id="wm-failover" style="${(_state.interface_priority === 'wired_priority' || _state.interface_priority === 'cellular_priority') ? '' : 'display:none'}">
            <div class="card" style="margin-bottom:20px">
                <div class="card-header"><span class="card-title">Failover Settings</span></div>
                <div class="card-body">
                    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px">
                        <div class="form-group">
                            <label class="form-label">Ping Server Address</label>
                            <input class="form-input" type="text" id="wm-ping-server" value="${_state.ping_server}">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Ping Interval (seconds)</label>
                            <input class="form-input" type="number" id="wm-ping-interval" value="${_state.ping_interval}" min="10" max="300">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Number of Pings</label>
                            <input class="form-input" type="number" id="wm-ping-count" value="${_state.ping_count}" min="1" max="10">
                        </div>
                    </div>
                    <div class="form-group" style="max-width:320px">
                        <label class="form-label">Failure Threshold</label>
                        <input class="form-input" type="number" id="wm-fail-thresh" value="${_state.failure_threshold}" min="1" max="10">
                        <div class="form-hint">Device switches to backup after this many consecutive ping failures</div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Current Status -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">Current Status</span></div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px">
                <div>
                    <div class="form-label">Active Mode</div>
                    <div style="font-size:14px;font-weight:500;color:var(--c-text)">${_state.active_mode}</div>
                </div>
                <div>
                    <div class="form-label">Active Interface</div>
                    <div style="font-size:14px;font-weight:500;color:var(--c-text)">${_state.active_interface}</div>
                </div>
                <div>
                    <div class="form-label">Last Failover</div>
                    <div style="font-size:14px;font-weight:500;color:var(--c-text)">${_state.last_failover}</div>
                </div>
            </div>
        </div>
    </div>

    <!-- Save Button -->
    <div style="display:flex;justify-content:flex-end;gap:12px">
        <button class="btn" onclick="BWR_WM.reset()">Reset</button>
        <button class="btn btn-primary" onclick="BWR_WM.save()">Save & Apply</button>
    </div>

    <style>
    .wm-mode-opt,.wm-prio-opt{padding:16px;border:2px solid var(--c-border);border-radius:var(--r-lg);cursor:pointer;transition:all 0.15s}
    .wm-mode-opt:hover,.wm-prio-opt:hover{border-color:var(--c-border-hover)}
    .wm-mode-opt.selected,.wm-prio-opt.selected{border-color:var(--c-primary);background:var(--c-primary-light)}
    </style>`;
}

function init() {
    // Expose functions to onclick handlers
    window.BWR_WM = {
        selectMode: function(mode) {
            _state.mode = mode;
            document.querySelectorAll('.wm-mode-opt').forEach(el => {
                el.classList.toggle('selected', el.dataset.mode === mode);
            });
            const gwOpts = document.getElementById('wm-gw-options');
            const bridgeAlert = document.getElementById('wm-bridge-alert');
            if (mode === 'gateway') {
                gwOpts.style.display = '';
                bridgeAlert.style.display = 'none';
            } else {
                gwOpts.style.display = 'none';
                bridgeAlert.style.display = '';
            }
        },
        selectPrio: function(prio) {
            _state.interface_priority = prio;
            document.querySelectorAll('.wm-prio-opt').forEach(el => {
                el.classList.toggle('selected', el.dataset.prio === prio);
            });
            const failover = document.getElementById('wm-failover');
            if (prio === 'wired_priority' || prio === 'cellular_priority') {
                failover.style.display = '';
            } else {
                failover.style.display = 'none';
            }
        },
        save: async function() {
            const data = {
                mode: _state.mode,
                interface_priority: _state.interface_priority,
                ping_server: document.getElementById('wm-ping-server').value,
                ping_interval: parseInt(document.getElementById('wm-ping-interval').value),
                ping_count: parseInt(document.getElementById('wm-ping-count').value),
                failure_threshold: parseInt(document.getElementById('wm-fail-thresh').value),
            };
            await api.saveConfig('workmode', data);
            toast.success('Work mode configuration saved.');
        },
        reset: function() {
            window.location.hash = '#/work-mode';
        }
    };
}

function destroy() {
    delete window.BWR_WM;
}

export { render, init, destroy };
