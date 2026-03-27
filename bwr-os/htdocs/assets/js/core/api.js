const DEV_MODE = false;
const BWR_API_BASE = '/ubus';
let _rpcId = 0;
let _token = null;

function getToken() {
    if (!_token) _token = sessionStorage.getItem('bwr_token');
    return _token || '00000000000000000000000000000000';
}
function setToken(token) { _token = token; sessionStorage.setItem('bwr_token', token); }
function clearToken() { _token = null; sessionStorage.removeItem('bwr_token'); }
function isAuthenticated() { return !!sessionStorage.getItem('bwr_token'); }

async function rpcCall(object, method, params) {
    const id = ++_rpcId;
    const resp = await fetch(BWR_API_BASE, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: id, method: 'call',
            params: [getToken(), object, method, params || {}] })
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    if (data.result && data.result[0] === 0) return data.result[1] || {};
    if (data.result && data.result[0] === 6) { clearToken(); window.location.href = '/index.html?timeout=1'; return null; }
    throw new Error('ubus error: ' + (data.result ? data.result[0] : 'unknown'));
}

async function login(username, password) {
    if (DEV_MODE) {
        return new Promise(function(resolve) {
            setTimeout(function() {
                if (username === 'admin' && password === 'admin') {
                    setToken('dev_' + Date.now());
                    resolve({ success: true });
                } else { resolve({ success: false, error: 'Invalid username or password.' }); }
            }, 600);
        });
    }
    try {
        const resp = await fetch(BWR_API_BASE, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: ++_rpcId, method: 'call',
                params: ['00000000000000000000000000000000', 'session', 'login', { username: username, password: password }] })
        });
        const data = await resp.json();
        const token = data?.result?.[1]?.ubus_rpc_session;
        if (token) { setToken(token); return { success: true }; }
        return { success: false, error: 'Invalid username or password.' };
    } catch (e) { return { success: false, error: 'Connection failed: ' + e.message }; }
}

function logout() {
    if (!DEV_MODE) { rpcCall('session', 'destroy', {}).catch(function() {}); }
    clearToken(); window.location.href = '/index.html';
}

async function getSystemInfo() {
    if (!DEV_MODE) return await rpcCall('bwr.system', 'info', {});
    return { device_name: 'BWR352-Gateway', model: 'BWR352', serial: 'BW2026010001',
        firmware: 'v2.1.0', hardware: 'v1.2', kernel: 'Linux 6.6.63',
        local_time: new Date().toISOString().replace('T',' ').substring(0,19),
        boot_time: '2026-01-07 07:12:05', uptime: '15d 7h 23m',
        cpu_load: 32, ram_usage: 58, ram_total: 128, ram_used: 74,
        flash_usage: 41, flash_total: 32, flash_used: 13, temperature: '52C',
        lan_mac: '00:1A:2B:3C:4D:5E', wan_mac: '00:1A:2B:3C:4D:5F', wifi_mac: '00:1A:2B:3C:4D:60' };
}

async function getCellularInfo() {
    if (!DEV_MODE) return await rpcCall('bwr.cellular', 'status', {});
    return { sim1: { active: true, carrier: 'Vodafone UK', network: 'LTE', apn: 'internet',
            ip: '10.123.45.67', iccid: '8944501234567890123', imsi: '234150123456789',
            rssi: -72, sinr: 12.5, rsrp: -95, rsrq: -8 },
        sim2: { active: false, carrier: '', network: '', apn: '', ip: '', iccid: '', imsi: '',
            rssi: 0, sinr: 0, rsrp: 0, rsrq: 0 },
        imei: '861234567890123', module_name: 'Fibocom NL668-EAU', module_ver: 'NL668EAU03A01M4G' };
}

async function getNetworkInfo() {
    if (!DEV_MODE) return await rpcCall('bwr.network', 'status', {});
    return { wan: { connected: true, proto: 'dhcp', ipv4: '192.168.1.100', mask: '255.255.255.0',
            gateway: '192.168.1.1', dns: ['8.8.8.8','8.8.4.4'], mac: '00:1A:2B:3C:4D:5F',
            speed: '1000 Mbps', mtu: 1500, rx: '12.3 GB', tx: '3.8 GB' },
        lan: { connected: true, ipv4: '10.0.0.1', mask: '255.255.255.0', ipv6: 'fd00::1',
            dhcp_start: '10.0.0.100', dhcp_end: '10.0.0.200', mac: '00:1A:2B:3C:4D:5E',
            speed: '100 Mbps', mtu: 1500,
            clients: [{ hostname:'Laptop-01', ip:'10.0.0.101', mac:'00:AA:BB:CC:01:01' },
                { hostname:'Phone-02', ip:'10.0.0.102', mac:'00:AA:BB:CC:02:02' }] } };
}

