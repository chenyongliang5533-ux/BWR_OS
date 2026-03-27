#!/usr/bin/env ucode
// /usr/share/bwr-os/api/bwr.config.uc
// Registered as ubus object "bwr.config"
// Generic config read/write with validation

'use strict';

import { cursor } from 'uci';

function uci_get_section(config, section) {
	let uci = cursor();
	let result = {};
	uci.foreach(config, section, function(s) {
		result = s;
		return false; // stop after first
	});
	return result;
}

// ── Read config ─────────────────────────────────────────────────

function get_work_mode() {
	let uci = cursor();
	return {
		mode:               uci.get('bwr', 'workmode', 'mode') || 'gateway',
		interface_priority: uci.get('bwr', 'workmode', 'interface_priority') || 'cellular_priority',
		failover_method:    uci.get('bwr', 'workmode', 'failover_method') || 'ping',
		ping_server:        uci.get('bwr', 'workmode', 'ping_server') || '8.8.8.8',
		ping_interval:      int(uci.get('bwr', 'workmode', 'ping_interval') || 60),
		ping_count:         int(uci.get('bwr', 'workmode', 'ping_count') || 3),
		failure_threshold:  int(uci.get('bwr', 'workmode', 'failure_threshold') || 3),
	};
}

function get_sim_failover() {
	let uci = cursor();
	return {
		priority:           uci.get('bwr', 'simfailover', 'priority') || 'sim1-priority',
		method:             uci.get('bwr', 'simfailover', 'method') || 'ping',
		ping_server:        uci.get('bwr', 'simfailover', 'ping_server') || '8.8.8.8',
		ping_interval:      int(uci.get('bwr', 'simfailover', 'ping_interval') || 60),
		ping_count:         int(uci.get('bwr', 'simfailover', 'ping_count') || 3),
		failure_threshold:  int(uci.get('bwr', 'simfailover', 'failure_threshold') || 3),
		failback:           uci.get('bwr', 'simfailover', 'failback') || 'auto',
		failback_delay:     int(uci.get('bwr', 'simfailover', 'failback_delay') || 300),
	};
}

// ── Write config with validation ────────────────────────────────

function validate_int(val, min, max, default_val) {
	let v = int(val);
	if (v == null || v < min || v > max) return default_val;
	return v;
}

