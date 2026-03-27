/* ═══════════════════════════════════════════════════════════════
   BWR_OS — FRP Configuration Page (VPN > FRP)
   
   FRP is cloud-controlled — BW Cloud sends MQTT commands to
   start/stop frpc tunnels. This page shows status and allows
   manual override.
   
   Per spec: "与 BW_CLOUD 配合使用, 通过 BW_CLOUD 下发的指令进行开启或关闭"
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _tunnels = [];
let _config = {};

function statusBadge(st){const m={connected:{c:'badge-success',l:'Connected'},running:{c:'badge-success',l:'Running'},disconnected:{c:'badge-default',l:'Disconnected'},stopped:{c:'badge-default',l:'Stopped'},error:{c:'badge-danger',l:'Error'},connecting:{c:'badge-warning',l:'Connecting...'}};const i=m[(st||'disconnected').toLowerCase()]||{c:'badge-default',l:st||'Unknown'};return`<span class="vpn-badge ${i.c}">${i.l}</span>`;}
function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

async function loadData() {
    try {
        const r = await api.call('bwr.vpn','list',{vpn_type:'frp'});
        _tunnels = r?.tunnels || [];
        _config = r?.config || {};
    } catch(e) {
        _config = {
            enabled: '1',
            server_addr: 'www.bitswaving.com/frp',
            status: 'connected',
            cloud_controlled: true,
        };
        _tunnels = [
            {
                name: 'Tunnel-BW-DEV-001-1774317424111',
                type: 'tcp',
                local_port: 22,
                remote_port: 16022,
                server_addr: 'www.bitswaving.com/frp',
                status: 'connected',
                source: 'cloud',
            },
        ];
    }
}

function renderTunnelRow(tun, idx) {
    const src = tun.source === 'cloud' ? `<span class="vpn-badge badge-default" style="font-size:10px;">Cloud</span>` 
        : `<span class="vpn-badge badge-default" style="font-size:10px;">Manual</span>`;
    return `<tr class="vpn-instance-row">
        <td>${idx+1}</td>
        <td><div class="vpn-detail-stack">
            <strong style="font-size:12px;word-break:break-all;">${esc(tun.name||'-')}</strong>
            ${src}
        </div></td>
        <td>${statusBadge(tun.status)}</td>
        <td><div class="vpn-detail-stack">
            <span><strong>Type:</strong> ${(tun.type||'tcp').toUpperCase()}</span>
            <span><strong>Local:</strong> 127.0.0.1:${tun.local_port||'-'}</span>
            <span><strong>Remote:</strong> :${tun.remote_port||'-'}</span>
        </div></td>
        <td><div class="vpn-detail-stack">
            <span>${esc(tun.server_addr||_config.server_addr||'-')}</span>
        </div></td>
    </tr>`;
}

function renderPage() {
    const svcEnabled = _config.enabled !== '0';
    const svcStatus = _config.status || 'disconnected';
    const rows = _tunnels.length > 0 ? _tunnels.map((t,i)=>renderTunnelRow(t,i)).join('')
        : `<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">No active FRP tunnels. Tunnels are managed by BW Cloud.</td></tr>`;

    return `<div class="page-header"><h2>${icons.get('shield',22)} FRP</h2></div>

    <!-- Info banner -->
    <div class="alert alert-info" style="margin-bottom:var(--sp-lg);">
        ${icons.get('info',16)}
        <div>
            <strong>Cloud-Controlled Service</strong> — FRP tunnels are managed remotely through the 
            <a href="#/bw-cloud" class="text-link">BW Cloud</a> platform via MQTT commands.
            You can enable/disable the FRP service here, but tunnel creation and removal is controlled by the cloud.
        </div>
    </div>

    <!-- Service status -->
    <div class="card" style="margin-bottom:var(--sp-lg);">
        <div class="card-header"><h3>FRP Service</h3></div>
        <div class="card-body">
            <div style="display:flex;flex-wrap:wrap;gap:var(--sp-2xl);align-items:center;">
                <div><strong style="font-size:12px;color:var(--c-text-muted);display:block;">Service</strong>
                    <div style="display:flex;align-items:center;gap:var(--sp-sm);margin-top:var(--sp-xs);">
                        <label class="toggle-switch"><input type="checkbox" id="frp-svc-toggle" ${svcEnabled?'checked':''}><span class="toggle-slider"></span></label>
                        <span style="font-size:13px;">${svcEnabled?'Enabled':'Disabled'}</span>
                    </div>
                </div>
                <div><strong style="font-size:12px;color:var(--c-text-muted);display:block;">Connection</strong>
                    ${statusBadge(svcStatus)}</div>
                <div><strong style="font-size:12px;color:var(--c-text-muted);display:block;">Server</strong>
                    <span style="font-size:13px;">${esc(_config.server_addr||'Not configured')}</span></div>
            </div>
        </div>
    </div>

    <!-- Active tunnels -->
    <div class="card">
        <div class="card-header">
            <h3>Active Tunnels</h3>
        </div>
        <div class="card-body" style="padding:0;"><div class="table-responsive">
            <table class="table vpn-table"><thead><tr>
                <th style="width:40px">#</th><th>Tunnel</th><th>Status</th><th>Ports</th><th>Server</th>
            </tr></thead><tbody id="frp-tbody">${rows}</tbody></table>
        </div></div>
    </div>

    <!-- Manual server config (collapsible) -->
    <div class="card"><div class="card-header card-header-collapsible" id="frp-config-toggle">
        <h3>${icons.get('edit',16)} Server Configuration</h3><span class="collapse-icon">${icons.get('chevron-down',16)}</span>
    </div><div class="card-body" id="frp-config-body" style="display:none;">
        <form id="frp-config-form" class="vpn-edit-form">
            <div class="form-row"><label class="form-label">FRP Server Address</label><div class="form-field">
                <input type="text" class="form-input" name="server_addr" value="${esc(_config.server_addr||'')}" placeholder="e.g. frp.bitswaving.com">
                <div class="field-help">Pre-configured by BW Cloud. Only change if using a custom FRP server.</div>
            </div></div>
            <div class="form-row"><label class="form-label">Server Port</label><div class="form-field">
                <input type="number" class="form-input" name="server_port" value="${_config.server_port||'7000'}" placeholder="7000">
            </div></div>
            <div class="form-row"><label class="form-label">Token</label><div class="form-field">
                <input type="password" class="form-input" name="token" value="${esc(_config.token||'')}" placeholder="Authentication token (if required)">
            </div></div>
            <div style="display:flex;justify-content:flex-end;margin-top:var(--sp-md);">
                <button type="button" class="btn btn-primary" id="frp-config-save">${icons.get('save',14)} Save</button>
            </div>
        </form>
    </div></div>`;
}

/* ── Actions ────────────────────────────────────────────────── */
async function toggleService(en) {
    try {
        await api.call('bwr.vpn','toggle',{vpn_type:'frp',name:'_service',enabled:en?'1':'0'});
        toast.success('FRP service '+(en?'started':'stopped')+'.');
        await refresh();
    } catch(e) { toast.error('Failed: '+(e.message||e)); }
}

