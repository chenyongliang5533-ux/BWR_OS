/* ═══════════════════════════════════════════════════════════════
   BWR_OS — USSD Page (Service > USSD)
   Send USSD codes to the active SIM and display responses.
   Based on Teltonika implementation pattern per spec.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _history = [];

/* ── Render ──────────────────────────────────────────────────── */
export async function render() {
    // Try to load recent USSD history
    try {
        const res = await api.call('bwr.svcconfig', 'ussd_history');
        _history = res.history || [];
    } catch (e) {
        _history = [];
    }

    return `<div id="page-content" class="page-content">
        <div class="page-header">
            <h1>${icons.get('phone', 22)} USSD</h1>
            <p class="page-desc">Send USSD codes to the active SIM card and view responses.</p>
        </div>

        <div class="card">
            <div class="card-header">
                <h3>Send USSD Code</h3>
            </div>

            <div class="form-group">
                <label class="form-label">USSD <span class="required">*</span></label>
                <div style="display:flex;gap:var(--sp-sm);align-items:flex-start">
                    <input type="text" class="form-input" id="ussd-code"
                        placeholder="e.g. *100#" style="max-width:300px">
                    <button class="btn btn-primary" id="ussd-send-btn">Send</button>
                </div>
            </div>

            <div class="info-box" style="margin-top:var(--sp-md)">
                ${icons.get('info', 16)}
                <span>An USSD message will be sent on the active SIM. Response can take up to 3 minutes.
                The connection might fallback to a lower network type when sending the message.</span>
            </div>

            <div id="ussd-response-area" style="margin-top:var(--sp-lg);display:none">
                <div class="form-section-title">Response</div>
                <div id="ussd-response" class="code-block" style="
                    background:var(--c-surface-alt, var(--c-surface));
                    border:1px solid var(--c-border);
                    border-radius:var(--radius-md);
                    padding:var(--sp-md);
                    font-family:monospace;
                    white-space:pre-wrap;
                    min-height:60px;
                ">—</div>
            </div>
        </div>

        <div class="card" style="margin-top:var(--sp-lg)">
            <div class="card-header">
                <h3>History</h3>
                <button class="btn btn-sm btn-secondary" id="ussd-clear-history"
                    ${_history.length === 0 ? 'disabled' : ''}>Clear</button>
            </div>
            <div id="ussd-history-content">
                ${renderHistory()}
            </div>
        </div>
    </div>`;
}

function renderHistory() {
    if (_history.length === 0) {
        return '<p class="text-muted" style="text-align:center;padding:var(--sp-lg)">No USSD history yet.</p>';
    }
    return `<table class="data-table">
        <thead>
            <tr>
                <th style="width:160px">Time</th>
                <th style="width:120px">Code</th>
                <th>Response</th>
            </tr>
        </thead>
        <tbody>
            ${_history.map(h => `<tr>
                <td>${escapeHtml(h.time)}</td>
                <td><code>${escapeHtml(h.code)}</code></td>
                <td>${escapeHtml(h.response)}</td>
            </tr>`).join('')}
        </tbody>
    </table>`;
}

/* ── Init (event binding) ────────────────────────────────────── */
export function init() {
    _container = document.querySelector('#page-content');
    if (!_container) return;

    // Send USSD
    _container.querySelector('#ussd-send-btn').addEventListener('click', sendUSSD);

    // Enter key sends
    _container.querySelector('#ussd-code').addEventListener('keydown', e => {
        if (e.key === 'Enter') sendUSSD();
    });

    // Clear history
    _container.querySelector('#ussd-clear-history').addEventListener('click', async () => {
        try {
            await api.call('bwr.svcconfig', 'ussd_clear_history');
            _history = [];
            _container.querySelector('#ussd-history-content').innerHTML = renderHistory();
            _container.querySelector('#ussd-clear-history').disabled = true;
            toast.info('History cleared');
        } catch (e) {
            toast.error('Failed to clear history');
        }
    });
}

/* ── Actions ─────────────────────────────────────────────────── */
async function sendUSSD() {
    const input = _container.querySelector('#ussd-code');
    const code = input.value.trim();

    if (!code) { toast.error('Please enter a USSD code'); return; }
    // Basic USSD format validation: starts with * or #, ends with #
    if (!/^[*#]/.test(code) || !code.endsWith('#')) {
        toast.error('USSD code should start with * or # and end with #');
        return;
    }

    const btn = _container.querySelector('#ussd-send-btn');
    const responseArea = _container.querySelector('#ussd-response-area');
    const responsePre = _container.querySelector('#ussd-response');

    btn.disabled = true;
    btn.innerHTML = `${icons.get('loading', 14)} Sending...`;
    responseArea.style.display = '';
    responsePre.textContent = 'Waiting for response...';

    try {
        const result = await api.call('bwr.svcconfig', 'ussd_send', { code });
        const response = result.response || 'No response received';
        responsePre.textContent = response;

        // Add to local history
        const now = new Date();
        const timeStr = now.getFullYear() + '-' +
            String(now.getMonth() + 1).padStart(2, '0') + '-' +
            String(now.getDate()).padStart(2, '0') + ' ' +
            String(now.getHours()).padStart(2, '0') + ':' +
            String(now.getMinutes()).padStart(2, '0') + ':' +
            String(now.getSeconds()).padStart(2, '0');
        _history.unshift({ time: timeStr, code, response });
        _container.querySelector('#ussd-history-content').innerHTML = renderHistory();
        _container.querySelector('#ussd-clear-history').disabled = false;

        toast.success('USSD response received');
    } catch (e) {
        responsePre.textContent = 'Error: ' + e.message;
        toast.error('USSD send failed: ' + e.message);
    }

    btn.disabled = false;
    btn.innerHTML = 'Send';
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function cleanup() {
    _container = null;
    _history = [];
}
