import api from '../core/api.js';

async function render() {
    const sys  = await api.getSystemInfo();
    const cell = await api.getCellularInfo();

    return `
    <div class="page-header"><h1 class="page-title">Device Information</h1></div>
    <div class="grid-2">
        <div class="info-section">
            <h2 class="section-title">Basic Information</h2>
            <div class="info-row"><span class="info-label">Device Name</span><span class="info-value">${sys.device_name}</span></div>
            <div class="info-row"><span class="info-label">Device Model</span><span class="info-value">${sys.model}</span></div>
            <div class="info-row"><span class="info-label">Serial Number (SN)</span><span class="info-value">${sys.serial}</span></div>
            <div class="info-row"><span class="info-label">Firmware Version</span><span class="info-value">${sys.firmware}</span></div>
            <div class="info-row"><span class="info-label">Hardware Version</span><span class="info-value">${sys.hardware}</span></div>
            <div class="info-row"><span class="info-label">Kernel Version</span><span class="info-value">${sys.kernel}</span></div>
        </div>
        <div class="info-section">
            <h2 class="section-title">System Status</h2>
            <div class="info-row"><span class="info-label">Local Time</span><span class="info-value" id="di-time">${sys.local_time}</span></div>
            <div class="info-row"><span class="info-label">Boot Time</span><span class="info-value">${sys.boot_time}</span></div>
            <div class="info-row"><span class="info-label">Uptime</span><span class="info-value">${sys.uptime}</span></div>
            <div class="info-row"><span class="info-label">CPU Load</span><span class="info-value">${sys.cpu_load}%</span></div>
            <div class="info-row"><span class="info-label">RAM Usage</span><span class="info-value">${sys.ram_used}/${sys.ram_total} MB (${sys.ram_usage}%)</span></div>
            <div class="info-row"><span class="info-label">Flash Usage</span><span class="info-value">${sys.flash_used}/${sys.flash_total} MB (${sys.flash_usage}%)</span></div>
            <div class="info-row"><span class="info-label">Temperature</span><span class="info-value">${sys.temperature}</span></div>
        </div>
        <div class="info-section">
            <h2 class="section-title">Modem Information</h2>
            <div class="info-row"><span class="info-label">IMEI</span><span class="info-value">${cell.imei}</span></div>
            <div class="info-row"><span class="info-label">Module Name</span><span class="info-value">${cell.module_name}</span></div>
            <div class="info-row"><span class="info-label">Module Version</span><span class="info-value">${cell.module_ver}</span></div>
        </div>
        <div class="info-section">
            <h2 class="section-title">MAC Addresses</h2>
            <div class="info-row"><span class="info-label">LAN MAC</span><span class="info-value" style="font-family:var(--font-mono)">${sys.lan_mac}</span></div>
            <div class="info-row"><span class="info-label">WAN MAC</span><span class="info-value" style="font-family:var(--font-mono)">${sys.wan_mac}</span></div>
            <div class="info-row"><span class="info-label">WiFi MAC</span><span class="info-value" style="font-family:var(--font-mono)">${sys.wifi_mac}</span></div>
        </div>
    </div>`;
}

export { render };
