import api from '../core/api.js';

function renderInterface(iface, label, type) {
    const connected = iface.connected;
    return `
    <div class="info-section" style="margin-bottom:20px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
            <h2 style="font-size:15px;font-weight:600">${label}</h2>
            <span class="badge ${connected ? 'badge-success' : 'badge-neutral'}">${connected ? 'Connected' : 'Disconnected'}</span>
        </div>
        ${connected ? `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
            <div>
                <div style="font-size:12px;font-weight:500;color:var(--c-text-muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.05em">IPv4 Configuration</div>
                <div class="info-row"><span class="info-label">IP Address</span><span class="info-value">${iface.ipv4}</span></div>
                <div class="info-row"><span class="info-label">Subnet Mask</span><span class="info-value">${iface.mask}</span></div>
                ${iface.gateway ? '<div class="info-row"><span class="info-label">Gateway</span><span class="info-value">' + iface.gateway + '</span></div>' : ''}
                ${iface.dns ? '<div class="info-row"><span class="info-label">DNS</span><span class="info-value">' + iface.dns.join(', ') + '</span></div>' : ''}
                ${iface.dhcp_start ? '<div class="info-row"><span class="info-label">DHCP Range</span><span class="info-value">' + iface.dhcp_start + ' - ' + iface.dhcp_end + '</span></div>' : ''}
            </div>
            <div>
                <div style="font-size:12px;font-weight:500;color:var(--c-text-muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.05em">Interface Details</div>
                <div class="info-row"><span class="info-label">MAC Address</span><span class="info-value" style="font-family:var(--font-mono)">${iface.mac}</span></div>
                <div class="info-row"><span class="info-label">Link Speed</span><span class="info-value">${iface.speed}</span></div>
                <div class="info-row"><span class="info-label">MTU</span><span class="info-value">${iface.mtu}</span></div>
                ${iface.rx ? '<div class="info-row"><span class="info-label">RX / TX</span><span class="info-value">' + iface.rx + ' / ' + iface.tx + '</span></div>' : ''}
                ${iface.ipv6 ? '<div class="info-row"><span class="info-label">IPv6</span><span class="info-value" style="font-family:var(--font-mono)">' + iface.ipv6 + '</span></div>' : ''}
            </div>
        </div>
        ` : '<div style="padding:16px 0;text-align:center;color:var(--c-text-dim);font-size:13px">Interface is not connected</div>'}
    </div>`;
}

async function render() {
    const net = await api.getNetworkInfo();
    let html = '<div class="page-header"><h1 class="page-title">Ethernet Information</h1></div>';
    html += renderInterface(net.wan, 'WAN Interface', 'wan');
    html += renderInterface(net.lan, 'LAN Interface', 'lan');

    // Connected clients
    if (net.lan.clients && net.lan.clients.length > 0) {
        html += '<div class="info-section"><h2 class="section-title">Connected Clients</h2>';
        html += '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">';
        html += '<thead><tr style="text-align:left;border-bottom:2px solid var(--c-border)">'
              + '<th style="padding:8px 12px;color:var(--c-text-muted);font-weight:500">Hostname</th>'
              + '<th style="padding:8px 12px;color:var(--c-text-muted);font-weight:500">IP Address</th>'
              + '<th style="padding:8px 12px;color:var(--c-text-muted);font-weight:500">MAC Address</th>'
              + '</tr></thead><tbody>';
        net.lan.clients.forEach(function(c) {
            html += '<tr style="border-bottom:1px solid #f3f4f6">'
                  + '<td style="padding:8px 12px">' + c.hostname + '</td>'
                  + '<td style="padding:8px 12px;font-family:var(--font-mono)">' + c.ip + '</td>'
                  + '<td style="padding:8px 12px;font-family:var(--font-mono)">' + c.mac + '</td>'
                  + '</tr>';
        });
        html += '</tbody></table></div></div>';
    }

    return html;
}

export { render };
