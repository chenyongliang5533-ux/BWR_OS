import api from '../core/api.js';
import toast from '../components/toast.js';

let _state = {};

async function render() {
    _state = await api.getSimFailover();
    const cell = await api.getCellularInfo();

    return `
    <div class="page-header">
        <h1 class="page-title">SIM Card Failover Configuration</h1>
        <p class="page-description">Configure automatic failover between SIM1 and SIM2 for cellular connectivity</p>
    </div>

    <!-- Current SIM Status -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">Current SIM Status</span></div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
                <div style="padding:16px;border:1px solid ${cell.sim1.active ? 'var(--c-success)' : 'var(--c-border)'};border-radius:var(--r-lg);${cell.sim1.active ? 'background:rgba(16,185,129,0.04)' : ''}">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">
                        <span style="font-size:14px;font-weight:600">SIM Card 1</span>
                        <span class="badge ${cell.sim1.active ? 'badge-success' : 'badge-neutral'}">${cell.sim1.active ? 'Active' : 'Inactive'}</span>
                    </div>
                    <div class="info-row"><span class="info-label">Carrier</span><span class="info-value">${cell.sim1.carrier || '—'}</span></div>
                    <div class="info-row"><span class="info-label">Signal</span><span class="info-value">${cell.sim1.rssi ? cell.sim1.rssi + ' dBm' : '—'}</span></div>
                    <div class="info-row"><span class="info-label">Connection</span><span class="info-value">${cell.sim1.network || '—'}</span></div>
                    <div class="info-row"><span class="info-label">IP Address</span><span class="info-value">${cell.sim1.ip || '—'}</span></div>
                </div>
                <div style="padding:16px;border:1px solid ${cell.sim2.active ? 'var(--c-success)' : 'var(--c-border)'};border-radius:var(--r-lg)">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">
                        <span style="font-size:14px;font-weight:600">SIM Card 2</span>
                        <span class="badge badge-neutral">Standby</span>
                    </div>
                    <div class="info-row"><span class="info-label">Carrier</span><span class="info-value">${cell.sim2.carrier || '—'}</span></div>
                    <div class="info-row"><span class="info-label">Signal</span><span class="info-value">${cell.sim2.rssi ? cell.sim2.rssi + ' dBm' : '—'}</span></div>
                    <div class="info-row"><span class="info-label">Connection</span><span class="info-value">${cell.sim2.network || '—'}</span></div>
                    <div class="info-row"><span class="info-label">IP Address</span><span class="info-value">${cell.sim2.ip || '—'}</span></div>
                </div>
            </div>
        </div>
    </div>

    <!-- SIM Priority -->
    <div class="card" style="margin-bottom:20px">
        <div class="card-header"><span class="card-title">SIM Card Priority</span></div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
                ${['sim1-priority','sim2-priority','sim1-only','sim2-only'].map(function(opt) {
                    const labels = { 'sim1-priority':'SIM 1 Priority', 'sim2-priority':'SIM 2 Priority', 'sim1-only':'SIM 1 Only', 'sim2-only':'SIM 2 Only' };
                    const descs  = { 'sim1-priority':'Primary, fallback to SIM2', 'sim2-priority':'Primary, fallback to SIM1', 'sim1-only':'No automatic failover', 'sim2-only':'No automatic failover' };
                    const sel = _state.priority === opt ? 'selected' : '';
                    return '<div class="sf-opt ' + sel + '" data-opt="' + opt + '" onclick="BWR_SF.selectPrio(\'' + opt + '\')">'
                         + '<div style="font-size:13px;font-weight:600;margin-bottom:2px">' + labels[opt] + '</div>'
                         + '<div style="font-size:11px;color:var(--c-text-muted)">' + descs[opt] + '</div></div>';
                }).join('')}
            </div>
        </div>
    </div>

    <!-- Failover Conditions -->
    <div id="sf-failover-cfg" style="${_state.priority.includes('priority') ? '' : 'display:none'}">
        <div class="card" style="margin-bottom:20px">
            <div class="card-header"><span class="card-title">Failover Conditions</span></div>
            <div class="card-body">
                <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:16px;margin-bottom:20px">
                    <div class="form-group"><label class="form-label">Ping Server</label><input class="form-input" id="sf-server" value="${_state.ping_server}"></div>
                    <div class="form-group"><label class="form-label">Interval (sec)</label><input class="form-input" type="number" id="sf-interval" value="${_state.ping_interval}" min="10" max="300"></div>
                    <div class="form-group"><label class="form-label">Ping Count</label><input class="form-input" type="number" id="sf-count" value="${_state.ping_count}" min="1" max="10"></div>
                    <div class="form-group"><label class="form-label">Failure Threshold</label><input class="form-input" type="number" id="sf-threshold" value="${_state.failure_threshold}" min="1" max="10"></div>
                </div>
                <div class="form-hint">The device switches to the backup SIM after consecutive ping failures reach the threshold.</div>

                <div style="margin-top:24px;padding-top:20px;border-top:1px solid var(--c-border)">
                    <div class="form-label" style="margin-bottom:12px">Failback Behavior</div>
                    <div style="display:flex;flex-direction:column;gap:10px">
                        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:13px">
                            <input type="radio" name="failback" value="auto" ${_state.failback === 'auto' ? 'checked' : ''}>
                            <span><strong>Automatic Failback</strong> — return to primary SIM when it recovers</span>
                        </label>
                        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:13px">
                            <input type="radio" name="failback" value="manual" ${_state.failback === 'manual' ? 'checked' : ''}>
                            <span><strong>Manual Only</strong> — stay on backup SIM until manually switched</span>
                        </label>
                    </div>
                </div>

                <div style="margin-top:20px" id="sf-failback-delay" ${_state.failback === 'auto' ? '' : 'style="display:none"'}>
                    <div class="form-group" style="max-width:320px">
                        <label class="form-label">Failback Delay (seconds)</label>
                        <input class="form-input" type="number" id="sf-delay" value="${_state.failback_delay}" min="60" max="3600">
                        <div class="form-hint">Time to wait after primary SIM recovers before switching back</div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <div style="display:flex;justify-content:flex-end;gap:12px">
        <button class="btn" onclick="BWR_SF.reset()">Reset</button>
        <button class="btn btn-primary" onclick="BWR_SF.save()">Save & Apply</button>
    </div>

    <style>
    .sf-opt{padding:14px;border:2px solid var(--c-border);border-radius:var(--r-lg);cursor:pointer;transition:all 0.15s;text-align:center}
    .sf-opt:hover{border-color:var(--c-border-hover)}
    .sf-opt.selected{border-color:var(--c-primary);background:var(--c-primary-light)}
    </style>`;
}

