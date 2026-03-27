/* ═══════════════════════════════════════════════════════════════
   BWR_OS — L2TPv3 Tunnel Configuration Page (VPN > L2TPv3)
   Layer 2 tunneling over IP/UDP.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _instances = [];
let _editingName = null;

function formatBytes(b) { if(!b||b===0)return'0 B'; const u=['B','KB','MB','GB'];let i=0,v=+b;while(v>=1024&&i<u.length-1){v/=1024;i++;}return v.toFixed(i>0?2:0)+' '+u[i]; }
function formatUptime(s) { if(!s||s<=0)return'-'; s=+s; return `${String(Math.floor(s/3600)).padStart(2,'0')}h ${String(Math.floor((s%3600)/60)).padStart(2,'0')}m ${String(s%60).padStart(2,'0')}s`; }
function statusBadge(st) { const m={up:{c:'badge-success',l:'Up'},connected:{c:'badge-success',l:'Connected'},down:{c:'badge-default',l:'Down'},disabled:{c:'badge-default',l:'Disabled'},error:{c:'badge-danger',l:'Error'}}; const i=m[(st||'down').toLowerCase()]||{c:'badge-default',l:st||'Unknown'}; return `<span class="vpn-badge ${i.c}">${i.l}</span>`; }
function esc(s) { return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

async function loadInstances() {
    try { const r = await api.call('bwr.vpn','list',{vpn_type:'l2tpv3'}); return r?.instances||[]; }
    catch(e) {
        return [{
            name:'l2tpv3_branch', enabled:'1', status:'up',
            local_ip:'192.168.1.1', remote_ip:'203.0.113.20',
            tunnel_id:'1001', peer_tunnel_id:'1002',
            session_id:'2001', peer_session_id:'2002',
            encap:'udp', local_port:'5000', remote_port:'5000',
            rx_bytes:128000, tx_bytes:96000, uptime:7200,
        }];
    }
}

function renderRow(inst, idx) {
    const name=inst.name||`l2tpv3_${idx}`; const en=inst.enabled!=='0'&&inst.enabled!==false;
    return `<tr class="vpn-instance-row" data-name="${esc(name)}">
        <td>${idx+1}</td>
        <td><strong class="vpn-instance-name">${esc(name)}</strong></td>
        <td>${statusBadge(inst.status||(en?'down':'disabled'))}</td>
        <td><div class="vpn-detail-stack">
            <span><strong>Local:</strong> ${esc(inst.local_ip||'-')}</span>
            <span><strong>Remote:</strong> ${esc(inst.remote_ip||'-')}</span>
            <span><strong>Encap:</strong> ${(inst.encap||'udp').toUpperCase()}</span>
            <span><strong>Tunnel ID:</strong> ${inst.tunnel_id||'-'} / ${inst.peer_tunnel_id||'-'}</span>
        </div></td>
        <td><div class="vpn-detail-stack">
            <span><strong>RX:</strong> ${formatBytes(inst.rx_bytes)}</span>
            <span><strong>TX:</strong> ${formatBytes(inst.tx_bytes)}</span>
        </div></td>
        <td>${formatUptime(inst.uptime)}</td>
        <td class="vpn-actions-cell">
            <button class="btn btn-sm btn-icon tun-btn-edit" data-name="${esc(name)}" title="Edit">${icons.get('edit',16)}</button>
            <button class="btn btn-sm btn-icon btn-danger tun-btn-delete" data-name="${esc(name)}" title="Delete">${icons.get('trash',16)}</button>
            <label class="toggle-switch toggle-sm"><input type="checkbox" class="tun-toggle" data-name="${esc(name)}" ${en?'checked':''}><span class="toggle-slider"></span></label>
        </td>
    </tr>`;
}

function renderEditForm(inst) {
    return `<form id="tun-edit-form" class="vpn-edit-form">
        <input type="hidden" name="_name" value="${esc(inst.name||'')}">
        <div class="form-separator"><h4>General</h4></div>
        <div class="form-row"><label class="form-label">Enable</label><div class="form-field">
            <label class="toggle-switch"><input type="checkbox" name="enabled" ${inst.enabled!=='0'?'checked':''}><span class="toggle-slider"></span></label>
        </div></div>

        <div class="form-separator"><h4>Tunnel Endpoints</h4></div>
        <div class="form-row"><label class="form-label">Local IP <span class="text-danger">*</span></label><div class="form-field">
            <input type="text" class="form-input" name="local_ip" value="${esc(inst.local_ip||'')}" placeholder="e.g. 192.168.1.1" required>
        </div></div>
        <div class="form-row"><label class="form-label">Remote IP <span class="text-danger">*</span></label><div class="form-field">
            <input type="text" class="form-input" name="remote_ip" value="${esc(inst.remote_ip||'')}" placeholder="e.g. 203.0.113.20" required>
        </div></div>

        <div class="form-separator"><h4>L2TPv3 Parameters</h4></div>
        <div class="form-row"><label class="form-label">Encapsulation</label><div class="form-field">
            <select class="form-input" name="encap">
                <option value="udp" ${inst.encap!=='ip'?'selected':''}>UDP</option>
                <option value="ip" ${inst.encap==='ip'?'selected':''}>IP</option>
            </select>
            <div class="field-help">UDP works through NAT. IP has lower overhead but requires direct IP connectivity.</div>
        </div></div>
        <div class="form-row"><label class="form-label">Local UDP Port</label><div class="form-field">
            <input type="number" class="form-input" name="local_port" value="${inst.local_port||'5000'}" placeholder="5000" min="1" max="65535">
        </div></div>
        <div class="form-row"><label class="form-label">Remote UDP Port</label><div class="form-field">
            <input type="number" class="form-input" name="remote_port" value="${inst.remote_port||'5000'}" placeholder="5000" min="1" max="65535">
        </div></div>
        <div class="form-row"><label class="form-label">Tunnel ID <span class="text-danger">*</span></label><div class="form-field">
            <input type="number" class="form-input" name="tunnel_id" value="${inst.tunnel_id||''}" placeholder="e.g. 1001" required>
        </div></div>
        <div class="form-row"><label class="form-label">Peer Tunnel ID <span class="text-danger">*</span></label><div class="form-field">
            <input type="number" class="form-input" name="peer_tunnel_id" value="${inst.peer_tunnel_id||''}" placeholder="e.g. 1002" required>
            <div class="field-help">Must match the remote side's tunnel ID.</div>
        </div></div>
        <div class="form-row"><label class="form-label">Session ID</label><div class="form-field">
            <input type="number" class="form-input" name="session_id" value="${inst.session_id||''}" placeholder="e.g. 2001">
        </div></div>
        <div class="form-row"><label class="form-label">Peer Session ID</label><div class="form-field">
            <input type="number" class="form-input" name="peer_session_id" value="${inst.peer_session_id||''}" placeholder="e.g. 2002">
        </div></div>

        <div class="form-separator"><h4>Advanced</h4></div>
        <div class="form-row"><label class="form-label">MTU</label><div class="form-field">
            <input type="number" class="form-input" name="mtu" value="${inst.mtu||''}" placeholder="1488 (default)" min="68" max="9000">
        </div></div>
        <div class="form-row"><label class="form-label">Bridge With</label><div class="form-field">
            <select class="form-input" name="bridge">
                <option value="" ${!inst.bridge?'selected':''}>None (routed)</option>
                <option value="br-lan" ${inst.bridge==='br-lan'?'selected':''}>br-lan (LAN bridge)</option>
            </select>
            <div class="field-help">Bridge the L2TPv3 interface with LAN for transparent L2 extension.</div>
        </div></div>
    </form>`;
}

function renderPage() {
    const rows = _instances.length > 0 ? _instances.map((inst,i)=>renderRow(inst,i)).join('')
        : `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">No L2TPv3 tunnels configured.</td></tr>`;

    return `<div class="page-header"><h2>${icons.get('shield',22)} L2TPv3 Tunnel</h2></div>
    <div class="card"><div class="card-header"><h3>L2TPv3 Tunnels</h3></div>
        <div class="card-body" style="padding:0;"><div class="table-responsive">
            <table class="table vpn-table"><thead><tr>
                <th style="width:40px">#</th><th>Name</th><th>Status</th><th>Details</th><th>Traffic</th><th>Uptime</th><th style="width:140px">Actions</th>
            </tr></thead><tbody id="tun-tbody">${rows}</tbody></table>
        </div></div>
    </div>
    <div class="card"><div class="card-header card-header-collapsible" id="tun-add-toggle">
        <h3>${icons.get('plus',16)} Add New Tunnel</h3><span class="collapse-icon">${icons.get('chevron-down',16)}</span>
    </div><div class="card-body" id="tun-add-body" style="display:none;">
        <div class="form-row"><label class="form-label">Tunnel name <span class="text-danger">*</span></label>
            <div class="form-field" style="display:flex;gap:var(--sp-sm);">
                <input type="text" class="form-input" id="tun-new-name" placeholder="e.g. l2tpv3_branch" pattern="[a-zA-Z0-9_-]+" style="flex:1;">
                <button class="btn btn-primary" id="tun-btn-add">Add</button>
            </div>
        </div>
    </div></div>
    <div class="modal-overlay" id="tun-edit-overlay" style="display:none;">
        <div class="modal vpn-edit-modal"><div class="modal-header"><h3 id="tun-edit-title">Edit Tunnel</h3>
            <button class="btn btn-sm btn-icon modal-close" id="tun-edit-close">${icons.get('x',18)}</button>
        </div><div class="modal-body" id="tun-edit-form-container"></div>
        <div class="modal-footer"><button class="btn" id="tun-edit-cancel">Cancel</button>
            <button class="btn btn-primary" id="tun-edit-save">${icons.get('save',16)} Save &amp; Apply</button>
        </div></div>
    </div>`;
}

/* ── Actions (identical pattern to GRE) ─────────────────────── */
async function addInstance(){const inp=document.getElementById('tun-new-name');const name=(inp?.value||'').trim();if(!name){toast.info('Enter a tunnel name.');inp?.focus();return;}if(!/^[a-zA-Z0-9_-]+$/.test(name)){toast.info('Letters, numbers, underscore, hyphen only.');inp?.focus();return;}if(_instances.some(i=>i.name===name)){toast.info('Name already exists.');inp?.focus();return;}try{await api.call('bwr.vpn','add',{vpn_type:'l2tpv3',name});toast.success('Created.');inp.value='';await refreshInstances();openEdit(name);}catch(e){toast.error('Failed: '+(e.message||e));}}
async function deleteInstance(name){if(!confirm('Delete "'+name+'"?'))return;try{await api.call('bwr.vpn','delete',{vpn_type:'l2tpv3',name});toast.success('Deleted.');await refreshInstances();}catch(e){toast.error('Failed: '+(e.message||e));}}
async function toggleInstance(name,en){try{await api.call('bwr.vpn','toggle',{vpn_type:'l2tpv3',name,enabled:en?'1':'0'});toast.success(en?'Enabled.':'Disabled.');await refreshInstances();}catch(e){toast.error('Failed: '+(e.message||e));}}
async function openEdit(name){_editingName=name;let inst=_instances.find(i=>i.name===name);try{const f=await api.call('bwr.vpn','get',{vpn_type:'l2tpv3',name});if(f&&!f.error)inst={...inst,...f};}catch(e){}if(!inst)inst={name};document.getElementById('tun-edit-title').textContent='Edit: '+name;document.getElementById('tun-edit-form-container').innerHTML=renderEditForm(inst);document.getElementById('tun-edit-overlay').style.display='flex';}
function closeEdit(){_editingName=null;document.getElementById('tun-edit-overlay').style.display='none';}
async function saveInstance(){const form=document.getElementById('tun-edit-form');if(!form)return;const name=form.querySelector('input[name="_name"]')?.value;const data={};form.querySelectorAll('input[name],select[name]').forEach(el=>{if(el.name.startsWith('_'))return;data[el.name]=el.type==='checkbox'?(el.checked?'1':'0'):el.value;});if(!data.local_ip||!data.remote_ip){toast.info('Local and remote IPs required.');return;}if(!data.tunnel_id||!data.peer_tunnel_id){toast.info('Tunnel IDs required.');return;}try{await api.call('bwr.vpn','set',{vpn_type:'l2tpv3',name,config:data});toast.success('Saved.');closeEdit();await refreshInstances();}catch(e){toast.error('Failed: '+(e.message||e));}}
async function refreshInstances(){_instances=await loadInstances();const tb=document.getElementById('tun-tbody');if(tb){tb.innerHTML=_instances.length>0?_instances.map((inst,i)=>renderRow(inst,i)).join(''):`<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">No L2TPv3 tunnels configured.</td></tr>`;bindTableEvents();}}