async function getTrafficData() {
    return { today_rx: 2.4, today_tx: 0.8, today_total: 3.2, month_total: 45.7,
        monthly: [{day:1,rx:1.8,tx:0.6},{day:2,rx:2.5,tx:0.9},{day:3,rx:1.5,tx:0.5},
            {day:4,rx:2.9,tx:1.0},{day:5,rx:2.2,tx:0.7},{day:6,rx:1.9,tx:0.6},
            {day:7,rx:3.4,tx:1.2},{day:8,rx:2.1,tx:0.8},{day:9,rx:2.7,tx:1.0},
            {day:10,rx:1.7,tx:0.6},{day:11,rx:2.3,tx:0.8},{day:12,rx:2.9,tx:1.1}] };
}

async function getServiceStatus() {
    if (!DEV_MODE) { let d = await rpcCall('bwr.services', 'list', {}); return d.services || []; }
    return [
        { name:'Edge Computing',status:'running',pid:1234,cpu:2.3,mem:45,uptime:'15d 7h 23m' },
        { name:'BW Cloud',status:'running',pid:1245,cpu:1.1,mem:32,uptime:'15d 7h 23m' },
        { name:'Firewall',status:'running',pid:1312,cpu:3.1,mem:52,uptime:'15d 7h 23m' } ];
}

async function getWorkMode() {
    if (!DEV_MODE) return await rpcCall('bwr.config', 'get', { section: 'workmode' });
    return { mode:'gateway', interface_priority:'cellular_priority', failover_method:'ping',
        ping_server:'8.8.8.8', ping_interval:60, ping_count:3, failure_threshold:3,
        active_mode:'Gateway Mode', active_interface:'Cellular (SIM1)', last_failover:'None' };
}

async function getSimFailover() {
    if (!DEV_MODE) return await rpcCall('bwr.config', 'get', { section: 'sim_failover' });
    return { priority:'sim1-priority', method:'ping', ping_server:'8.8.8.8',
        ping_interval:60, ping_count:3, failure_threshold:3, failback:'auto', failback_delay:300 };
}

/* ── SIM Config Read ─────────────────────────────────────────── */
async function getSimConfig(simIndex) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.config', 'get', { section: 'sim' + simIndex });
    }
    // DEV_MODE mock data
    return {
        auto_apn:     true,
        apn:          '',
        auth_type:    'none',
        username:     '',
        password:     '',
        pin_enabled:  false,
        pin_code:     '',
        pdp_type:     'ipv4',
        network_type: 'auto',
        band_mode:    'auto',
        lte_bands:    ['B1','B2','B3','B4','B5','B7','B8','B12','B13','B17','B18','B19','B20','B25','B26','B28','B38','B39','B40','B41'],
        umts_bands:   ['B1','B2','B5','B8'],
        gsm_bands:    ['850','900','1800','1900'],
    };
}

/* ── SIM Config Write ────────────────────────────────────────── */
async function saveSimConfig(simIndex, data) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.config', 'set', { section: 'sim' + simIndex, data: data });
    }
    console.log('[BWR API DEV] saveSimConfig SIM' + simIndex + ':', data);
    return new Promise(function(resolve) {
        setTimeout(function() { resolve({ status: 'ok' }); }, 500);
    });
}

/* ── Digital I/O ─────────────────────────────────────────────── */

async function getIOStatus(port) {
    // port = 'di' or 'do'
    if (!DEV_MODE) {
        return await rpcCall('bwr.io', 'get_status', { port: port });
    }
    // Dev mock data
    return { port: port, value: port === 'di' ? 0 : 1 };
}

async function getIOConfig(port) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.io', 'get_config', { port: port });
    }
    return { protocol: 'none', address: '0.0.0.0', port: '502' };
}

async function setDO(value) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.io', 'set_do', { value: value });
    }
    console.log('[BWR API DEV] setDO:', value);
    return new Promise(function(resolve) {
        setTimeout(function() { resolve({ status: 'ok', value: value }); }, 300);
    });
}

/* ── Serial Ports ────────────────────────────────────────────── */

async function getSerialConfig(port) {
    // port = 'rs232' or 'rs485'
    if (!DEV_MODE) {
        return await rpcCall('bwr.serial', 'get_config', { port: port });
    }
    return {
        mode: 'disabled',
        baudrate: port === 'rs232' ? '115200' : '9600',
        databits: '8',
        parity: 'none',
        stopbits: '1',
    };
}

async function getSerialStatus(port) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.serial', 'get_status', { port: port });
    }
    return { port: port, device: port === 'rs232' ? '/dev/ttyS0' : '/dev/ttyS1', status: 'disabled' };
}

