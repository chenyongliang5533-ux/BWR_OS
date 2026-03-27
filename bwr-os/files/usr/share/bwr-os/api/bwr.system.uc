'use strict';

import { readfile, popen } from 'fs';
import { cursor } from 'uci';

function read_line(path) {
let data = readfile(path);
return data ? replace(data, /[\n\r]+$/, '') : '';
}

function shell(cmd) {
let fp = popen(cmd);
if (!fp) return '';
let out = fp.read('all');
fp.close();
return replace(out || '', /[\n\r]+$/, '');
}

function uptime_str(secs) {
secs = +secs;
let d = int(secs / 86400);
let h = int((secs % 86400) / 3600);
let m = int((secs % 3600) / 60);
if (d > 0) return d + 'd ' + h + 'h ' + m + 'm';
if (h > 0) return h + 'h ' + m + 'm';
return m + 'm';
}

function get_system_info() {
let uci_ctx = cursor();

let device_name = uci_ctx.get('bwr', 'device', 'name') || 'BWR352-Gateway';
let serial      = uci_ctx.get('bwr', 'device', 'serial') || '';
let hw_version  = uci_ctx.get('bwr', 'device', 'hw_version') || 'v1.0';

let fw_version = read_line('/etc/bwr_version');
if (!fw_version) fw_version = read_line('/etc/openwrt_version') || 'unknown';

let kernel = shell('uname -r');

let uptime_raw = read_line('/proc/uptime');
let uptime_secs = +split(uptime_raw, ' ')[0];

let loadavg = read_line('/proc/loadavg');
let load_1m = +split(loadavg, ' ')[0];

let meminfo = readfile('/proc/meminfo') || '';
let mem_total = 0, mem_free = 0, mem_buffers = 0, mem_cached = 0;
for (let line in split(meminfo, '\n')) {
let m;
if ((m = match(line, /^MemTotal:\s+(\d+)/)))       mem_total   = +m[1];
else if ((m = match(line, /^MemFree:\s+(\d+)/)))    mem_free    = +m[1];
else if ((m = match(line, /^Buffers:\s+(\d+)/)))    mem_buffers = +m[1];
else if ((m = match(line, /^Cached:\s+(\d+)/)))     mem_cached  = +m[1];
}
let mem_used = mem_total - mem_free - mem_buffers - mem_cached;
let mem_total_mb = int(mem_total / 1024);
let mem_used_mb  = int(mem_used / 1024);
let mem_pct = mem_total > 0 ? int((mem_used * 100) / mem_total) : 0;

let df_out = shell("df /overlay 2>/dev/null | tail -1");
let df_parts = split(replace(df_out, /\s+/g, ' '), ' ');
let flash_total_kb = +(df_parts[1] || 0);
let flash_used_kb  = +(df_parts[2] || 0);
let flash_total_mb = int(flash_total_kb / 1024);
let flash_used_mb  = int(flash_used_kb / 1024);
let flash_pct = flash_total_kb > 0 ? int((flash_used_kb * 100) / flash_total_kb) : 0;

let temp = '';
let temp_raw = read_line('/sys/class/thermal/thermal_zone0/temp');
if (temp_raw && +temp_raw > 0) {
temp = int(+temp_raw / 1000) + 'C';
}

let lan_mac = read_line('/sys/class/net/br-lan/address');
let wan_mac = read_line('/sys/class/net/eth0.2/address') || read_line('/sys/class/net/eth0/address');
let wifi_mac = read_line('/sys/class/net/wlan0/address');

let cpu_pct = int(load_1m * 100);
if (cpu_pct > 100) cpu_pct = 100;

let model = shell('cat /tmp/sysinfo/model 2>/dev/null') || 'BWR352';

return {
device_name:    device_name,
model:          model,
serial:         serial,
firmware:       fw_version,
hardware:       hw_version,
kernel:         'Linux ' + kernel,
local_time:     shell("date '+%Y-%m-%d %H:%M:%S'"),
boot_time:      shell("date -d @" + int(time() - uptime_secs) + " '+%Y-%m-%d %H:%M:%S' 2>/dev/null") || 'unknown',
uptime:         uptime_str(uptime_secs),
uptime_seconds: int(uptime_secs),
cpu_load:       cpu_pct,
ram_usage:      mem_pct,
ram_total:      mem_total_mb,
ram_used:       mem_used_mb,
flash_usage:    flash_pct,
flash_total:    flash_total_mb,
flash_used:     flash_used_mb,
temperature:    temp,
lan_mac:        lan_mac,
wan_mac:        wan_mac,
wifi_mac:       wifi_mac,
};
}

function get_resources() {
let loadavg = read_line('/proc/loadavg');
let load_1m = +split(loadavg, ' ')[0];

let meminfo = readfile('/proc/meminfo') || '';
let mem_total = 0, mem_free = 0, mem_buffers = 0, mem_cached = 0;
for (let line in split(meminfo, '\n')) {
let m;
if ((m = match(line, /^MemTotal:\s+(\d+)/)))       mem_total   = +m[1];
else if ((m = match(line, /^MemFree:\s+(\d+)/)))    mem_free    = +m[1];
else if ((m = match(line, /^Buffers:\s+(\d+)/)))    mem_buffers = +m[1];
else if ((m = match(line, /^Cached:\s+(\d+)/)))     mem_cached  = +m[1];
}
let mem_used = mem_total - mem_free - mem_buffers - mem_cached;
let mem_pct = mem_total > 0 ? int((mem_used * 100) / mem_total) : 0;

let rx_bytes = 0, tx_bytes = 0;
let netdev = readfile('/proc/net/dev') || '';
for (let line in split(netdev, '\n')) {
let m = match(line, /^\s*(wwan0|3g-\S+|qmi-\S+|mbim-\S+):\s*(\d+)/);
if (m) rx_bytes += +m[2];
m = match(line, /^\s*(wwan0|3g-\S+|qmi-\S+|mbim-\S+):\s*\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+(\d+)/);
if (m) tx_bytes += +m[2];
}

let tcp_count = +shell("wc -l < /proc/net/tcp 2>/dev/null") - 1;
let udp_count = +shell("wc -l < /proc/net/udp 2>/dev/null") - 1;
if (tcp_count < 0) tcp_count = 0;
if (udp_count < 0) udp_count = 0;

let cpu_pct = int(load_1m * 100);
if (cpu_pct > 100) cpu_pct = 100;

return {
cpu_load:   cpu_pct,
ram_pct:    mem_pct,
rx_bytes:   rx_bytes,
tx_bytes:   tx_bytes,
tcp_conns:  tcp_count,
udp_conns:  udp_count,
timestamp:  time(),
};
}

return {
info: {
call: function(req) {
return get_system_info();
}
},
resources: {
call: function(req) {
return get_resources();
}
},
time: {
call: function(req) {
return {
local: shell("date '+%Y-%m-%d %H:%M:%S'"),
utc:   shell("date -u '+%Y-%m-%d %H:%M:%S'"),
uptime: +split(read_line('/proc/uptime'), ' ')[0],
};
}
},
reboot: {
call: function(req) {
shell("sync && reboot &");
return { status: 'rebooting' };
}
},
};
