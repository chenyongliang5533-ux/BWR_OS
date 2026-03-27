/* ═══════════════════════════════════════════════════════════════
   BWR_OS — IPsec Configuration Page (VPN > IPsec)
   
   Uses strongswan. Max 3 tunnels per spec.
   Features: IKEv1/IKEv2, tunnel/transport, PSK/cert auth,
   proposal config, status display per Teltonika screenshots.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';
import icons from '../components/icons.js';
import toast from '../components/toast.js';

let _container = null;
let _instances = [];
let _editingName = null;
const MAX_INSTANCES = 3;

function formatBytes(b){if(!b||b===0)return'0 B';const u=['B','KB','MB','GB'];let i=0,v=+b;while(v>=1024&&i<u.length-1){v/=1024;i++;}return v.toFixed(i>0?2:0)+' '+u[i];}
function formatUptime(s){if(!s||s<=0)return'-';s=+s;return`${String(Math.floor(s/3600)).padStart(2,'0')}h ${String(Math.floor((s%3600)/60)).padStart(2,'0')}m ${String(s%60).padStart(2,'0')}s`;}
function statusBadge(st){const m={connected:{c:'badge-success',l:'Connected'},established:{c:'badge-success',l:'Established'},up:{c:'badge-success',l:'Up'},disconnected:{c:'badge-default',l:'Disconnected'},down:{c:'badge-default',l:'Down'},disabled:{c:'badge-default',l:'Disabled'},connecting:{c:'badge-warning',l:'Connecting...'},error:{c:'badge-danger',l:'Error'}};const i=m[(st||'down').toLowerCase()]||{c:'badge-default',l:st||'Unknown'};return`<span class="vpn-badge ${i.c}">${i.l}</span>`;}
function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

async function loadInstances() {
    try { const r = await api.call('bwr.vpn','list',{vpn_type:'ipsec'}); return r?.instances||[]; }
    catch(e) {
        return [{
            name: 'Example', enabled: '1', status: 'connected',
            type: 'tunnel', ike_version: 'ikev2',
            local_subnet: '192.168.1.0/24', remote_subnet: '192.168.2.0/24',
            remote_host: '84.15.160.198', active_clients: '1/1',
            rx_bytes: 0, tx_bytes: 0, uptime: 117, log_count: 57,
        }];
    }
}

function renderRow(inst, idx) {
    const name = inst.name||`ipsec${idx}`;
    const en = inst.enabled!=='0' && inst.enabled!==false;
    return `<tr class="vpn-instance-row" data-name="${esc(name)}">
        <td>${idx+1}</td>
        <td><strong class="vpn-instance-name">${esc(name)}</strong></td>
        <td>${statusBadge(inst.status||(en?'disconnected':'disabled'))}</td>
        <td><div class="vpn-detail-stack">
            <span><strong>Local subnet:</strong> ${esc(inst.local_subnet||'-')}</span>
            <span><strong>Remote host:</strong> ${esc(inst.remote_host||'-')}</span>
            <span><strong>Remote subnet:</strong> ${esc(inst.remote_subnet||'-')}</span>
            <span><strong>Active:</strong> ${inst.active_clients||'-'}</span>
            <span><strong>Logs:</strong> <a href="#/system-log" class="text-link">${inst.log_count||'0'}</a></span>
        </div></td>
        <td><div class="vpn-detail-stack">
            <span><strong>Type:</strong> ${inst.type||'tunnel'}</span>
            <span><strong>IKE:</strong> ${inst.ike_version||'ikev2'}</span>
        </div></td>
        <td><div class="vpn-detail-stack">
            <span>${formatUptime(inst.uptime)}</span>
            <span><strong>RX:</strong> ${formatBytes(inst.rx_bytes)}</span>
            <span><strong>TX:</strong> ${formatBytes(inst.tx_bytes)}</span>
        </div></td>
        <td class="vpn-actions-cell">
            <button class="btn btn-sm btn-icon tun-btn-edit" data-name="${esc(name)}" title="Edit">${icons.get('edit',16)}</button>
            <button class="btn btn-sm btn-icon btn-danger tun-btn-delete" data-name="${esc(name)}" title="Delete">${icons.get('trash',16)}</button>
            <label class="toggle-switch toggle-sm"><input type="checkbox" class="tun-toggle" data-name="${esc(name)}" ${en?'checked':''}><span class="toggle-slider"></span></label>
        </td>
    </tr>`;
}

function renderEditForm(inst) {
    const ike = inst.ike_version || 'ikev2';
    const authMethod = inst.auth_method || 'psk';

    return `<form id="tun-edit-form" class="vpn-edit-form">
        <input type="hidden" name="_name" value="${esc(inst.name||'')}">

        <div class="form-separator"><h4>General</h4></div>
        <div class="form-row"><label class="form-label">Enable</label><div class="form-field">
            <label class="toggle-switch"><input type="checkbox" name="enabled" ${inst.enabled!=='0'?'checked':''}><span class="toggle-slider"></span></label>
        </div></div>
        <div class="form-row"><label class="form-label">Mode</label><div class="form-field">
            <select class="form-input" name="type">
                <option value="tunnel" ${inst.type!=='transport'?'selected':''}>Tunnel</option>
                <option value="transport" ${inst.type==='transport'?'selected':''}>Transport</option>
            </select>
        </div></div>
        <div class="form-row"><label class="form-label">IKE Version</label><div class="form-field">
            <select class="form-input" name="ike_version">
                <option value="ikev2" ${ike==='ikev2'?'selected':''}>IKEv2 (recommended)</option>
                <option value="ikev1" ${ike==='ikev1'?'selected':''}>IKEv1</option>
            </select>
        </div></div>

        <div class="form-separator"><h4>Endpoints</h4></div>
        <div class="form-row"><label class="form-label">Remote Host <span class="text-danger">*</span></label><div class="form-field">
            <input type="text" class="form-input" name="remote_host" value="${esc(inst.remote_host||'')}" placeholder="IP or hostname" required>
        </div></div>
        <div class="form-row"><label class="form-label">Local ID</label><div class="form-field">
            <input type="text" class="form-input" name="local_id" value="${esc(inst.local_id||'')}" placeholder="e.g. @left or IP (auto if empty)">
            <div class="field-help">IKE identity. Leave empty to use local IP.</div>
        </div></div>
        <div class="form-row"><label class="form-label">Remote ID</label><div class="form-field">
            <input type="text" class="form-input" name="remote_id" value="${esc(inst.remote_id||'')}" placeholder="e.g. @right or IP (auto if empty)">
        </div></div>

        <div class="form-separator"><h4>Authentication</h4></div>
        <div class="form-row"><label class="form-label">Method</label><div class="form-field">
            <select class="form-input" name="auth_method" id="ipsec-auth-method">
                <option value="psk" ${authMethod==='psk'?'selected':''}>Pre-Shared Key (PSK)</option>
                <option value="pubkey" ${authMethod==='pubkey'?'selected':''}>Certificate / Public Key</option>
            </select>
        </div></div>
        <div class="form-row" id="ipsec-psk-row"><label class="form-label">Pre-Shared Key <span class="text-danger">*</span></label><div class="form-field">
            <input type="password" class="form-input" name="psk" value="${esc(inst.psk||'')}" placeholder="Shared secret">
        </div></div>
        <div id="ipsec-cert-rows" style="${authMethod==='pubkey'?'':'display:none'}">
            <div class="form-row"><label class="form-label">Certificate</label><div class="form-field">
                <input type="text" class="form-input" name="cert_file" value="${esc(inst.cert_file||'')}" placeholder="/etc/ipsec.d/certs/my.pem">
                <div class="field-help">Path to local certificate file.</div>
            </div></div>
            <div class="form-row"><label class="form-label">Private Key</label><div class="form-field">
                <input type="text" class="form-input" name="key_file" value="${esc(inst.key_file||'')}" placeholder="/etc/ipsec.d/private/my.key">
            </div></div>
            <div class="form-row"><label class="form-label">CA Certificate</label><div class="form-field">
                <input type="text" class="form-input" name="ca_file" value="${esc(inst.ca_file||'')}" placeholder="/etc/ipsec.d/cacerts/ca.pem">
            </div></div>
        </div>

        <div class="form-separator"><h4>Traffic Selectors</h4></div>
        <div class="form-row"><label class="form-label">Local Subnet <span class="text-danger">*</span></label><div class="form-field">
            <input type="text" class="form-input" name="local_subnet" value="${esc(inst.local_subnet||'')}" placeholder="e.g. 192.168.1.0/24" required>
            <div class="field-help">Local network(s) to route through the tunnel. Comma-separate multiple.</div>
        </div></div>
        <div class="form-row"><label class="form-label">Remote Subnet <span class="text-danger">*</span></label><div class="form-field">
            <input type="text" class="form-input" name="remote_subnet" value="${esc(inst.remote_subnet||'')}" placeholder="e.g. 192.168.2.0/24" required>
        </div></div>

        <div class="form-separator"><h4>Phase 1 (IKE) Proposal</h4></div>
        <div class="form-row"><label class="form-label">Encryption</label><div class="form-field">
            <select class="form-input" name="ike_encryption">
                ${['aes256','aes128','aes192','3des'].map(v=>`<option value="${v}" ${(inst.ike_encryption||'aes256')===v?'selected':''}>${v.toUpperCase()}</option>`).join('')}
            </select>
        </div></div>
        <div class="form-row"><label class="form-label">Hash</label><div class="form-field">
            <select class="form-input" name="ike_hash">
                ${['sha256','sha384','sha512','sha1','md5'].map(v=>`<option value="${v}" ${(inst.ike_hash||'sha256')===v?'selected':''}>${v.toUpperCase()}</option>`).join('')}
            </select>
        </div></div>
        <div class="form-row"><label class="form-label">DH Group</label><div class="form-field">
            <select class="form-input" name="ike_dh_group">
                ${[{v:'modp2048',l:'14 (2048-bit)'},{v:'modp1536',l:'5 (1536-bit)'},{v:'modp3072',l:'15 (3072-bit)'},{v:'modp4096',l:'16 (4096-bit)'},{v:'ecp256',l:'19 (ECP 256)'},{v:'ecp384',l:'20 (ECP 384)'}].map(o=>`<option value="${o.v}" ${(inst.ike_dh_group||'modp2048')===o.v?'selected':''}>${o.l}</option>`).join('')}
            </select>
        </div></div>
        <div class="form-row"><label class="form-label">Lifetime</label><div class="form-field">
            <input type="number" class="form-input" name="ike_lifetime" value="${inst.ike_lifetime||'28800'}" placeholder="28800"> <div class="field-help">Seconds. Default: 28800 (8 hours).</div>
        </div></div>

        <div class="form-separator"><h4>Phase 2 (ESP) Proposal</h4></div>
        <div class="form-row"><label class="form-label">Encryption</label><div class="form-field">
            <select class="form-input" name="esp_encryption">
                ${['aes256','aes128','aes192','3des'].map(v=>`<option value="${v}" ${(inst.esp_encryption||'aes256')===v?'selected':''}>${v.toUpperCase()}</option>`).join('')}
            </select>
        </div></div>
        <div class="form-row"><label class="form-label">Hash</label><div class="form-field">
            <select class="form-input" name="esp_hash">
                ${['sha256','sha384','sha512','sha1','md5'].map(v=>`<option value="${v}" ${(inst.esp_hash||'sha256')===v?'selected':''}>${v.toUpperCase()}</option>`).join('')}
            </select>
        </div></div>
        <div class="form-row"><label class="form-label">PFS Group</label><div class="form-field">
            <select class="form-input" name="esp_pfs">
                ${[{v:'',l:'None'},{v:'modp2048',l:'14 (2048-bit)'},{v:'modp1536',l:'5 (1536-bit)'},{v:'modp3072',l:'15 (3072-bit)'},{v:'ecp256',l:'19 (ECP 256)'}].map(o=>`<option value="${o.v}" ${(inst.esp_pfs||'')=== o.v?'selected':''}>${o.l}</option>`).join('')}
            </select>
        </div></div>
        <div class="form-row"><label class="form-label">Lifetime</label><div class="form-field">
            <input type="number" class="form-input" name="esp_lifetime" value="${inst.esp_lifetime||'3600'}" placeholder="3600"> <div class="field-help">Seconds. Default: 3600 (1 hour).</div>
        </div></div>

        <div class="form-separator"><h4>Advanced</h4></div>
        <div class="form-row"><label class="form-label">DPD Action</label><div class="form-field">
            <select class="form-input" name="dpd_action">
                ${[{v:'restart',l:'Restart'},{v:'clear',l:'Clear'},{v:'hold',l:'Hold'},{v:'none',l:'None'}].map(o=>`<option value="${o.v}" ${(inst.dpd_action||'restart')===o.v?'selected':''}>${o.l}</option>`).join('')}
            </select>
            <div class="field-help">Action when Dead Peer Detection determines the peer is unreachable.</div>
        </div></div>
        <div class="form-row"><label class="form-label">DPD Delay</label><div class="form-field">
            <input type="number" class="form-input" name="dpd_delay" value="${inst.dpd_delay||'30'}" placeholder="30"> <div class="field-help">Seconds between DPD checks.</div>
        </div></div>
        <div class="form-row"><label class="form-label">Start Action</label><div class="form-field">
            <select class="form-input" name="start_action">
                ${[{v:'start',l:'Start immediately'},{v:'trap',l:'On-demand (trap)'},{v:'none',l:'Manual'}].map(o=>`<option value="${o.v}" ${(inst.start_action||'start')===o.v?'selected':''}>${o.l}</option>`).join('')}
            </select>
        </div></div>
    </form>`;
}

function renderPage() {
    const rows = _instances.length > 0 ? _instances.map((inst,i)=>renderRow(inst,i)).join('')
        : `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">No IPsec tunnels configured.</td></tr>`;
    const canAdd = _instances.length < MAX_INSTANCES;

    return `<div class="page-header"><h2>${icons.get('shield',22)} IPsec</h2></div>
    <div class="card"><div class="card-header"><h3>IPsec Tunnels</h3></div>
        <div class="card-body" style="padding:0;"><div class="table-responsive">
            <table class="table vpn-table"><thead><tr>
                <th style="width:40px">#</th><th>Name</th><th>Status</th><th>Details</th><th>Type</th><th>Uptime / Traffic</th><th style="width:140px">Actions</th>
            </tr></thead><tbody id="tun-tbody">${rows}</tbody></table>
        </div></div>
    </div>
    ${canAdd ? `<div class="card"><div class="card-header card-header-collapsible" id="tun-add-toggle">
        <h3>${icons.get('plus',16)} Add New Instance</h3><span class="collapse-icon">${icons.get('chevron-down',16)}</span>
    </div><div class="card-body" id="tun-add-body" style="display:none;">
        <div class="form-row"><label class="form-label">Configuration name <span class="text-danger">*</span></label>
            <div class="form-field" style="display:flex;gap:var(--sp-sm);">
                <input type="text" class="form-input" id="tun-new-name" placeholder="e.g. office_vpn" pattern="[a-zA-Z0-9_-]+" style="flex:1;">
                <button class="btn btn-primary" id="tun-btn-add">Add</button>
            </div>
        </div>
    </div></div>` : `<div class="card"><div class="card-body text-center text-muted" style="padding:16px;">Maximum of ${MAX_INSTANCES} IPsec tunnels reached.</div></div>`}
    <div class="modal-overlay" id="tun-edit-overlay" style="display:none;">
        <div class="modal vpn-edit-modal" style="max-width:700px;max-height:90vh;"><div class="modal-header"><h3 id="tun-edit-title">Edit Tunnel</h3>
            <button class="btn btn-sm btn-icon modal-close" id="tun-edit-close">${icons.get('x',18)}</button>
        </div><div class="modal-body" id="tun-edit-form-container"></div>
        <div class="modal-footer"><button class="btn" id="tun-edit-cancel">Cancel</button>
            <button class="btn btn-primary" id="tun-edit-save">${icons.get('save',16)} Save &amp; Apply</button>
        </div></div>
    </div>`;
}

/* ── Actions ────────────────────────────────────────────────── */
async function addInstance(){
    const inp=document.getElementById('tun-new-name');const name=(inp?.value||'').trim();
    if(!name){toast.info('Enter a name.');inp?.focus();return;}
    if(!/^[a-zA-Z0-9_-]+$/.test(name)){toast.info('Letters, numbers, underscore, hyphen only.');inp?.focus();return;}
    if(_instances.some(i=>i.name===name)){toast.info('Name already exists.');inp?.focus();return;}
    if(_instances.length>=MAX_INSTANCES){toast.info('Maximum '+MAX_INSTANCES+' tunnels.');return;}
    try{await api.call('bwr.vpn','add',{vpn_type:'ipsec',name});toast.success('Created.');inp.value='';await refreshInstances();openEdit(name);}catch(e){toast.error('Failed: '+(e.message||e));}
}
async function deleteInstance(name){if(!confirm('Delete IPsec tunnel "'+name+'"?'))return;try{await api.call('bwr.vpn','delete',{vpn_type:'ipsec',name});toast.success('Deleted.');await refreshInstances();}catch(e){toast.error('Failed: '+(e.message||e));}}
async function toggleInstance(name,en){try{await api.call('bwr.vpn','toggle',{vpn_type:'ipsec',name,enabled:en?'1':'0'});toast.success(en?'Enabled.':'Disabled.');await refreshInstances();}catch(e){toast.error('Failed: '+(e.message||e));}}