async function serialSend(port, data, lineEnding) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.serial', 'send', {
            port: port, data: data, line_ending: lineEnding
        });
    }
    // Dev mock: echo back with simulated response
    console.log('[BWR API DEV] serialSend:', port, data, lineEnding);
    return new Promise(function(resolve) {
        setTimeout(function() {
            resolve({ status: 'ok', response: '[DEV] Echo: ' + data });
        }, 500);
    });
}

/* ── Config (generic get) ────────────────────────────────────── */
async function getConfig(section) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.config', 'get', { section: section });
    }
    return {};
}

/* ── Certificates ────────────────────────────────────────────── */
async function getCertInfo() {
    if (!DEV_MODE) {
        return await rpcCall('bwr.system', 'get_cert_info', {});
    }
    return {
        issuer: 'CN=BWR352, O=Bitswaving IoT',
        subject: 'CN=BWR352',
        not_before: '2026-01-01 00:00:00',
        not_after: '2036-01-01 00:00:00',
        fingerprint: 'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89',
        self_signed: true,
    };
}

/* ── Access Control ──────────────────────────────────────────── */
async function getAccessConfig() {
    if (!DEV_MODE) {
        return await rpcCall('bwr.config', 'get', { section: 'access_control' });
    }
    return {
        http_port: '80', https_port: '443', https_redirect: true,
        ssh_enabled: true, ssh_port: '22', ssh_root_login: true,
        remote_web: false, remote_ssh: false,
        web_whitelist: '', ssh_whitelist: '',
    };
}

/* ── Storage ─────────────────────────────────────────────────── */
async function getStorageInfo() {
    if (!DEV_MODE) {
        return await rpcCall('bwr.system', 'get_storage', {});
    }
    return {
        rootfs: { used: 8126464, total: 12582912 },
        overlay: { used: 2097152, total: 14680064 },
        tmpfs: { used: 524288, total: 67108864 },
        flash_used: 16, flash_total: 32,
        mtd: [
            { device: 'mtd0', name: 'u-boot',   size: 196608,   erase_size: 65536 },
            { device: 'mtd1', name: 'u-boot-env', size: 65536,  erase_size: 65536 },
            { device: 'mtd2', name: 'factory',   size: 65536,   erase_size: 65536 },
            { device: 'mtd3', name: 'firmware',  size: 33292288, erase_size: 65536 },
            { device: 'mtd4', name: 'kernel',    size: 2097152, erase_size: 65536 },
            { device: 'mtd5', name: 'rootfs',    size: 31195136, erase_size: 65536 },
        ],
    };
}

/* ── Packages ────────────────────────────────────────────────── */
async function getInstalledPackages() {
    if (!DEV_MODE) {
        return await rpcCall('bwr.packages', 'list_installed', {});
    }
    return [
        { name: 'base-files', version: '1603-r0+24678', size: 48, description: 'Base filesystem' },
        { name: 'busybox', version: '1.36.1-1', size: 220, description: 'BusyBox utilities' },
        { name: 'dnsmasq', version: '2.90-3', size: 140, description: 'DNS/DHCP server' },
        { name: 'dropbear', version: '2024.85-1', size: 110, description: 'SSH server' },
        { name: 'firewall4', version: '2024.06-1', size: 28, description: 'nftables firewall' },
        { name: 'kmod-usb2', version: '6.6.58-1', size: 32, description: 'USB 2.0 support' },
        { name: 'kmod-usb-serial-option', version: '6.6.58-1', size: 12, description: 'USB serial option driver' },
        { name: 'proto-qmi', version: '2024.03-1', size: 8, description: 'QMI protocol handler' },
        { name: 'uhttpd', version: '2024.04-1', size: 32, description: 'HTTP server' },
        { name: 'uqmi', version: '2024.03-1', size: 24, description: 'QMI utility' },
        { name: 'bwr-os', version: '1.0.0-1', size: 180, description: 'BWR_OS web interface & backend' },
    ];
}

async function getSystemLog(lines) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.log', 'read', { source: 'system', lines: lines || 500 });
    }
    // Dev mock data
    const now = new Date();
    const mockLines = [];
    const sources = ['kernel', 'netifd', 'uhttpd', 'dnsmasq', 'bwr-modem', 'dropbear', 'firewall'];
    const levels = ['kern.info', 'daemon.notice', 'daemon.err', 'daemon.warn', 'user.info'];
    for (let i = 0; i < 50; i++) {
        const d = new Date(now.getTime() - (50 - i) * 60000);
        const ts = d.toUTCString().slice(0, 25);
        const src = sources[i % sources.length];
        const lvl = levels[i % levels.length];
        mockLines.push(ts + ' ' + lvl + ' ' + src + ': Sample log entry #' + (i + 1));
    }
    return { log: mockLines.join('\n') };
}