function init() {
    window.BWR_SF = {
        selectPrio: function(opt) {
            _state.priority = opt;
            document.querySelectorAll('.sf-opt').forEach(el => el.classList.toggle('selected', el.dataset.opt === opt));
            document.getElementById('sf-failover-cfg').style.display = opt.includes('priority') ? '' : 'none';
        },
        save: async function() {
            const failback = document.querySelector('input[name="failback"]:checked');
            const data = {
                priority: _state.priority,
                ping_server: document.getElementById('sf-server').value,
                ping_interval: parseInt(document.getElementById('sf-interval').value),
                ping_count: parseInt(document.getElementById('sf-count').value),
                failure_threshold: parseInt(document.getElementById('sf-threshold').value),
                failback: failback ? failback.value : 'auto',
                failback_delay: parseInt(document.getElementById('sf-delay').value),
            };
            await api.saveConfig('sim_failover', data);
            toast.success('SIM failover configuration saved.');
        },
        reset: function() { window.location.hash = '#/sim-failover'; }
    };

    // Toggle failback delay visibility
    document.querySelectorAll('input[name="failback"]').forEach(function(el) {
        el.addEventListener('change', function() {
            document.getElementById('sf-failback-delay').style.display = el.value === 'auto' ? '' : 'none';
        });
    });
}

function destroy() { delete window.BWR_SF; }

export { render, init, destroy };
