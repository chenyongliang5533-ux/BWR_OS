/**
 * l2tp.js — L2TP VPN configuration page
 * Supports L2TP Client and L2TP Server modes
 * Uses shared VPN helper for instance management
 */

import VpnHelper from './vpn-helper.js';
import api from '../core/api.js';

/**
 * Status columns shown in the instance table
 */
const STATUS_COLUMNS = [
    {
        label: 'Details',
        render: (inst) => {
            const mode = inst.mode || inst.role || 'client';
            if (mode === 'server') {
                return `<div class="vpn-detail-stack">
                    <span><strong>Local IP:</strong> ${inst.local_ip || '-'}</span>
                    <span><strong>Remote IP:</strong> ${inst.remote_ip || '-'}</span>
                    <span><strong>Active clients:</strong> ${inst.active_clients || '0'}</span>
                    <span><strong>Logs:</strong> <a href="#/log/system" class="text-link">${inst.log_count || '0'}</a></span>
                </div>`;
            }
            return `<div class="vpn-detail-stack">
                <span><strong>Server:</strong> ${inst.server || '-'}</span>
                <span><strong>Local IP:</strong> ${inst.local_ip || '-'}</span>
                <span><strong>Remote IP:</strong> ${inst.remote_ip || '-'}</span>
                <span><strong>Username:</strong> ${inst.username || '-'}</span>
                <span><strong>Logs:</strong> <a href="#/log/system" class="text-link">${inst.log_count || '0'}</a></span>
            </div>`;
        }
    },
    {
        label: 'Traffic',
        render: (inst) => {
            const rx = VpnHelper.prototype ? '0' : '0';
            return `<div class="vpn-detail-stack">
                <span><strong>RX:</strong> ${formatB(inst.rx_bytes)}</span>
                <span><strong>TX:</strong> ${formatB(inst.tx_bytes)}</span>
            </div>`;
        }
    },
    {
        label: 'Uptime',
        render: (inst) => formatU(inst.uptime)
    },
];

function formatB(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0, val = +bytes;
    while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
    return val.toFixed(i > 0 ? 2 : 0) + ' ' + units[i];
}

function formatU(seconds) {
    if (!seconds || seconds <= 0) return '-';
    const s = +seconds;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
}

/**
 * Config fields for the edit form
 * forMode: restricts field to specific modes
 */
