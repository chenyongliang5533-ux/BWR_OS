/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Layout Module (layout.js)
   Renders top navigation bar and sidebar.
   Shared shell for the entire SPA — rendered once.
   ═══════════════════════════════════════════════════════════════ */

import icons from '../components/icons.js';
import api from '../core/api.js';

/* ── Menu Structure (matches UI_EN spec: 7 groups, 50 pages) ── */
const menuStructure = [
    {
        title: 'Dashboard',
        items: [
            { id: '/dashboard',       label: 'Overview',       icon: 'dashboard' },
            { id: '/device-info',     label: 'Device Info',    icon: 'device' },
            { id: '/cellular-info',   label: 'Cellular Info',  icon: 'cellular' },
            { id: '/ethernet-info',   label: 'Ethernet Info',  icon: 'ethernet' },
            { id: '/wifi-info',       label: 'WiFi Info',      icon: 'wifi' },
            { id: '/ps-info',         label: 'PS Info',        icon: 'process' },
            { id: '/realtime-data',   label: 'Realtime Data',  icon: 'realtime' },
        ]
    },
    {
        title: 'Network',
        items: [
            { id: '/work-mode',       label: 'Work Mode',      icon: 'workmode' },
            { id: '/sim-failover',    label: 'SIM Failover',   icon: 'failover' },
            { id: '/wifi',            label: 'WiFi',           icon: 'wifi' },
            { id: '/firewall',        label: 'Firewall',       icon: 'firewall' },
            { id: '/vlan',            label: 'VLAN',           icon: 'vlan' },
            { id: '/routing',         label: 'Routing',        icon: 'routing' },
            { id: '/dhcp',            label: 'DHCP',           icon: 'dhcp' },
            { id: '/dns',             label: 'DNS',            icon: 'dns' },
        ]
    },
    {
        title: 'Interface',
        items: [
            { id: '/sim1',            label: 'SIM1',           icon: 'sim' },
            { id: '/sim2',            label: 'SIM2',           icon: 'sim' },
            { id: '/wan-lan',         label: 'WAN/LAN',        icon: 'port' },
            { id: '/lan',             label: 'LAN',            icon: 'ethernet' },
            { id: '/rs232',           label: 'RS232',          icon: 'serial' },
            { id: '/rs485',           label: 'RS485',          icon: 'serial' },
            { id: '/di',              label: 'DI',             icon: 'input' },
            { id: '/do',              label: 'DO',             icon: 'output' },
        ]
    },
    {
        title: 'Service',
        items: [
            { id: '/edge-computing',  label: 'Edge Computing', icon: 'edge' },
            { id: '/bw-cloud',        label: 'BW Cloud',       icon: 'cloud' },
            { id: '/data-to-server',  label: 'Data to Server', icon: 'upload' },
            { id: '/sms-app',         label: 'SMS App',        icon: 'sms' },
            { id: '/service/smtp',            label: 'SMTP',           icon: 'mail' },
            { id: '/service/snmp',            label: 'SNMP',           icon: 'monitor' },
            { id: '/service/tr069',           label: 'TR069',          icon: 'tool' },
            { id: '/service/ussd',            label: 'USSD',           icon: 'phone' },
            { id: '/events-reporting',label: 'Events Reporting',icon: 'report' },
        ]
    },
    {
        title: 'System',
        items: [
            { id: '/administration',  label: 'Administration', icon: 'admin' },
            { id: '/certificates',    label: 'Certificates',   icon: 'cert' },
            { id: '/access-control',  label: 'Access Control', icon: 'access' },
            { id: '/maintenance',     label: 'Maintenance',    icon: 'maintenance' },
            { id: '/package-manager', label: 'Package Manager',icon: 'packages' },
            { id: '/firmware',        label: 'Firmware',       icon: 'firmware' },
            { id: '/storage',         label: 'Storage',        icon: 'storage' },
        ]
    },
    {
        title: 'VPN',
        items: [
            { id: '/l2tp',            label: 'L2TP',           icon: 'vpn' },
            { id: '/ipsec',           label: 'IPsec',          icon: 'vpn' },
            { id: '/openvpn',         label: 'OpenVPN',        icon: 'vpn' },
            { id: '/frp',             label: 'FRP',            icon: 'vpn' },
            { id: '/gre',             label: 'GRE',            icon: 'vpn' },
            { id: '/l2tpv3',          label: 'L2TPv3',         icon: 'vpn' },
            { id: '/eoip',            label: 'EoIP',           icon: 'vpn' },
            { id: '/wireguard',       label: 'WireGuard',      icon: 'vpn' },
            { id: '/zerotier',        label: 'ZeroTier',       icon: 'vpn' },
        ]
    },
    {
        title: 'Log',
        items: [
            { id: '/system-log',      label: 'System Log',     icon: 'log' },
            { id: '/modem-log',       label: 'Modem Log',      icon: 'log' },
        ]
    },
];

