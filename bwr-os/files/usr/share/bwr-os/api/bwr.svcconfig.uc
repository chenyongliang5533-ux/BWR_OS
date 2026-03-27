#!/usr/bin/env ucode
// /usr/share/bwr-os/api/bwr.svcconfig.uc
// Registered as ubus object "bwr.svcconfig"
// Handles SMTP, SNMP, TR069, USSD service configuration
//
// NOTE: Remember — ucode has NO new RegExp(). Use regex literals only.
//       All shell() calls must be BusyBox-compatible.

'use strict';

import { popen, readfile, writefile, stat } from 'fs';
import { cursor } from 'uci';

function shell(cmd) {
	let fp = popen(cmd);
	if (!fp) return '';
	let out = fp.read('all');
	fp.close();
	return replace(out || '', /\n$/, '');
}

function bool_to_uci(val) {
	return val ? '1' : '0';
}

function uci_to_bool(val) {
	return (val === '1' || val === 'true' || val === true);
}

// ═══════════════════════════════════════════════════════════════
//  SMTP — uses /etc/config/bwr section 'smtp'
//  On-device package: msmtp (lightweight SMTP client)
// ═══════════════════════════════════════════════════════════════

let smtp_handler = {
	smtp_get: {
		call: function(req) {
			let uci = cursor();
			uci.load('bwr');
			return {
				enabled:      uci_to_bool(uci.get('bwr', 'smtp', 'enabled')),
				server:       uci.get('bwr', 'smtp', 'server') || '',
				port:         uci.get('bwr', 'smtp', 'port') || '587',
				security:     uci.get('bwr', 'smtp', 'security') || 'starttls',
				auth:         uci_to_bool(uci.get('bwr', 'smtp', 'auth')),
				username:     uci.get('bwr', 'smtp', 'username') || '',
				password:     uci.get('bwr', 'smtp', 'password') || '',
				sender_name:  uci.get('bwr', 'smtp', 'sender_name') || 'BWR352 Router',
				sender_email: uci.get('bwr', 'smtp', 'sender_email') || '',
				recipient:    uci.get('bwr', 'smtp', 'recipient') || '',
			};
		}
	},

	smtp_set: {
		args: { enabled: '', server: '', port: '', security: '', auth: '',
		        username: '', password: '', sender_name: '', sender_email: '', recipient: '' },
		call: function(req) {
			let uci = cursor();
			uci.load('bwr');

			// Ensure section exists
			if (!uci.get('bwr', 'smtp')) {
				uci.set('bwr', 'smtp', 'smtp');
			}

			uci.set('bwr', 'smtp', 'enabled',      bool_to_uci(req.args.enabled));
			uci.set('bwr', 'smtp', 'server',        req.args.server || '');
			uci.set('bwr', 'smtp', 'port',          req.args.port || '587');
			uci.set('bwr', 'smtp', 'security',      req.args.security || 'starttls');
			uci.set('bwr', 'smtp', 'auth',          bool_to_uci(req.args.auth));
			uci.set('bwr', 'smtp', 'username',      req.args.username || '');
			uci.set('bwr', 'smtp', 'password',      req.args.password || '');
			uci.set('bwr', 'smtp', 'sender_name',   req.args.sender_name || 'BWR352 Router');
			uci.set('bwr', 'smtp', 'sender_email',  req.args.sender_email || '');
			uci.set('bwr', 'smtp', 'recipient',     req.args.recipient || '');
			uci.commit('bwr');

			// Generate msmtp config
			generate_msmtp_config(req.args);

			return { status: 'ok' };
		}
	},

	smtp_test: {
		args: { server: '', port: '', security: '', auth: '', username: '', password: '',
		        sender_email: '', recipient: '', sender_name: '' },
		call: function(req) {
			// Write a temporary msmtp config for the test
			generate_msmtp_config(req.args);

			let recipient = req.args.recipient || '';
			if (!recipient) return { status: 'error', message: 'No recipient' };

			let subject = 'BWR352 SMTP Test';
			let body = 'This is a test email from your BWR352 router.\\nTime: ' + shell('date');

			// Use msmtp to send
			let cmd = 'printf "Subject: ' + subject + '\\nFrom: ' +
			          (req.args.sender_name || 'BWR352') + ' <' + (req.args.sender_email || '') + '>' +
			          '\\nTo: ' + recipient +
			          '\\nContent-Type: text/plain; charset=UTF-8\\n\\n' + body +
			          '" | msmtp --file=/etc/msmtprc ' + recipient + ' 2>&1';

			let result = shell(cmd);
			// msmtp returns empty on success
			if (result === '' || match(result, /^$/)) {
				return { status: 'ok' };
			}
			return { status: 'error', message: result };
		}
	},
};