async function openEdit(name){
    _editingName=name;
    let inst=_instances.find(i=>i.name===name);
    try{const f=await api.call('bwr.vpn','get',{vpn_type:'ipsec',name});if(f&&!f.error)inst={...inst,...f};}catch(e){}
    if(!inst)inst={name};
    document.getElementById('tun-edit-title').textContent='Edit: '+name;
    document.getElementById('tun-edit-form-container').innerHTML=renderEditForm(inst);
    document.getElementById('tun-edit-overlay').style.display='flex';
    // Auth method toggle
    const authSel=document.getElementById('ipsec-auth-method');
    if(authSel){authSel.onchange=()=>{
        const isPsk=authSel.value==='psk';
        document.getElementById('ipsec-psk-row').style.display=isPsk?'':'none';
        document.getElementById('ipsec-cert-rows').style.display=isPsk?'none':'';
    };}
}
function closeEdit(){_editingName=null;document.getElementById('tun-edit-overlay').style.display='none';}
async function saveInstance(){
    const form=document.getElementById('tun-edit-form');if(!form)return;
    const name=form.querySelector('input[name="_name"]')?.value;
    const data={};
    form.querySelectorAll('input[name],select[name]').forEach(el=>{if(el.name.startsWith('_'))return;data[el.name]=el.type==='checkbox'?(el.checked?'1':'0'):el.value;});
    if(!data.remote_host){toast.info('Remote host is required.');return;}
    if(!data.local_subnet||!data.remote_subnet){toast.info('Local and remote subnets are required.');return;}
    if(data.auth_method==='psk'&&!data.psk){toast.info('Pre-shared key is required.');return;}
    try{await api.call('bwr.vpn','set',{vpn_type:'ipsec',name,config:data});toast.success('Saved.');closeEdit();await refreshInstances();}catch(e){toast.error('Failed: '+(e.message||e));}
}
async function refreshInstances(){
    _instances=await loadInstances();
    const tb=document.getElementById('tun-tbody');
    if(tb){tb.innerHTML=_instances.length>0?_instances.map((inst,i)=>renderRow(inst,i)).join(''):`<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">No IPsec tunnels configured.</td></tr>`;bindTableEvents();}
    // Toggle add section
    const addSec=document.getElementById('tun-add-toggle')?.closest('.card');
    if(addSec)addSec.style.display=_instances.length>=MAX_INSTANCES?'none':'';
}

