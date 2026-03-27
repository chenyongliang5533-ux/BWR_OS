#!/usr/bin/env ucode
// /usr/share/bwr-os/api/bwr.cellular.uc
// Reads modem status from /tmp/bwr-modem-status.json (bwr-modem daemon v2.5)

'use strict';

import { readfile } from 'fs';
import { cursor } from 'uci';

const MODEM_CACHE = '/tmp/bwr-modem-status.json';
const CACHE_MAX_AGE = 30;

function read_cache() {
	let raw = readfile(MODEM_CACHE);
	if (!raw) return null;
	let data = json(raw);
	if (!data) return null;
	let age = time() - (data.timestamp || 0);
	if (age > CACHE_MAX_AGE) return null;
	return data;
}

function signal_quality(rsrp) {
	if (rsrp == 0 || rsrp == null) return 'none';
	if (rsrp >= -80) return 'excellent';
	if (rsrp >= -90) return 'good';
	if (rsrp >= -100) return 'fair';
	return 'poor';
}

function signal_bars(rsrp) {
	if (rsrp == 0 || rsrp == null) return 0;
	if (rsrp >= -80) return 4;
	if (rsrp >= -90) return 3;
	if (rsrp >= -100) return 2;
	return 1;
}

function format_sim(sim) {
	if (!sim) return {
		active: false, carrier: '', network: '', apn: '',
		ip: '', iccid: '', imsi: '',
		rssi: 0, sinr: 0, rsrp: 0, rsrq: 0,
		band: '', earfcn: 0, bandwidth: '', pci: 0,
		cell_id: '', tac: '', mcc: '', mnc: '',
		signal_quality: 'none', signal_bars: 0,
	};

	let rsrp_val = +sim.rsrp || 0;
	return {
		active:         !!sim.active,
		carrier:        sim.operator || '',
		network:        sim.network_type || '',
		apn:            sim.apn || '',
		ip:             sim.ip || '',
		iccid:          sim.iccid || '',
		imsi:           sim.imsi || '',
		rssi:           +sim.rssi || 0,
		sinr:           +sim.sinr || 0,
		rsrp:           rsrp_val,
		rsrq:           +sim.rsrq || 0,
		band:           sim.band || '',
		earfcn:         +sim.earfcn || 0,
		bandwidth:      sim.bandwidth || '',
		pci:            +sim.pci || 0,
		cell_id:        sim.cell_id || '',
		tac:            sim.tac || '',
		mcc:            sim.mcc || '',
		mnc:            sim.mnc || '',
		signal_quality: signal_quality(rsrp_val),
		signal_bars:    signal_bars(rsrp_val),
	};
}

return {
	status: {
		call: function(req) {
			let cached = read_cache();
			if (!cached) {
				return {
					sim1: format_sim(null),
					sim2: format_sim(null),
					imei: '', module_name: '', module_ver: '', temperature: 0,
					error: 'Modem cache not available',
				};
			}

			return {
				sim1: format_sim(cached.sim1),
				sim2: format_sim(cached.sim2),
				imei:        (cached.modem || {}).imei || '',
				module_name: (cached.modem || {}).model || '',
				module_ver:  (cached.modem || {}).revision || '',
				temperature: +(cached.modem || {}).temperature || 0,
				active_sim:  cached.sim1 && cached.sim1.active ? 1 : (cached.sim2 && cached.sim2.active ? 2 : 0),
			};
		}
	},
	signal: {
		call: function(req) {
			let cached = read_cache();
			if (!cached) return { error: 'No modem data' };
			let sim = cached.sim1 && cached.sim1.active ? cached.sim1 : cached.sim2;
			return {
				rssi:    +sim.rssi || 0,
				sinr:    +sim.sinr || 0,
				rsrp:    +sim.rsrp || 0,
				rsrq:    +sim.rsrq || 0,
				band:    sim.band || '',
				earfcn:  +sim.earfcn || 0,
				cell_id: sim.cell_id || '',
				quality: signal_quality(+sim.rsrp),
				bars:    signal_bars(+sim.rsrp),
			};
		}
	},
};