function generate_msmtp_config(args) {
	let tls = 'off';
	let tls_starttls = 'off';
	if (args.security === 'ssl') { tls = 'on'; tls_starttls = 'off'; }
	else if (args.security === 'starttls') { tls = 'on'; tls_starttls = 'on'; }

	let conf = 'defaults\n';
	conf += 'auth           ' + (args.auth ? 'on' : 'off') + '\n';
	conf += 'tls            ' + tls + '\n';
	conf += 'tls_starttls   ' + tls_starttls + '\n';
	conf += 'tls_trust_file /etc/ssl/certs/ca-certificates.crt\n';
	conf += 'logfile        /tmp/msmtp.log\n\n';
	conf += 'account        default\n';
	conf += 'host           ' + (args.server || '') + '\n';
	conf += 'port           ' + (args.port || '587') + '\n';
	if (args.auth) {
		conf += 'user           ' + (args.username || '') + '\n';
		conf += 'password       ' + (args.password || '') + '\n';
	}
	conf += 'from           ' + (args.sender_email || '') + '\n';

	writefile('/etc/msmtprc', conf);
	shell('chmod 600 /etc/msmtprc');
}


// ═══════════════════════════════════════════════════════════════
//  SNMP — uses /etc/config/snmpd (OpenWRT snmpd package)
//  On-device package: snmpd (net-snmp)
// ═══════════════════════════════════════════════════════════════

let snmp_handler = {
	snmp_get: {
		call: function(req) {
			let uci = cursor();
			uci.load('bwr');

			// v3 users stored as list in bwr config
			let v3_users = [];
			let v3_list = uci.get('bwr', 'snmp', 'v3_users');
			if (type(v3_list) === 'array') {
				for (let entry in v3_list) {
					// Format: "username:auth_proto:priv_proto:access"
					let parts = split(entry, ':');
					if (length(parts) >= 4) {
						push(v3_users, {
							username:   parts[0],
							auth_proto: parts[1],
							priv_proto: parts[2],
							access:     parts[3],
						});
					}
				}
			}

			// Trap destinations stored as list
			let trap_destinations = [];
			let trap_list = uci.get('bwr', 'snmp', 'trap_destinations');
			if (type(trap_list) === 'array') {
				for (let entry in trap_list) {
					let parts = split(entry, ':');
					if (length(parts) >= 3) {
						push(trap_destinations, {
							host:    parts[0],
							port:    parts[1],
							version: parts[2],
						});
					}
				}
			}

			return {
				enabled:       uci_to_bool(uci.get('bwr', 'snmp', 'enabled')),
				port:          uci.get('bwr', 'snmp', 'port') || '161',
				community_ro:  uci.get('bwr', 'snmp', 'community_ro') || 'public',
				community_rw:  uci.get('bwr', 'snmp', 'community_rw') || '',
				sys_name:      uci.get('bwr', 'snmp', 'sys_name') || 'BWR352',
				sys_contact:   uci.get('bwr', 'snmp', 'sys_contact') || '',
				sys_location:  uci.get('bwr', 'snmp', 'sys_location') || '',
				v3_enabled:    uci_to_bool(uci.get('bwr', 'snmp', 'v3_enabled')),
				v3_users:      v3_users,
				trap_enabled:  uci_to_bool(uci.get('bwr', 'snmp', 'trap_enabled')),
				trap_community: uci.get('bwr', 'snmp', 'trap_community') || 'public',
				trap_destinations: trap_destinations,
			};
		}
	},

	snmp_set: {
		args: { enabled: '', port: '', community_ro: '', community_rw: '',
		        sys_name: '', sys_contact: '', sys_location: '',
		        v3_enabled: '', v3_users: '', trap_enabled: '', trap_community: '', trap_destinations: '' },
		call: function(req) {
			let uci = cursor();
			uci.load('bwr');

			if (!uci.get('bwr', 'snmp')) {
				uci.set('bwr', 'snmp', 'snmp');
			}

			uci.set('bwr', 'snmp', 'enabled',        bool_to_uci(req.args.enabled));
			uci.set('bwr', 'snmp', 'port',            req.args.port || '161');
			uci.set('bwr', 'snmp', 'community_ro',    req.args.community_ro || 'public');
			uci.set('bwr', 'snmp', 'community_rw',    req.args.community_rw || '');
			uci.set('bwr', 'snmp', 'sys_name',        req.args.sys_name || 'BWR352');
			uci.set('bwr', 'snmp', 'sys_contact',     req.args.sys_contact || '');
			uci.set('bwr', 'snmp', 'sys_location',    req.args.sys_location || '');
			uci.set('bwr', 'snmp', 'v3_enabled',      bool_to_uci(req.args.v3_enabled));
			uci.set('bwr', 'snmp', 'trap_enabled',    bool_to_uci(req.args.trap_enabled));
			uci.set('bwr', 'snmp', 'trap_community',  req.args.trap_community || 'public');

			// Serialize v3 users as list: "username:auth:priv:access"
			let v3_list = [];
			if (type(req.args.v3_users) === 'array') {
				for (let u in req.args.v3_users) {
					push(v3_list, u.username + ':' + (u.auth_proto || '') + ':' + (u.priv_proto || '') + ':' + (u.access || 'ro'));
				}
			}
			uci.set('bwr', 'snmp', 'v3_users', v3_list);

			// Serialize trap destinations as list: "host:port:version"
			let trap_list = [];
			if (type(req.args.trap_destinations) === 'array') {
				for (let t in req.args.trap_destinations) {
					push(trap_list, t.host + ':' + (t.port || '162') + ':' + (t.version || 'v2c'));
				}
			}
			uci.set('bwr', 'snmp', 'trap_destinations', trap_list);

			uci.commit('bwr');

			// Generate snmpd.conf and restart
			generate_snmpd_config(req.args);

			if (uci_to_bool(req.args.enabled)) {
				shell('/etc/init.d/snmpd enable 2>/dev/null');
				shell('/etc/init.d/snmpd restart 2>/dev/null');
			} else {
				shell('/etc/init.d/snmpd stop 2>/dev/null');
				shell('/etc/init.d/snmpd disable 2>/dev/null');
			}

			return { status: 'ok' };
		}
	},
};

