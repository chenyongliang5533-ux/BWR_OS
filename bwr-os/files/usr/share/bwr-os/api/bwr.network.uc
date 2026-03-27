#!/usr/bin/env ucode
// /usr/share/bwr-os/api/bwr.network.uc
// Registered as ubus object "bwr.network"
// Provides: status, interfaces, clients

'use strict';

import { readfile, popen } from 'fs';
import { cursor } from 'uci';
import { connect } from 'ubus';

function shell(cmd) {
	let fp = popen(cmd);
	if (!fp) return '';
	let out = fp.read('all');
	fp.close();
	return replace(out || '', /\n$/, '');
}

function get_interface_status(ubus_conn, name) {
	let status = ubus_conn.call('network.interface.' + name, 'status');
	if (!status) return null;

	let ipv4_addr = '';
	let ipv4_mask = '';
	let gateway = '';
	let dns = [];

	if (status['ipv4-address'] && length(status['ipv4-address']) > 0) {
		ipv4_addr = status['ipv4-address'][0].address || '';
		let prefix = status['ipv4-address'][0].mask || 24;
		// Convert prefix to subnet mask
		let mask_int = (0xFFFFFFFF << (32 - prefix)) & 0xFFFFFFFF;
		ipv4_mask = join('.', [
			(mask_int >> 24) & 0xFF,
			(mask_int >> 16) & 0xFF,
			(mask_int >> 8)  & 0xFF,
			mask_int & 0xFF
		]);
	}

	if (status.route) {
		for (let r in status.route) {
			if (r.target == '0.0.0.0' && r.nexthop) {
				gateway = r.nexthop;
				break;
			}
		}
	}

	if (status['dns-server']) {
		dns = status['dns-server'];
	}

	let ipv6_addr = '';
	if (status['ipv6-address'] && length(status['ipv6-address']) > 0) {
		ipv6_addr = status['ipv6-address'][0].address || '';
	}

	let l3_device = status.l3_device || status.device || '';
	let mac = '';
	if (l3_device) {
		mac = replace(readfile('/sys/class/net/' + l3_device + '/address') || '', /\n/, '');
	}

	// Link speed (ethtool if available)
	let speed = '';
	if (l3_device) {
		let ethtool = shell('ethtool ' + l3_device + ' 2>/dev/null | grep Speed');
		let m = match(ethtool, /Speed:\s*(\S+)/);
		if (m) speed = m[1];
	}

	// MTU
	let mtu = '';
	if (l3_device) {
		mtu = replace(readfile('/sys/class/net/' + l3_device + '/mtu') || '', /\n/, '');
	}

	// RX/TX bytes
	let rx = 0, tx = 0;
	if (l3_device) {
		rx = int(replace(readfile('/sys/class/net/' + l3_device + '/statistics/rx_bytes') || '0', /\n/, ''));
		tx = int(replace(readfile('/sys/class/net/' + l3_device + '/statistics/tx_bytes') || '0', /\n/, ''));
	}

	return {
		connected: status.up || false,
		proto:     status.proto || '',
		ipv4:      ipv4_addr,
		mask:      ipv4_mask,
		gateway:   gateway,
		dns:       dns,
		ipv6:      ipv6_addr,
		mac:       mac,
		speed:     speed,
		mtu:       mtu ? int(mtu) : 1500,
		rx_bytes:  rx,
		tx_bytes:  tx,
		device:    l3_device,
	};
}

function format_bytes(bytes) {
	if (bytes >= 1073741824) return sprintf('%.1f GB', bytes / 1073741824);
	if (bytes >= 1048576)    return sprintf('%.1f MB', bytes / 1048576);
	if (bytes >= 1024)       return sprintf('%.1f KB', bytes / 1024);
	return bytes + ' B';
}

function get_dhcp_leases() {
	let clients = [];
	let leases = readfile('/tmp/dhcp.leases') || '';
	for (let line in split(leases, '\n')) {
		if (!line || line == '') continue;
		let parts = split(line, ' ');
		if (length(parts) >= 4) {
			push(clients, {
				mac:      parts[1] || '',
				ip:       parts[2] || '',
				hostname: parts[3] || '*',
				expires:  int(parts[0] || 0),
			});
		}
	}
	return clients;
}

