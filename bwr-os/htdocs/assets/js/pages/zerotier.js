/* ═══════════════════════════════════════════════════════════════
   BWR_OS — ZeroTier Configuration Page (VPN > ZeroTier)
   Join ZeroTier virtual networks by Network ID.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _networks = [];
let _nodeInfo = null;

function statusBadge(st){const m={ok:{c:'badge-success',l:'OK'},access_denied:{c:'badge-danger',l:'Access Denied'},requesting:{c:'badge-warning',l:'Requesting...'},not_found:{c:'badge-danger',l:'Not Found'},disconnected:{c:'badge-default',l:'Disconnected'}};const i=m[(st||'disconnected').toLowerCase()]||{c:'badge-default',l:st||'Unknown'};return`<span class="vpn-badge ${i.c}">${i.l}</span>`;}
function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

async function loadData() {
    try {
        const r = await api.call('bwr.vpn','list',{vpn_type:'zerotier'});
        _networks = r?.networks || [];
        _nodeInfo = r?.node || null;
    } catch(e) {
        _nodeInfo = { id: 'a1b2c3d4e5', online: true, version: '1.12.2' };
        _networks = [{
            id: 'af78bf9436b29e45',
            name: 'my-network',
            status: 'ok',
            type: 'PRIVATE',
            assigned_ips: ['10.147.20.15/24'],
            bridge: false,
            device: 'zt3jnoe4xv',
            mac: 'ba:ab:cd:ef:12:34',
        }];
    }
}

function renderNetworkRow(net, idx) {
    const ips = (net.assigned_ips || []).join(', ') || '-';
    return `<tr class="vpn-instance-row" data-id="${esc(net.id)}">
        <td>${idx+1}</td>
        <td><strong class="vpn-instance-name" style="font-family:'Courier New',monospace;font-size:12px;">${esc(net.id)}</strong>
            ${net.name ? `<br><small class="text-muted">${esc(net.name)}</small>` : ''}
        </td>
        <td>${statusBadge(net.status)}<br><small class="text-muted">${esc(net.type||'')}</small></td>
        <td><div class="vpn-detail-stack">
            <span><strong>IPs:</strong> ${esc(ips)}</span>
            <span><strong>Device:</strong> ${esc(net.device||'-')}</span>
            <span><strong>Bridge:</strong> ${net.bridge?'Yes':'No'}</span>
        </div></td>
        <td class="vpn-actions-cell">
            <button class="btn btn-sm btn-danger zt-btn-leave" data-id="${esc(net.id)}" title="Leave network">
                ${icons.get('trash',14)} Leave
            </button>
        </td>
    </tr>`;
}

function renderPage() {
    const rows = _networks.length > 0 ? _networks.map((n,i)=>renderNetworkRow(n,i)).join('')
        : `<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">Not joined to any ZeroTier networks.</td></tr>`;

    const nodeOnline = _nodeInfo?.online;
    const nodeId = _nodeInfo?.id || 'Loading...';

    return `<div class="page-header"><h2>${icons.get('shield',22)} ZeroTier</h2></div>

    <!-- Node info card -->
    <div class="card" style="margin-bottom:var(--sp-lg);">
        <div class="card-header"><h3>ZeroTier Node</h3></div>
        <div class="card-body">
            <div style="display:flex;flex-wrap:wrap;gap:var(--sp-2xl);">
                <div><strong style="font-size:12px;color:var(--c-text-muted);display:block;">Node ID</strong>
                    <code style="font-size:14px;font-weight:600;">${esc(nodeId)}</code></div>
                <div><strong style="font-size:12px;color:var(--c-text-muted);display:block;">Status</strong>
                    <span class="vpn-badge ${nodeOnline?'badge-success':'badge-default'}">${nodeOnline?'Online':'Offline'}</span></div>
                <div><strong style="font-size:12px;color:var(--c-text-muted);display:block;">Version</strong>
                    <span style="font-size:13px;">${esc(_nodeInfo?.version||'-')}</span></div>
            </div>
            <div style="margin-top:var(--sp-md);display:flex;gap:var(--sp-sm);">
                <label class="toggle-switch" title="Enable ZeroTier service">
                    <input type="checkbox" id="zt-service-toggle" ${nodeOnline?'checked':''}>
                    <span class="toggle-slider"></span>
                </label>
                <span style="font-size:13px;color:var(--c-text-secondary);">Service ${nodeOnline?'enabled':'disabled'}</span>
            </div>
        </div>
    </div>

    <!-- Networks table -->
    <div class="card">
        <div class="card-header"><h3>Joined Networks</h3></div>
        <div class="card-body" style="padding:0;"><div class="table-responsive">
            <table class="table vpn-table"><thead><tr>
                <th style="width:40px">#</th><th>Network ID</th><th>Status</th><th>Details</th><th style="width:100px">Actions</th>
            </tr></thead><tbody id="zt-tbody">${rows}</tbody></table>
        </div></div>
    </div>

    <!-- Join network -->
    <div class="card"><div class="card-header card-header-collapsible" id="zt-join-toggle">
        <h3>${icons.get('plus',16)} Join Network</h3><span class="collapse-icon">${icons.get('chevron-down',16)}</span>
    </div><div class="card-body" id="zt-join-body" style="display:none;">
        <div class="form-row"><label class="form-label">Network ID <span class="text-danger">*</span></label>
            <div class="form-field" style="display:flex;gap:var(--sp-sm);">
                <input type="text" class="form-input" id="zt-network-id" placeholder="16-character hex ID (e.g. af78bf9436b29e45)" maxlength="16" pattern="[0-9a-fA-F]{16}" style="flex:1;font-family:'Courier New',monospace;">
                <button class="btn btn-primary" id="zt-btn-join">Join</button>
            </div>
        </div>
        <div class="field-help" style="margin-top:var(--sp-xs);">
            Get the Network ID from your ZeroTier Central dashboard at <a href="https://my.zerotier.com" target="_blank" class="text-link">my.zerotier.com</a>.
            The network administrator must authorize this node (ID: <code>${esc(nodeId)}</code>) after joining.
        </div>
    </div></div>`;
}

/* ── Actions ────────────────────────────────────────────────── */
async function joinNetwork() {
    const inp = document.getElementById('zt-network-id');
    const nid = (inp?.value||'').trim().toLowerCase();
    if (!nid || !/^[0-9a-f]{16}$/.test(nid)) { toast.info('Enter a valid 16-character hex Network ID.'); inp?.focus(); return; }
    if (_networks.some(n=>n.id===nid)) { toast.info('Already joined this network.'); inp?.focus(); return; }
    try {
        await api.call('bwr.vpn','add',{vpn_type:'zerotier',name:nid});
        toast.success('Joined network '+nid+'. Waiting for authorization...');
        inp.value=''; await refresh();
    } catch(e) { toast.error('Failed: '+(e.message||e)); }
}