function generate_snmpd_config(args) {
	// OpenWRT snmpd uses UCI config /etc/config/snmpd
	let uci = cursor();
	uci.load('snmpd');

	// Set system info
	uci.set('snmpd', 'system', 'system');
	uci.set('snmpd', 'system', 'sysLocation', args.sys_location || '');
	uci.set('snmpd', 'system', 'sysContact',  args.sys_contact || '');
	uci.set('snmpd', 'system', 'sysName',     args.sys_name || 'BWR352');

	// Listening address
	uci.set('snmpd', 'general', 'agentaddress');
	// Set agent address via uci
	uci.set('snmpd', 'general', 'general');
	uci.set('snmpd', 'general', 'agentaddress', 'UDP:' + (args.port || '161'));

	// Community strings — use ro/rw access sections
	// Delete old communities first
	uci.foreach('snmpd', 'com2sec', function(s) {
		uci.delete('snmpd', s['.name']);
	});
	uci.foreach('snmpd', 'community', function(s) {
		uci.delete('snmpd', s['.name']);
	});

	// Add read-only community
	if (args.community_ro) {
		uci.set('snmpd', 'public', 'community');
		uci.set('snmpd', 'public', 'community', args.community_ro);
		uci.set('snmpd', 'public', 'access', 'ro');
	}

	// Add read-write community
	if (args.community_rw) {
		uci.set('snmpd', 'private', 'community');
		uci.set('snmpd', 'private', 'community', args.community_rw);
		uci.set('snmpd', 'private', 'access', 'rw');
	}

	uci.commit('snmpd');
}


// ═══════════════════════════════════════════════════════════════
//  TR069 — uses /etc/config/easycwmpd (or /etc/config/cwmp)
//  On-device package: easycwmpd
// ═══════════════════════════════════════════════════════════════