function validate_ip(val) {
	if (!val) return null;
	let m = match(val, /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
	if (!m) return null;
	for (let i = 1; i <= 4; i++) {
		if (int(m[i]) > 255) return null;
	}
	return val;
}

function set_work_mode(args) {
	let uci = cursor();

	let mode = args.mode;
	if (mode != 'gateway' && mode != 'bridge') {
		return { error: 'Invalid mode. Must be gateway or bridge.' };
	}

	let valid_prio = ['wired_only', 'cellular_only', 'wired_priority', 'cellular_priority'];
	let prio = args.interface_priority;
	if (index(valid_prio, prio) < 0) prio = 'cellular_priority';

	let server = validate_ip(args.ping_server);
	if (!server) server = '8.8.8.8';

	uci.set('bwr', 'workmode', 'bwr_workmode');
	uci.set('bwr', 'workmode', 'mode', mode);
	uci.set('bwr', 'workmode', 'interface_priority', prio);
	uci.set('bwr', 'workmode', 'failover_method', 'ping');
	uci.set('bwr', 'workmode', 'ping_server', server);
	uci.set('bwr', 'workmode', 'ping_interval', '' + validate_int(args.ping_interval, 10, 300, 60));
	uci.set('bwr', 'workmode', 'ping_count', '' + validate_int(args.ping_count, 1, 10, 3));
	uci.set('bwr', 'workmode', 'failure_threshold', '' + validate_int(args.failure_threshold, 1, 10, 3));
	uci.commit('bwr');

	// Apply: restart the failover watchdog
	system('/etc/init.d/bwr-failover restart 2>/dev/null &');

	return { status: 'ok' };
}

function set_sim_failover(args) {
	let uci = cursor();

	let valid_prio = ['sim1-priority', 'sim2-priority', 'sim1-only', 'sim2-only'];
	let prio = args.priority;
	if (index(valid_prio, prio) < 0) prio = 'sim1-priority';

	let server = validate_ip(args.ping_server);
	if (!server) server = '8.8.8.8';

	let failback = args.failback;
	if (failback != 'auto' && failback != 'manual') failback = 'auto';

	uci.set('bwr', 'simfailover', 'bwr_simfailover');
	uci.set('bwr', 'simfailover', 'priority', prio);
	uci.set('bwr', 'simfailover', 'method', 'ping');
	uci.set('bwr', 'simfailover', 'ping_server', server);
	uci.set('bwr', 'simfailover', 'ping_interval', '' + validate_int(args.ping_interval, 10, 300, 60));
	uci.set('bwr', 'simfailover', 'ping_count', '' + validate_int(args.ping_count, 1, 10, 3));
	uci.set('bwr', 'simfailover', 'failure_threshold', '' + validate_int(args.failure_threshold, 1, 10, 3));
	uci.set('bwr', 'simfailover', 'failback', failback);
	uci.set('bwr', 'simfailover', 'failback_delay', '' + validate_int(args.failback_delay, 60, 3600, 300));
	uci.commit('bwr');

	// Apply: restart the SIM failover watchdog
	system('/etc/init.d/bwr-simfailover restart 2>/dev/null &');

	return { status: 'ok' };
}

// ── Read SIM config ─────────────────────────────────────────────

function get_sim_config(sim_idx) {
	let uci = cursor();
	let section = 'sim' + sim_idx;

	// Read UCI list values for bands
	let lte_bands  = uci.get('bwr', section, 'lte_bands');
	let umts_bands = uci.get('bwr', section, 'umts_bands');
	let gsm_bands  = uci.get('bwr', section, 'gsm_bands');

	return {
		auto_apn:     uci.get('bwr', section, 'auto_apn') == '1',
		apn:          uci.get('bwr', section, 'apn') || '',
		auth_type:    uci.get('bwr', section, 'auth_type') || 'none',
		username:     uci.get('bwr', section, 'username') || '',
		password:     uci.get('bwr', section, 'password') || '',
		pin_enabled:  uci.get('bwr', section, 'pin_enabled') == '1',
		pin_code:     uci.get('bwr', section, 'pin_code') || '',
		pdp_type:     uci.get('bwr', section, 'pdp_type') || 'ipv4',
		network_type: uci.get('bwr', section, 'network_type') || 'auto',
		band_mode:    uci.get('bwr', section, 'band_mode') || 'auto',
		lte_bands:    type(lte_bands) == 'array' ? lte_bands : [],
		umts_bands:   type(umts_bands) == 'array' ? umts_bands : [],
		gsm_bands:    type(gsm_bands) == 'array' ? gsm_bands : [],
	};
}

// ── Write SIM config ────────────────────────────────────────────

function set_sim_config(sim_idx, args) {
	let uci = cursor();
	let section = 'sim' + sim_idx;

	// Validate auth_type
	let auth_type = args.auth_type;
	if (auth_type != 'none' && auth_type != 'pap' && auth_type != 'chap')
		auth_type = 'none';

	// Validate pdp_type
	let pdp_type = args.pdp_type;
	if (pdp_type != 'ipv4' && pdp_type != 'ipv6' && pdp_type != 'ipv4v6')
		pdp_type = 'ipv4';

	// Validate network_type
	let network_type = args.network_type;
	if (network_type != 'auto' && network_type != '4g' && network_type != '3g' && network_type != '2g')
		network_type = 'auto';

	// Validate band_mode
	let band_mode = args.band_mode;
	if (band_mode != 'auto' && band_mode != 'manual')
		band_mode = 'auto';

	// Validate PIN (4-8 digits)
	let pin_code = args.pin_code || '';
	if (pin_code && !match(pin_code, /^\d{4,8}$/))
		return { error: 'PIN code must be 4-8 digits' };

	// Ensure UCI section exists
	uci.set('bwr', section, 'bwr_sim');

	// Write scalar values
	uci.set('bwr', section, 'auto_apn',     args.auto_apn ? '1' : '0');
	uci.set('bwr', section, 'apn',          args.apn || '');
	uci.set('bwr', section, 'auth_type',    auth_type);
	uci.set('bwr', section, 'username',     args.username || '');
	uci.set('bwr', section, 'password',     args.password || '');
	uci.set('bwr', section, 'pin_enabled',  args.pin_enabled ? '1' : '0');
	uci.set('bwr', section, 'pin_code',     pin_code);
	uci.set('bwr', section, 'pdp_type',     pdp_type);
	uci.set('bwr', section, 'network_type', network_type);
	uci.set('bwr', section, 'band_mode',    band_mode);

	// Write band lists (UCI list type)
	if (type(args.lte_bands) == 'array')
		uci.set('bwr', section, 'lte_bands', args.lte_bands);
	if (type(args.umts_bands) == 'array')
		uci.set('bwr', section, 'umts_bands', args.umts_bands);
	if (type(args.gsm_bands) == 'array')
		uci.set('bwr', section, 'gsm_bands', args.gsm_bands);

	uci.commit('bwr');

	// Apply changes: update modem configuration via AT commands
	// This runs asynchronously so the API returns immediately
	apply_sim_config(sim_idx, args);

	return { status: 'ok' };
}

// ── Apply SIM config to modem hardware ──────────────────────────
//    Sends AT commands to configure the modem based on saved settings.
//    Runs in background so the web UI doesn't hang.

function apply_sim_config(sim_idx, args) {
	// Build AT command sequence
	let cmds = [];

	// Network type → AT+GTRAT (Fibocom) or AT+QNWINFO (Quectel)
	// Fibocom NL668 RAT codes: 2=GSM, 3=WCDMA, 10=LTE, 14=AUTO
	let rat_map = { 'auto': '14', '4g': '10', '3g': '3', '2g': '2' };
	let rat = rat_map[args.network_type] || '14';
	cmds[length(cmds)] = 'AT+GTRAT=' + rat;

	// Band selection → AT+GTACT (Fibocom)
	// Only send if manual mode
	if (args.band_mode == 'manual' && type(args.lte_bands) == 'array' && length(args.lte_bands) > 0) {
		// Convert band names to Fibocom codes: B1→101, B3→103, B40→140
		let band_codes = [];
		for (let b in args.lte_bands) {
			let num = int(replace(b, /^B/, ''));
			if (num) band_codes[length(band_codes)] = '' + (100 + num);
		}
		if (length(band_codes) > 0) {
			cmds[length(cmds)] = 'AT+GTACT=' + join(',', band_codes);
		}
	} else if (args.band_mode == 'auto') {
		// Reset to all bands
		cmds[length(cmds)] = 'AT+GTACT=';
	}

	// PIN management
	if (args.pin_enabled && args.pin_code) {
		cmds[length(cmds)] = 'AT+CPIN="' + args.pin_code + '"';
	}

	// PDP context: AT+CGDCONT
	let pdp_map = { 'ipv4': 'IP', 'ipv6': 'IPV6', 'ipv4v6': 'IPV4V6' };
	let pdp = pdp_map[args.pdp_type] || 'IP';
	let apn = args.auto_apn ? '' : (args.apn || '');
	cmds[length(cmds)] = 'AT+CGDCONT=1,"' + pdp + '","' + apn + '"';

	// Authentication: AT+CGAUTH
	if (args.auth_type != 'none' && args.username) {
		let auth_code = args.auth_type == 'pap' ? '1' : '2';  // 1=PAP, 2=CHAP
		cmds[length(cmds)] = 'AT+CGAUTH=1,' + auth_code + ',"' + args.username + '","' + (args.password || '') + '"';
	} else {
		cmds[length(cmds)] = 'AT+CGAUTH=1,0';  // Disable auth
	}

	// Write commands to a script file and execute in background
	let script = '#!/bin/sh\n';
	script += 'PORT=$(cat /tmp/bwr-modem-port 2>/dev/null || echo /dev/ttyUSB2)\n';
	script += 'stty -F $PORT 115200 raw -echo 2>/dev/null\n';

	for (let i = 0; i < length(cmds); i++) {
		script += 'echo -e "' + cmds[i] + '\\r" > $PORT\n';
		script += 'sleep 1\n';
	}

	// Restart modem interface after config change
	script += 'sleep 2\n';
	script += 'ifdown mob1s' + sim_idx + 'a1 2>/dev/null\n';
	script += 'sleep 1\n';
	script += 'ifup mob1s' + sim_idx + 'a1 2>/dev/null\n';

	// Also update the network UCI config for APN
	if (!args.auto_apn && args.apn) {
		script += 'uci set network.mob1s' + sim_idx + 'a1.apn="' + apn + '"\n';
		if (args.auth_type != 'none') {
			script += 'uci set network.mob1s' + sim_idx + 'a1.auth="' + args.auth_type + '"\n';
			script += 'uci set network.mob1s' + sim_idx + 'a1.username="' + (args.username || '') + '"\n';
			script += 'uci set network.mob1s' + sim_idx + 'a1.password="' + (args.password || '') + '"\n';
		} else {
			script += 'uci delete network.mob1s' + sim_idx + 'a1.auth 2>/dev/null\n';
			script += 'uci delete network.mob1s' + sim_idx + 'a1.username 2>/dev/null\n';
			script += 'uci delete network.mob1s' + sim_idx + 'a1.password 2>/dev/null\n';
		}
		script += 'uci commit network\n';
	}

	// Write and execute
	writefile('/tmp/bwr-sim' + sim_idx + '-apply.sh', script);
	system('chmod +x /tmp/bwr-sim' + sim_idx + '-apply.sh');
	system('/tmp/bwr-sim' + sim_idx + '-apply.sh &');
}

// ── ubus method table ───────────────────────────────────────────

return {
	get: {
		args: { section: '' },
		call: function(req) {
			let section = req.args?.section;
			if (section == 'workmode')     return get_work_mode();
			if (section == 'sim_failover') return get_sim_failover();
            if (section == 'sim1') return get_sim_config(1);
            if (section == 'sim2') return get_sim_config(2);
			return { error: 'Unknown config section: ' + section };
		}
	},
	set: {
		args: { section: '', data: {} },
		call: function(req) {
			let section = req.args?.section;
			let data    = req.args?.data || {};
			if (section == 'workmode')     return set_work_mode(data);
			if (section == 'sim_failover') return set_sim_failover(data);
            if (section == 'sim1') return set_sim_config(1, data);
            if (section == 'sim2') return set_sim_config(2, data);
			return { error: 'Unknown config section: ' + section };
		}
	},
};
