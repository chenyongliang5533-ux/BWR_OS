#!/usr/bin/env ucode
// /usr/share/bwr-os/api/bwr.services.uc
// Registered as ubus object "bwr.services"

'use strict';

import { popen, readfile, stat } from 'fs';
import { connect } from 'ubus';

function shell(cmd) {
	let fp = popen(cmd);
	if (!fp) return '';
	let out = fp.read('all');
	fp.close();
	return replace(out || '', /\n$/, '');
}

// Service definitions — maps init script names to display names
const SERVICE_MAP = [
	{ init: 'bwr-edge',      name: 'Edge Computing',   desc: 'Local data processing and analytics engine' },
	{ init: 'bwr-cloud',     name: 'BW Cloud',         desc: 'Cloud connectivity and synchronization' },
	{ init: 'bwr-data2srv',  name: 'Data to Server',   desc: 'Remote server data transmission' },
	{ init: 'bwr-sms',       name: 'SMS App',          desc: 'SMS messaging and alert service' },
	{ init: 'msmtpd',        name: 'SMTP',             desc: 'Email notification and alerts' },
	{ init: 'snmpd',         name: 'SNMP',             desc: 'Network monitoring protocol' },
	{ init: 'easycwmpd',     name: 'TR069',            desc: 'Remote device management (CWMP)' },
	{ init: 'bwr-ussd',      name: 'USSD',             desc: 'USSD code execution for cellular' },
	{ init: 'bwr-events',    name: 'Events Reporting', desc: 'System event logging and reporting' },
	{ init: 'openvpn',       name: 'OpenVPN',          desc: 'VPN service for secure remote access' },
	{ init: 'ipsec',         name: 'IPsec',            desc: 'IPsec VPN tunneling' },
	{ init: 'firewall4',     name: 'Firewall',         desc: 'Network security and packet filtering' },
	{ init: 'bwr-modem',     name: 'Modem Daemon',     desc: 'Cellular modem polling service' },
];

function get_pid(process_name) {
	let pid = shell("pidof " + process_name + " 2>/dev/null");
	return pid ? int(pid) : null;
}

function get_process_stats(pid) {
	if (!pid) return { cpu: 0, mem: 0, uptime: null };

	// Read from /proc/PID/stat
	let stat_raw = readfile('/proc/' + pid + '/stat');
	if (!stat_raw) return { cpu: 0, mem: 0, uptime: null };

	// Memory from /proc/PID/status
	let status_raw = readfile('/proc/' + pid + '/status') || '';
	let rss_kb = 0;
	for (let line in split(status_raw, '\n')) {
		let m = match(line, /^VmRSS:\s+(\d+)/);
		if (m) { rss_kb = int(m[1]); break; }
	}

	// Process start time for uptime calc
	let parts = split(stat_raw, ' ');
	let starttime = int(parts?.[21] || 0);
	let hz = 100; // CONFIG_HZ, typically 100 on MT7628
	let sys_uptime = int(split(readfile('/proc/uptime') || '0', ' ')?.[0] || 0);
	let proc_start_sec = starttime / hz;
	let proc_uptime = int(sys_uptime - proc_start_sec);

	let uptime_str = '';
	if (proc_uptime > 0) {
		let d = int(proc_uptime / 86400);
		let h = int((proc_uptime % 86400) / 3600);
		let m = int((proc_uptime % 3600) / 60);
		if (d > 0) uptime_str = d + 'd ' + h + 'h ' + m + 'm';
		else if (h > 0) uptime_str = h + 'h ' + m + 'm';
		else uptime_str = m + 'm';
	}

	return {
		cpu:    0,  // Would need delta measurement for accurate CPU%
		mem:    int(rss_kb / 1024), // MB
		uptime: uptime_str,
	};
}

function list_services() {
	let results = [];

	for (let svc in SERVICE_MAP) {
		let init_path = '/etc/init.d/' + svc.init;
		let exists = stat(init_path);

		if (!exists) {
			// Service not installed
			continue;
		}

		// Check if enabled
		let enabled = shell(init_path + ' enabled && echo yes || echo no') == 'yes';

		// Check if running
		let pid = get_pid(svc.init);
		let running = pid != null;
		let stats = running ? get_process_stats(pid) : { cpu: 0, mem: 0, uptime: null };

		push(results, {
			name:    svc.name,
			init:    svc.init,
			desc:    svc.desc,
			status:  running ? 'running' : 'stopped',
			enabled: enabled,
			pid:     pid,
			cpu:     stats.cpu,
			mem:     stats.mem,
			uptime:  stats.uptime,
		});
	}

	return results;
}

return {
	list: {
		call: function(req) {
			return { services: list_services() };
		}
	},
	start: {
		args: { service: '' },
		call: function(req) {
			let svc = req.args?.service;
			if (!svc) return { error: 'No service specified' };
			let result = system('/etc/init.d/' + svc + ' start 2>&1');
			return { status: result == 0 ? 'started' : 'failed' };
		}
	},
	stop: {
		args: { service: '' },
		call: function(req) {
			let svc = req.args?.service;
			if (!svc) return { error: 'No service specified' };
			let result = system('/etc/init.d/' + svc + ' stop 2>&1');
			return { status: result == 0 ? 'stopped' : 'failed' };
		}
	},
	restart: {
		args: { service: '' },
		call: function(req) {
			let svc = req.args?.service;
			if (!svc) return { error: 'No service specified' };
			let result = system('/etc/init.d/' + svc + ' restart 2>&1');
			return { status: result == 0 ? 'restarted' : 'failed' };
		}
	},
};