let tr069_handler = {
	tr069_get: {
		call: function(req) {
			let uci = cursor();
			uci.load('bwr');

			return {
				enabled:            uci_to_bool(uci.get('bwr', 'tr069', 'enabled')),
				platform:           uci.get('bwr', 'tr069', 'platform') || 'custom',
				acs_url:            uci.get('bwr', 'tr069', 'acs_url') || '',
				acs_username:       uci.get('bwr', 'tr069', 'acs_username') || '',
				acs_password:       uci.get('bwr', 'tr069', 'acs_password') || '',
				periodic_enabled:   uci_to_bool(uci.get('bwr', 'tr069', 'periodic_enabled')),
				periodic_interval:  uci.get('bwr', 'tr069', 'periodic_interval') || '300',
				cr_enabled:         uci_to_bool(uci.get('bwr', 'tr069', 'cr_enabled')),
				cr_port:            uci.get('bwr', 'tr069', 'cr_port') || '7547',
				cr_username:        uci.get('bwr', 'tr069', 'cr_username') || '',
				cr_password:        uci.get('bwr', 'tr069', 'cr_password') || '',
				manufacturer:       'Bitswaving',
				oui:                uci.get('bwr', 'tr069', 'oui') || '',
				serial_number:      shell('cat /tmp/sysinfo/serial 2>/dev/null') || '',
				product_class:      'BWR352',
			};
		}
	},

	tr069_set: {
		args: { enabled: '', platform: '', acs_url: '', acs_username: '', acs_password: '',
		        periodic_enabled: '', periodic_interval: '', cr_enabled: '', cr_port: '',
		        cr_username: '', cr_password: '', oui: '' },
		call: function(req) {
			let uci = cursor();
			uci.load('bwr');

			if (!uci.get('bwr', 'tr069')) {
				uci.set('bwr', 'tr069', 'tr069');
			}

			uci.set('bwr', 'tr069', 'enabled',           bool_to_uci(req.args.enabled));
			uci.set('bwr', 'tr069', 'platform',           req.args.platform || 'custom');
			uci.set('bwr', 'tr069', 'acs_url',            req.args.acs_url || '');
			uci.set('bwr', 'tr069', 'acs_username',       req.args.acs_username || '');
			uci.set('bwr', 'tr069', 'acs_password',       req.args.acs_password || '');
			uci.set('bwr', 'tr069', 'periodic_enabled',   bool_to_uci(req.args.periodic_enabled));
			uci.set('bwr', 'tr069', 'periodic_interval',  req.args.periodic_interval || '300');
			uci.set('bwr', 'tr069', 'cr_enabled',         bool_to_uci(req.args.cr_enabled));
			uci.set('bwr', 'tr069', 'cr_port',            req.args.cr_port || '7547');
			uci.set('bwr', 'tr069', 'cr_username',        req.args.cr_username || '');
			uci.set('bwr', 'tr069', 'cr_password',        req.args.cr_password || '');
			uci.set('bwr', 'tr069', 'oui',                req.args.oui || '');
			uci.commit('bwr');

			// Write easycwmpd config
			generate_tr069_config(req.args);

			if (uci_to_bool(req.args.enabled)) {
				shell('/etc/init.d/easycwmpd enable 2>/dev/null');
				shell('/etc/init.d/easycwmpd restart 2>/dev/null');
			} else {
				shell('/etc/init.d/easycwmpd stop 2>/dev/null');
				shell('/etc/init.d/easycwmpd disable 2>/dev/null');
			}

			return { status: 'ok' };
		}
	},
};

function generate_tr069_config(args) {
	let uci = cursor();

	// Try easycwmpd first (most common on OpenWRT)
	uci.load('easycwmpd');

	if (!uci.get('easycwmpd', 'acs')) {
		uci.set('easycwmpd', 'acs', 'acs');
	}
	uci.set('easycwmpd', 'acs', 'url',               args.acs_url || '');
	uci.set('easycwmpd', 'acs', 'username',           args.acs_username || '');
	uci.set('easycwmpd', 'acs', 'password',           args.acs_password || '');
	uci.set('easycwmpd', 'acs', 'periodic_enable',    bool_to_uci(args.periodic_enabled));
	uci.set('easycwmpd', 'acs', 'periodic_interval',  args.periodic_interval || '300');

	if (!uci.get('easycwmpd', 'cpe')) {
		uci.set('easycwmpd', 'cpe', 'cpe');
	}
	uci.set('easycwmpd', 'cpe', 'port',     args.cr_port || '7547');
	uci.set('easycwmpd', 'cpe', 'username', args.cr_username || '');
	uci.set('easycwmpd', 'cpe', 'password', args.cr_password || '');

	uci.commit('easycwmpd');
}