async function leaveNetwork(nid) {
    if (!confirm('Leave ZeroTier network '+nid+'?')) return;
    try {
        await api.call('bwr.vpn','delete',{vpn_type:'zerotier',name:nid});
        toast.success('Left network.'); await refresh();
    } catch(e) { toast.error('Failed: '+(e.message||e)); }
}

async function toggleService(en) {
    try {
        await api.call('bwr.vpn','toggle',{vpn_type:'zerotier',name:'_service',enabled:en?'1':'0'});
        toast.success('ZeroTier service '+(en?'started':'stopped')+'.');
        await refresh();
    } catch(e) { toast.error('Failed: '+(e.message||e)); }
}

async function refresh() {
    await loadData();
    const tb = document.getElementById('zt-tbody');
    if(tb){
        tb.innerHTML = _networks.length>0 ? _networks.map((n,i)=>renderNetworkRow(n,i)).join('')
            : `<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">Not joined to any ZeroTier networks.</td></tr>`;
        bindTableEvents();
    }
}

function bindTableEvents() {
    if(!_container) return;
    _container.querySelectorAll('.zt-btn-leave').forEach(b=>{b.onclick=()=>leaveNetwork(b.dataset.id);});
}

function bindEvents() {
    _container = document.querySelector('#page-content'); if(!_container) return;

    const jt=document.getElementById('zt-join-toggle'),jb=document.getElementById('zt-join-body');
    if(jt&&jb) jt.onclick=()=>{const v=jb.style.display!=='none';jb.style.display=v?'none':'';jt.querySelector('.collapse-icon')?.classList.toggle('rotated',!v);};

    const joinBtn=document.getElementById('zt-btn-join'); if(joinBtn) joinBtn.onclick=joinNetwork;
    const ni=document.getElementById('zt-network-id'); if(ni) ni.onkeydown=(e)=>{if(e.key==='Enter')joinNetwork();};

    const svcToggle=document.getElementById('zt-service-toggle');
    if(svcToggle) svcToggle.onchange=()=>toggleService(svcToggle.checked);

    bindTableEvents();
}

export async function render(){await loadData();return renderPage();}
export function init(){bindEvents();}
export function cleanup(){_container=null;_networks=[];_nodeInfo=null;}