async function getModemLog(lines) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.log', 'read', { source: 'modem', lines: lines || 500 });
    }
    const mockLines = [
        'bwr-modem: Starting modem poll cycle',
        'bwr-modem: AT port detected: /dev/ttyUSB2',
        'bwr-modem: Vendor: Fibocom (NL668-EAU)',
        'bwr-modem: > ATI',
        'bwr-modem: < NL668-EAU',
        'bwr-modem: > AT+CSQ',
        'bwr-modem: < +CSQ: 18,99',
        'bwr-modem: RSSI: -77 dBm (CSQ 18)',
        'bwr-modem: > AT+COPS?',
        'bwr-modem: < +COPS: 0,0,"CHINA MOBILE",7',
        'bwr-modem: Registered on CHINA MOBILE (LTE)',
        'bwr-modem: > AT+GTCCINFO?',
        'bwr-modem: < +GTCCINFO: 1,4,460,00,59E7,6761B2D,98EC,140,100,100,56,63,63,26',
        'bwr-modem: Band: LTE B40, PCI: 39148, RSRP: -85 dBm',
        'bwr-modem: Poll cycle complete. Next in 30s.',
    ];
    return { log: mockLines.join('\n') };
}

async function sendATCommand(command) {
    if (!DEV_MODE) {
        return await rpcCall('bwr.log', 'send_at', { command: command });
    }
    console.log('[BWR API DEV] sendATCommand:', command);
    // Mock AT responses
    const responses = {
        'ATI': 'Manufacturer: Fibocom\nModel: NL668-EAU\nRevision: NL668EAU_LM01A01\nIMEI: 860123045678901\nOK',
        'AT+CSQ': '+CSQ: 18,99\nOK',
        'AT+COPS?': '+COPS: 0,0,"CHINA MOBILE",7\nOK',
        'AT+CEREG?': '+CEREG: 0,1\nOK',
        'AT+CGSN': '860123045678901\nOK',
        'AT+CCID': '+CCID: 8986011234567890123F\nOK',
        'AT+MTSM=1': '+MTSM: 42\nOK',
        'AT+GTCCINFO?': '+GTCCINFO:\n1,4,460,00,59E7,6761B2D,98EC,140,100,100,56,63,63,26\nOK',
    };
    return new Promise(function(resolve) {
        setTimeout(function() {
            resolve({ status: 'ok', command: command, response: responses[command] || 'OK' });
        }, 500);
    });
}

async function getWifiInfo() {
    if (!DEV_MODE) {
        return await rpcCall('bwr.network', 'wifi_info', {});
    }
    // Dev mock data matching Teltonika-style WiFi Info display
    return {
        interfaces: [
            {
                ssid: 'BWR352_82FF',
                up: true,
                standard: '802.11bgn',
                mode: 'Access Point',
                bssid: '20:97:27:64:82:FF',
                encryption: 'WPA2 PSK (CCMP)',
                channel: 6,
                frequency: '2.4GHz (Wi-Fi 4)',
                tx_power: 20,
                clients: 3,
            },
        ],
        clients: [
            {
                hostname: 'LEON-SAMSUNG-S25',
                ip: '192.168.1.110',
                mac: '42:08:07:A6:00:33',
                ssid: 'BWR352_82FF',
                band: '2.4GHz (Wi-Fi 4)',
                signal: -49,
                rx_rate: 52000,
                tx_rate: 43000,
            },
            {
                hostname: 'PLC-Controller',
                ip: '192.168.1.120',
                mac: '00:1A:2B:3C:4D:01',
                ssid: 'BWR352_82FF',
                band: '2.4GHz (Wi-Fi 4)',
                signal: -62,
                rx_rate: 39000,
                tx_rate: 26000,
            },
            {
                hostname: 'Admin-Tablet',
                ip: '192.168.1.105',
                mac: '00:1A:2B:3C:4D:02',
                ssid: 'BWR352_82FF',
                band: '2.4GHz (Wi-Fi 4)',
                signal: -75,
                rx_rate: 18000,
                tx_rate: 12000,
            },
        ],
    };
}

async function saveConfig(section, data) {
    if (!DEV_MODE) return await rpcCall('bwr.config', 'set', { section: section, data: data });
    console.log('[BWR API DEV] saveConfig:', section, data);
    return new Promise(function(resolve) { setTimeout(function() { resolve({ status:'ok' }); }, 400); });
}

const api = { DEV_MODE, getToken, setToken, clearToken, isAuthenticated,
    login, logout, rpcCall, getSystemInfo, getCellularInfo, getIOStatus, getIOConfig, setDO, getNetworkInfo,
    getConfig,getCertInfo, getAccessConfig,getStorageInfo, getInstalledPackages,
    getSystemLog, getModemLog, sendATCommand,getWifiInfo,
    getTrafficData, getServiceStatus, getWorkMode, getSimFailover, getSimConfig, saveSimConfig, getSerialConfig, getSerialStatus, serialSend, saveConfig };
export default api;