// ═══════════════════════════════════════════════════════════════
//  USSD — sends AT+CUSD commands via the modem AT port
//  No persistent config needed, just send/receive
// ═══════════════════════════════════════════════════════════════

let ussd_handler = {
	ussd_send: {
		args: { code: '' },
		call: function(req) {
			let code = req.args.code || '';
			if (!code) return { status: 'error', message: 'No USSD code provided' };

			// Determine AT port
			let at_port = '/dev/ttyUSB2';
			if (!stat(at_port)) {
				// Fallback: try to find any ttyUSB
				let ports = shell('ls /dev/ttyUSB* 2>/dev/null');
				if (!ports) return { status: 'error', message: 'No modem AT port found' };
				at_port = split(ports, '\n')[0];
			}

			// Send USSD via AT+CUSD
			// AT+CUSD=1,"code",15  (1=enable result presentation, 15=GSM 7-bit)
			let at_cmd = 'AT+CUSD=1,"' + code + '",15';

			// Use bwr-modem-style approach: background cat, send command, parse output
			let tmp_file = '/tmp/ussd_response_' + shell('date +%s');
			let cmd = 'cat ' + at_port + ' > ' + tmp_file + ' &' +
			          ' CATPID=$!;' +
			          ' sleep 0.2;' +
			          ' echo -e "' + at_cmd + '\\r" > ' + at_port + ';' +
			          ' sleep 5;' +
			          ' kill $CATPID 2>/dev/null;' +
			          ' cat ' + tmp_file;

			let raw = shell(cmd);
			shell('rm -f ' + tmp_file);

			// Parse +CUSD response
			// Format: +CUSD: 0,"response text",15
			let response = '';
			let lines = split(raw, '\n');
			for (let line in lines) {
				if (match(line, /^\+CUSD:/)) {
					// Extract the quoted string
					let m = match(line, /"([^"]*)"/);
					if (m) response = m[1];
					break;
				}
			}

			if (!response) {
				// Check for ERROR
				for (let line in lines) {
					if (match(line, /^ERROR/) || match(line, /^\+CME ERROR/)) {
						return { status: 'error', message: 'Modem returned: ' + line, response: line };
					}
				}
				response = 'No response received (raw: ' + substr(raw, 0, 200) + ')';
			}

			// Save to history file (append, max 50 entries)
			let now = shell('date "+%Y-%m-%d %H:%M:%S"');
			let history_line = now + '\t' + code + '\t' + response + '\n';
			let fp = popen('cat >> /tmp/bwr-ussd-history.txt', 'w');
			if (fp) { fp.write(history_line); fp.close(); }

			// Trim history to last 50 lines
			shell('tail -50 /tmp/bwr-ussd-history.txt > /tmp/bwr-ussd-history.tmp && mv /tmp/bwr-ussd-history.tmp /tmp/bwr-ussd-history.txt');

			return { status: 'ok', response: response };
		}
	},

	ussd_history: {
		call: function(req) {
			let history = [];
			let content = readfile('/tmp/bwr-ussd-history.txt');
			if (content) {
				let lines = split(content, '\n');
				for (let line in lines) {
					if (!line) continue;
					let parts = split(line, '\t');
					if (length(parts) >= 3) {
						push(history, {
							time:     parts[0],
							code:     parts[1],
							response: parts[2],
						});
					}
				}
				// Reverse so newest first
				history = reverse(history);
			}
			return { history: history };
		}
	},

	ussd_clear_history: {
		call: function(req) {
			writefile('/tmp/bwr-ussd-history.txt', '');
			return { status: 'ok' };
		}
	},
};


// ═══════════════════════════════════════════════════════════════
//  Merge all handlers and return as a single ubus object
// ═══════════════════════════════════════════════════════════════

let all_methods = {};
for (let k in smtp_handler)  all_methods[k] = smtp_handler[k];
for (let k in snmp_handler)  all_methods[k] = snmp_handler[k];
for (let k in tr069_handler) all_methods[k] = tr069_handler[k];
for (let k in ussd_handler)  all_methods[k] = ussd_handler[k];

return all_methods;