/* ── Top Navigation Bar ──────────────────────────────────────── */
function renderTopNav() {
    return `
    <nav class="top-nav">
        <div class="nav-left">
            <a class="nav-logo" href="#/dashboard">
                <img src="assets/img/logo.png" alt="BWR">
                <span class="nav-logo-text">BWR_OS</span>
            </a>
            <div class="nav-status" id="nav-status">
                <div class="nav-status-item">
                    <span class="nav-status-dot on" id="ns-eth1"></span>
                    <span>ETH1</span>
                </div>
                <div class="nav-status-item">
                    <span class="nav-status-dot off" id="ns-eth2"></span>
                    <span>ETH2</span>
                </div>
                <div class="nav-status-item">
                    <span class="nav-status-dot on" id="ns-sim1"></span>
                    <span>SIM1</span>
                </div>
                <div class="nav-status-item">
                    <span class="nav-status-dot off" id="ns-sim2"></span>
                    <span>SIM2</span>
                </div>
                <div class="nav-status-item">
                    <div class="signal-bars">
                        <div class="signal-bar active" style="height:5px"></div>
                        <div class="signal-bar active" style="height:8px"></div>
                        <div class="signal-bar active" style="height:11px"></div>
                        <div class="signal-bar active" style="height:14px"></div>
                    </div>
                    <span id="ns-rssi">-72 dBm</span>
                </div>
                <div class="nav-speed" id="ns-speed">↓ 2.3 MB/s  ↑ 0.8 MB/s</div>
            </div>
        </div>
        <div class="nav-right">
            <span class="nav-device-label" id="nav-device-label">BWR352 | v2.1.0</span>
            <div class="nav-notifications" id="nav-notif">
                ${icons.bell}
                <span class="nav-badge" id="nav-notif-count">3</span>
            </div>
            <div class="nav-user" id="nav-user" onclick="document.getElementById('nav-user-menu').classList.toggle('open')">
                admin ${icons.chevron}
                <div class="nav-user-dropdown" id="nav-user-menu">
                    <div class="nav-user-dropdown-item" data-action="password">
                        ${icons.lock} Change Password
                    </div>
                    <div class="nav-user-dropdown-item" data-action="reboot">
                        ${icons.refresh} Reboot Device
                    </div>
                    <div class="nav-user-dropdown-sep"></div>
                    <div class="nav-user-dropdown-item" data-action="logout">
                        ${icons.power} Logout
                    </div>
                </div>
            </div>
        </div>
    </nav>`;
}

/* ── Sidebar ─────────────────────────────────────────────────── */
function renderSidebar() {
    let html = '<aside class="sidebar" id="sidebar">';

    for (const group of menuStructure) {
        html += '<div class="menu-group">';
        html += '<div class="menu-group-title">' + group.title + '</div>';

        for (const item of group.items) {
            const iconHtml = icons[item.icon] || '';
            html += '<a class="menu-item" href="#' + item.id + '" data-route="' + item.id + '">'
                  + iconHtml + item.label + '</a>';
        }

        html += '</div>';
    }

    html += '</aside>';
    return html;
}

/* ── Full Layout Shell ───────────────────────────────────────── */
function render() {
    return renderTopNav()
         + '<div class="app-container">'
         +     renderSidebar()
         +     '<main class="main-content" id="page-content">'
         +         '<div class="page-loading"><div class="spinner"></div></div>'
         +     '</main>'
         + '</div>';
}

/* ── Update Active Menu Item ─────────────────────────────────── */
function setActiveRoute(path) {
    const items = document.querySelectorAll('.menu-item');
    items.forEach(function(el) {
        if (el.dataset.route === path) {
            el.classList.add('active');
        } else {
            el.classList.remove('active');
        }
    });
}

/* ── Bind Layout Events ──────────────────────────────────────── */
function initEvents() {
    // Close user dropdown when clicking outside
    document.addEventListener('click', function(e) {
        const userMenu = document.getElementById('nav-user-menu');
        const userBtn = document.getElementById('nav-user');
        if (userMenu && !userBtn.contains(e.target)) {
            userMenu.classList.remove('open');
        }
    });

    // User menu actions
    document.querySelectorAll('.nav-user-dropdown-item').forEach(function(el) {
        el.addEventListener('click', function(e) {
            e.stopPropagation();
            const action = el.dataset.action;
            if (action === 'logout') api.logout();
            if (action === 'reboot') {
                if (confirm('Reboot the device? Active connections will be interrupted.')) {
                    // Production: api.rpcCall('system', 'reboot', {});
                    alert('Reboot command sent (demo mode).');
                }
            }
            if (action === 'password') {
                window.location.hash = '#/administration';
            }
            document.getElementById('nav-user-menu').classList.remove('open');
        });
    });
}

const layout = { render, setActiveRoute, initEvents, menuStructure };
export default layout;