function bindTableEvents(){if(!_container)return;_container.querySelectorAll('.tun-btn-edit').forEach(b=>{b.onclick=()=>openEdit(b.dataset.name);});_container.querySelectorAll('.tun-btn-delete').forEach(b=>{b.onclick=()=>deleteInstance(b.dataset.name);});_container.querySelectorAll('.tun-toggle').forEach(c=>{c.onchange=()=>toggleInstance(c.dataset.name,c.checked);});}
function bindEvents(){_container=document.querySelector('#page-content');if(!_container)return;const at=document.getElementById('tun-add-toggle'),ab=document.getElementById('tun-add-body');if(at&&ab)at.onclick=()=>{const v=ab.style.display!=='none';ab.style.display=v?'none':'';at.querySelector('.collapse-icon')?.classList.toggle('rotated',!v);};const addBtn=document.getElementById('tun-btn-add');if(addBtn)addBtn.onclick=addInstance;const ni=document.getElementById('tun-new-name');if(ni)ni.onkeydown=(e)=>{if(e.key==='Enter')addInstance();};document.getElementById('tun-edit-close').onclick=closeEdit;document.getElementById('tun-edit-cancel').onclick=closeEdit;document.getElementById('tun-edit-save').onclick=saveInstance;const ov=document.getElementById('tun-edit-overlay');if(ov)ov.onclick=(e)=>{if(e.target===ov)closeEdit();};bindTableEvents();}

export async function render(){_instances=await loadInstances();return renderPage();}
export function init(){bindEvents();}
export function cleanup(){_container=null;_instances=[];_editingName=null;}