async function saveConfig() {
    const form = document.getElementById('frp-config-form');
    if(!form) return;
    const data = {};
    form.querySelectorAll('input[name]').forEach(el=>{ data[el.name]=el.value; });
    try {
        await api.call('bwr.vpn','set',{vpn_type:'frp',name:'_config',config:data});
        toast.success('Server configuration saved.');
    } catch(e) { toast.error('Failed: '+(e.message||e)); }
}

async function refresh() {
    await loadData();
    const tb = document.getElementById('frp-tbody');
    if(tb){
        tb.innerHTML = _tunnels.length>0 ? _tunnels.map((t,i)=>renderTunnelRow(t,i)).join('')
            : `<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">No active FRP tunnels.</td></tr>`;
    }
}

function bindEvents() {
    _container = document.querySelector('#page-content'); if(!_container) return;

    const svcToggle = document.getElementById('frp-svc-toggle');
    if(svcToggle) svcToggle.onchange = () => toggleService(svcToggle.checked);

    const ct=document.getElementById('frp-config-toggle'),cb=document.getElementById('frp-config-body');
    if(ct&&cb) ct.onclick=()=>{const v=cb.style.display!=='none';cb.style.display=v?'none':'';ct.querySelector('.collapse-icon')?.classList.toggle('rotated',!v);};

    const saveBtn = document.getElementById('frp-config-save');
    if(saveBtn) saveBtn.onclick = saveConfig;
}

export async function render(){await loadData();return renderPage();}
export function init(){bindEvents();}
export function cleanup(){_container=null;_tunnels=[];_config={};}