function bindTableEvents(){if(!_container)return;_container.querySelectorAll('.tun-btn-edit').forEach(b=>{b.onclick=()=>openEdit(b.dataset.name);});_container.querySelectorAll('.tun-btn-delete').forEach(b=>{b.onclick=()=>deleteInstance(b.dataset.name);});_container.querySelectorAll('.tun-toggle').forEach(c=>{c.onchange=()=>toggleInstance(c.dataset.name,c.checked);});}
function bindEvents(){
    _container=document.querySelector('#page-content');if(!_container)return;
    const at=document.getElementById('tun-add-toggle'),ab=document.getElementById('tun-add-body');
    if(at&&ab)at.onclick=()=>{const v=ab.style.display!=='none';ab.style.display=v?'none':'';at.querySelector('.collapse-icon')?.classList.toggle('rotated',!v);};
    const addBtn=document.getElementById('tun-btn-add');if(addBtn)addBtn.onclick=addInstance;
    const ni=document.getElementById('tun-new-name');if(ni)ni.onkeydown=(e)=>{if(e.key==='Enter')addInstance();};
    const ec=document.getElementById('tun-edit-close');if(ec)ec.onclick=closeEdit;
    const ecan=document.getElementById('tun-edit-cancel');if(ecan)ecan.onclick=closeEdit;
    const es=document.getElementById('tun-edit-save');if(es)es.onclick=saveInstance;
    const ov=document.getElementById('tun-edit-overlay');if(ov)ov.onclick=(e)=>{if(e.target===ov)closeEdit();};
    bindTableEvents();
}

export async function render(){_instances=await loadInstances();return renderPage();}
export function init(){bindEvents();}
export function cleanup(){_container=null;_instances=[];_editingName=null;}