const CONFIG_FIELDS = [
    // ---- Shared fields ----
    { type: 'separator', key: '_sep_general', label: 'General Settings' },
    {
        key: 'mode', label: 'Mode', type: 'select', required: true,
        options: [
            { value: 'client', label: 'Client' },
            { value: 'server', label: 'Server' },
        ],
        help: 'Client connects to a remote L2TP server. Server accepts incoming L2TP connections.',
    },
    {
        key: 'enabled', label: 'Enable', type: 'checkbox', default: '1',
    },

    // ---- Client fields ----
    { type: 'separator', key: '_sep_client', label: 'Client Configuration',
      depends: { field: 'mode', value: 'client' } },
    {
        key: 'server', label: 'Server Address', type: 'text', required: true,
        placeholder: 'e.g. vpn.example.com or 203.0.113.1',
        help: 'Hostname or IP address of the L2TP server.',
        depends: { field: 'mode', value: 'client' },
    },
    {
        key: 'username', label: 'Username', type: 'text',
        placeholder: 'PPP username',
        depends: { field: 'mode', value: 'client' },
    },
    {
        key: 'password', label: 'Password', type: 'password',
        placeholder: 'PPP password',
        depends: { field: 'mode', value: 'client' },
    },
    {
        key: 'ipsec_secret', label: 'IPsec Pre-Shared Key', type: 'password',
        placeholder: 'Optional — leave empty to disable IPsec',
        help: 'If set, the L2TP tunnel will be wrapped in IPsec encryption (L2TP/IPsec).',
        depends: { field: 'mode', value: 'client' },
    },
    {
        key: 'mtu', label: 'MTU', type: 'number', default: '1460',
        placeholder: '1460',
        help: 'Maximum Transmission Unit. Typical values: 1460 for L2TP, 1400 for L2TP/IPsec.',
        depends: { field: 'mode', value: 'client' },
    },
    {
        key: 'defaultroute', label: 'Default Route', type: 'checkbox', default: '0',
        help: 'Send all traffic through this VPN tunnel.',
        depends: { field: 'mode', value: 'client' },
    },
    {
        key: 'peerdns', label: 'Use Peer DNS', type: 'checkbox', default: '1',
        help: 'Accept DNS servers pushed by the remote server.',
        depends: { field: 'mode', value: 'client' },
    },

    // ---- Server fields ----
    { type: 'separator', key: '_sep_server', label: 'Server Configuration',
      depends: { field: 'mode', value: 'server' } },
    {
        key: 'local_ip', label: 'Local IP', type: 'text', required: true,
        placeholder: 'e.g. 192.168.0.1',
        help: 'IP address assigned to the server side of the tunnel.',
        depends: { field: 'mode', value: 'server' },
    },
    {
        key: 'remote_ip_start', label: 'Client IP Range Start', type: 'text', required: true,
        placeholder: 'e.g. 192.168.0.20',
        help: 'Start of IP range allocated to connecting clients.',
        depends: { field: 'mode', value: 'server' },
    },
    {
        key: 'remote_ip_end', label: 'Client IP Range End', type: 'text', required: true,
        placeholder: 'e.g. 192.168.0.30',
        help: 'End of IP range allocated to connecting clients.',
        depends: { field: 'mode', value: 'server' },
    },
    {
        key: 'chap_secrets', label: 'User Credentials', type: 'textarea',
        placeholder: '# username    server    password    ip\nuser1    *    secret123    *',
        help: 'One line per user in chap-secrets format: username server password ip-address. Use * for wildcard.',
        rows: 5,
        depends: { field: 'mode', value: 'server' },
    },
    {
        key: 'auth_type', label: 'Authentication', type: 'select',
        options: [
            { value: 'chap', label: 'CHAP (recommended)' },
            { value: 'pap', label: 'PAP' },
            { value: 'both', label: 'CHAP + PAP' },
        ],
        default: 'chap',
        depends: { field: 'mode', value: 'server' },
    },
    {
        key: 'server_ipsec_secret', label: 'IPsec Pre-Shared Key', type: 'password',
        placeholder: 'Optional — leave empty to disable IPsec',
        help: 'If set, requires connecting clients to use IPsec.',
        depends: { field: 'mode', value: 'server' },
    },

    // ---- Advanced (both modes) ----
    { type: 'separator', key: '_sep_advanced', label: 'Advanced Settings' },
    {
        key: 'keepalive', label: 'LCP Echo Interval', type: 'number', default: '10',
        placeholder: '10',
        help: 'Seconds between LCP echo requests. Set 0 to disable.',
    },
    {
        key: 'keepalive_failures', label: 'LCP Echo Failures', type: 'number', default: '5',
        placeholder: '5',
        help: 'Number of missed echo replies before connection is considered dead.',
    },
    {
        key: 'debug', label: 'Debug Logging', type: 'checkbox', default: '0',
        help: 'Enable verbose PPP debug logging to system log.',
    },
];

/**
 * Create the VPN helper instance
 */
const helper = VpnHelper({
    vpnType: 'l2tp',
    title: 'L2TP',
    maxInstances: 0,
    statusColumns: STATUS_COLUMNS,
    configFields: CONFIG_FIELDS,
    modes: [
        { value: 'client', label: 'Client' },
        { value: 'server', label: 'Server' },
    ],
    onBeforeSave: (name, data) => {
        // Validate required fields based on mode
        if (data.mode === 'client') {
            if (!data.server) {
                import('../components/toast.js').then(m => m.default.info('Server address is required.'));
                return null;
            }
        } else if (data.mode === 'server') {
            if (!data.local_ip || !data.remote_ip_start || !data.remote_ip_end) {
                import('../components/toast.js').then(m => m.default.info('Local IP and client IP range are required.'));
                return null;
            }
        }
        return data;
    },
});

/**
 * Fetch instance list from API (with DEV_MODE mock support)
 */
async function loadInstances() {
    try {
        const result = await api.call('bwr.vpn', 'list', { vpn_type: 'l2tp' });
        return result?.instances || [];
    } catch (e) {
        // DEV_MODE mock data
        return [
            {
                name: 'office',
                mode: 'client',
                enabled: '1',
                status: 'connected',
                server: '188.69.xx.xx',
                local_ip: '192.168.0.20',
                remote_ip: '192.168.0.1',
                username: 'user',
                rx_bytes: 386,
                tx_bytes: 386,
                uptime: 98,
                log_count: 36,
            },
            {
                name: 'lan_access',
                mode: 'server',
                enabled: '1',
                status: 'up',
                local_ip: '192.168.0.1',
                remote_ip: '192.168.0.20 - 192.168.0.30',
                active_clients: '1/1',
                rx_bytes: 386,
                tx_bytes: 386,
                uptime: 178,
                log_count: 61,
            },
        ];
    }
}

/**
 * Page render — called by router.js
 */
export async function render() {
    const instances = await loadInstances();
    return helper.renderPage(instances);
}

/**
 * Page init — called after render for event binding
 */
export function init() {
    helper.bindEvents();
}

/**
 * Cleanup — called when navigating away
 */
export function cleanup() {
    // nothing to clean up currently
}