return {
	status: {
		call: function(req) {
			let conn = connect();
			if (!conn) return { error: 'Cannot connect to ubus' };

			let uci = cursor();

			let wan = get_interface_status(conn, 'wan');
			let lan = get_interface_status(conn, 'lan');

			// Get DHCP settings from UCI
			let dhcp_start = '';
			let dhcp_end   = '';
			let dhcp_limit  = int(uci.get('dhcp', 'lan', 'limit') || 150);
			let dhcp_offset = int(uci.get('dhcp', 'lan', 'start') || 100);
			if (lan && lan.ipv4) {
				let parts = split(lan.ipv4, '.');
				if (length(parts) == 4) {
					dhcp_start = parts[0] + '.' + parts[1] + '.' + parts[2] + '.' + dhcp_offset;
					dhcp_end   = parts[0] + '.' + parts[1] + '.' + parts[2] + '.' + (dhcp_offset + dhcp_limit - 1);
				}
			}

			let clients = get_dhcp_leases();

			conn.disconnect();

			let result = {
				wan: wan ? {
					connected: wan.connected,
					proto:     wan.proto,
					ipv4:      wan.ipv4,
					mask:      wan.mask,
					gateway:   wan.gateway,
					dns:       wan.dns,
					mac:       wan.mac,
					speed:     wan.speed || 'Unknown',
					mtu:       wan.mtu,
					rx:        format_bytes(wan.rx_bytes),
					tx:        format_bytes(wan.tx_bytes),
				} : { connected: false },
				lan: lan ? {
					connected:  lan.connected,
					ipv4:       lan.ipv4,
					mask:       lan.mask,
					ipv6:       lan.ipv6,
					dhcp_start: dhcp_start,
					dhcp_end:   dhcp_end,
					mac:        lan.mac,
					speed:      lan.speed || 'Unknown',
					mtu:        lan.mtu,
					clients:    clients,
				} : { connected: false },
			};

			return result;
		}
	},

	clients: {
		call: function(req) {
			return { clients: get_dhcp_leases() };
		}
	},

    wifi_info: {
        args: {},
        call: function(req) {
            let conn = connect();
            if (!conn) return { interfaces: [], clients: [] };

            let wifi_status = conn.call('network.wireless', 'status') || {};
            conn.disconnect();

            let interfaces = [];
            let clients = [];

            for (let radio_name in wifi_status) {
                let radio = wifi_status[radio_name];
                if (!radio.interfaces) continue;

                for (let i = 0; i < length(radio.interfaces); i++) {
                    let iface = radio.interfaces[i];
                    let ifname = iface.ifname || '';

                    let ssid = iface.config ? iface.config.ssid : '';
                    let mode = iface.config ? iface.config.mode : 'ap';
                    let encryption = iface.config ? iface.config.encryption : '';

                    let iwinfo_str = shell('iwinfo ' + ifname + ' info 2>/dev/null');

                    let channel = '';
                    let tx_power = '';
                    let bssid = '';
                    let standard = '';

                    let ch_match = match(iwinfo_str, /Channel:\s*(\d+)/);
                    if (ch_match) channel = ch_match[1];

                    let tx_match = match(iwinfo_str, /Tx-Power:\s*(\d+)/);
                    if (tx_match) tx_power = tx_match[1];

                    let bssid_match = match(iwinfo_str, /Access Point:\s*([0-9A-Fa-f:]+)/);
                    if (bssid_match) bssid = bssid_match[1];

                    let hw_match = match(iwinfo_str, /Hardware:\s*(.+)/);
                    if (hw_match) standard = hw_match[1];

                    let assoc_str = shell('iwinfo ' + ifname + ' assoclist 2>/dev/null');
                    let client_lines = split(assoc_str, '\n');
                    let iface_clients = 0;

                    for (let j = 0; j < length(client_lines); j++) {
                        let cl = trim(client_lines[j]);
                        if (!cl) continue;

                        let mac_match = match(cl, /^([0-9A-Fa-f:]{17})\s+(-?\d+)\s*dBm/);
                        if (mac_match) {
                            iface_clients++;

                            let mac = mac_match[1];
                            let signal = +mac_match[2];
                            let hostname = '';
                            let ip = '';

                            let lease_line = shell('grep -i "' + mac + '" /tmp/dhcp.leases 2>/dev/null');
                            if (lease_line) {
                                let lparts = split(trim(lease_line), ' ');
                                if (length(lparts) >= 4) {
                                    ip = lparts[2];
                                    hostname = lparts[3];
                                }
                            }

                            let rx_rate = 0;
                            let tx_rate = 0;
                            if (j + 1 < length(client_lines)) {
                                let rx_m = match(client_lines[j+1], /RX:\s*([\d.]+)\s*MBit/);
                                if (rx_m) rx_rate = (+rx_m[1]) * 1000;
                            }
                            if (j + 2 < length(client_lines)) {
                                let tx_m = match(client_lines[j+2], /TX:\s*([\d.]+)\s*MBit/);
                                if (tx_m) tx_rate = (+tx_m[1]) * 1000;
                            }

                            push(clients, {
                                hostname: hostname || '—',
                                ip: ip || '—',
                                mac: mac,
                                ssid: ssid,
                                band: '2.4GHz (Wi-Fi 4)',
                                signal: signal,
                                rx_rate: rx_rate,
                                tx_rate: tx_rate,
                            });
                        }
                    }

                    push(interfaces, {
                        ssid: ssid,
                        up: iface.up || false,
                        standard: standard || '802.11bgn',
                        mode: mode == 'ap' ? 'Access Point' : mode,
                        bssid: bssid || '—',
                        encryption: encryption || '—',
                        channel: channel || '—',
                        frequency: '2.4GHz',
                        tx_power: tx_power || '—',
                        clients: iface_clients,
                    });
                }
            }

            return { interfaces: interfaces, clients: clients };
        }
    },
};
