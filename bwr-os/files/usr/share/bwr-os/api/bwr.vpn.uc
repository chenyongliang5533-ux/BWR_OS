/**
 * bwr.vpn.uc — Unified VPN backend module
 *
 * Provides: list, get, add, set, delete, toggle
 * All methods take vpn_type as first parameter to dispatch to the correct handler.
 *
 * Supported vpn_type values:
 *   l2tp, ipsec, openvpn, wireguard, gre, l2tpv3, eoip, zerotier, frp
 */

'use strict';

let uci = require('uci');
let fs = require('fs');

/* ── helpers ───────────────────────────────────────────── */

function exec(cmd) {
    let fp = fs.popen(cmd, 'r');
    if (!fp) return '';
    let out = fp.read('all') || '';
    fp.close();
    return out;
}

function trim(s) {
    return replace(s || '', /^\s+|\s+$/g, '');
}

function uci_cursor() {
    return uci.cursor();
}

function service_reload(svc) {
    exec('/etc/init.d/' + svc + ' reload 2>/dev/null');
}

function service_restart(svc) {
    exec('/etc/init.d/' + svc + ' restart 2>/dev/null');
}

/* ── L2TP handler ──────────────────────────────────────── */

let l2tp = {
    /**
     * List all L2TP instances with runtime status
     */
    list: function() {
        let cur = uci_cursor();
        let instances = [];

        /* Scan network config for l2tp interfaces */
        cur.foreach('network', 'interface', function(s) {
            if (s.proto !== 'l2tp' && s.proto !== 'l2tpserver')
                return;

            let name = s['.name'];
            let mode = (s.proto === 'l2tpserver') ? 'server' : 'client';
            let enabled = (s.disabled !== '1');

            let inst = {
                name: name,
                mode: mode,
                enabled: enabled ? '1' : '0',
                status: 'disconnected',
                server: s.server || '',
                username: s.username || '',
                local_ip: s.ipaddr || s.local_ip || '',
                remote_ip: '',
                mtu: s.mtu || '1460',
                defaultroute: s.defaultroute || '0',
                peerdns: s.peerdns || '1',
                keepalive: s.keepalive || '10',
                debug: s.debug || '0',
                rx_bytes: 0,
                tx_bytes: 0,
                uptime: 0,
                active_clients: '',
                log_count: 0,
            };

            /* Get runtime status via ifstatus */
            if (enabled) {
                let status_json = exec('ubus call network.interface.' + name + ' status 2>/dev/null');
                if (status_json) {
                    let st = json(status_json);
                    if (st) {
                        inst.status = st.up ? 'connected' : 'disconnected';
                        inst.uptime = st.uptime || 0;

                        /* Extract IP addresses */
                        if (st['ipv4-address'] && length(st['ipv4-address']) > 0) {
                            inst.local_ip = st['ipv4-address'][0].address || inst.local_ip;
                        }
                        if (st.route && length(st.route) > 0) {
                            for (let r in st.route) {
                                if (r.nexthop) {
                                    inst.remote_ip = r.nexthop;
                                    break;
                                }
                            }
                        }

                        /* Traffic stats from device */
                        if (st.l3_device || st.device) {
                            let dev = st.l3_device || st.device;
                            let rx = trim(exec('cat /sys/class/net/' + dev + '/statistics/rx_bytes 2>/dev/null'));
                            let tx = trim(exec('cat /sys/class/net/' + dev + '/statistics/tx_bytes 2>/dev/null'));
                            inst.rx_bytes = +rx || 0;
                            inst.tx_bytes = +tx || 0;
                        }
                    }
                }
            }

            push(instances, inst);
        });

        /* Also scan xl2tpd config for server instances */
        cur.foreach('xl2tpd', 'lac', function(s) {
            /* Already covered by network proto=l2tp */
        });

        cur.foreach('xl2tpd', 'lns', function(s) {
            let name = s['.name'];
            /* Check if we already have this from network scan */
            let found = false;
            for (let i in instances) {
                if (i.name === name) { found = true; break; }
            }
            if (found) return;

            push(instances, {
                name: name,
                mode: 'server',
                enabled: (s.disabled !== '1') ? '1' : '0',
                status: 'disconnected',
                local_ip: s.local_ip || '',
                remote_ip: (s.ip_range_start || '') + ' - ' + (s.ip_range_end || ''),
                remote_ip_start: s.ip_range_start || '',
                remote_ip_end: s.ip_range_end || '',
                auth_type: s.auth_type || 'chap',
                active_clients: '0',
                rx_bytes: 0,
                tx_bytes: 0,
                uptime: 0,
                log_count: 0,
            });
        });

        return { instances: instances };
    },

    /**
     * Get full config for one instance
     */
    get: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        /* Try network config first */
        let s = cur.get_all('network', name);
        if (s && (s.proto === 'l2tp' || s.proto === 'l2tpserver')) {
            return {
                name: name,
                mode: (s.proto === 'l2tpserver') ? 'server' : 'client',
                enabled: (s.disabled !== '1') ? '1' : '0',
                server: s.server || '',
                username: s.username || '',
                password: s.password || '',
                ipsec_secret: s.ipsec_secret || '',
                local_ip: s.ipaddr || '',
                mtu: s.mtu || '1460',
                defaultroute: s.defaultroute || '0',
                peerdns: s.peerdns || '1',
                keepalive: s.keepalive || '10',
                keepalive_failures: s.keepalive_failures || '5',
                debug: s.debug || '0',
            };
        }

        /* Try xl2tpd server config */
        let lns = cur.get_all('xl2tpd', name);
        if (lns) {
            return {
                name: name,
                mode: 'server',
                enabled: (lns.disabled !== '1') ? '1' : '0',
                local_ip: lns.local_ip || '',
                remote_ip_start: lns.ip_range_start || '',
                remote_ip_end: lns.ip_range_end || '',
                auth_type: lns.auth_type || 'chap',
                chap_secrets: lns.chap_secrets || '',
                server_ipsec_secret: lns.ipsec_secret || '',
                keepalive: lns.keepalive || '10',
                keepalive_failures: lns.keepalive_failures || '5',
                debug: lns.debug || '0',
            };
        }

        return { error: 'Instance not found' };
    },

    /**
     * Add a new instance
     */
    add: function(args) {
        let name = args.name;
        let mode = args.mode || 'client';
        let cur = uci_cursor();

        if (mode === 'client') {
            cur.set('network', name, 'interface');
            cur.set('network', name, 'proto', 'l2tp');
            cur.set('network', name, 'server', '');
            cur.set('network', name, 'username', '');
            cur.set('network', name, 'password', '');
            cur.set('network', name, 'disabled', '0');
            cur.commit('network');
        } else {
            /* Server mode — xl2tpd LNS section */
            cur.set('xl2tpd', name, 'lns');
            cur.set('xl2tpd', name, 'local_ip', '192.168.0.1');
            cur.set('xl2tpd', name, 'ip_range_start', '192.168.0.20');
            cur.set('xl2tpd', name, 'ip_range_end', '192.168.0.30');
            cur.set('xl2tpd', name, 'auth_type', 'chap');
            cur.set('xl2tpd', name, 'disabled', '0');
            cur.commit('xl2tpd');
        }

        return { ok: true };
    },

    /**
     * Save instance config
     */
    set: function(args) {
        let name = args.name;
        let cfg = args.config;
        let cur = uci_cursor();
        let mode = cfg.mode || 'client';

        if (mode === 'client') {
            /* Ensure section exists */
            let existing = cur.get('network', name, 'proto');
            if (!existing) {
                cur.set('network', name, 'interface');
            }
            cur.set('network', name, 'proto', 'l2tp');
            cur.set('network', name, 'server', cfg.server || '');
            cur.set('network', name, 'username', cfg.username || '');
            cur.set('network', name, 'password', cfg.password || '');
            cur.set('network', name, 'mtu', cfg.mtu || '1460');
            cur.set('network', name, 'defaultroute', cfg.defaultroute || '0');
            cur.set('network', name, 'peerdns', cfg.peerdns || '1');
            cur.set('network', name, 'disabled', (cfg.enabled === '0') ? '1' : '0');

            if (cfg.ipsec_secret) {
                cur.set('network', name, 'ipsec_secret', cfg.ipsec_secret);
            }

            cur.set('network', name, 'keepalive', cfg.keepalive || '10');
            if (cfg.debug === '1') {
                cur.set('network', name, 'pppd_options', 'debug');
            } else {
                cur.delete('network', name, 'pppd_options');
            }

            cur.commit('network');
            service_reload('network');
        } else {
            /* Server mode */
            let existing = cur.get('xl2tpd', name);
            if (!existing) {
                cur.set('xl2tpd', name, 'lns');
            }
            cur.set('xl2tpd', name, 'local_ip', cfg.local_ip || '');
            cur.set('xl2tpd', name, 'ip_range_start', cfg.remote_ip_start || '');
            cur.set('xl2tpd', name, 'ip_range_end', cfg.remote_ip_end || '');
            cur.set('xl2tpd', name, 'auth_type', cfg.auth_type || 'chap');
            cur.set('xl2tpd', name, 'disabled', (cfg.enabled === '0') ? '1' : '0');

            if (cfg.server_ipsec_secret) {
                cur.set('xl2tpd', name, 'ipsec_secret', cfg.server_ipsec_secret);
            }

            /* Write chap-secrets if provided */
            if (cfg.chap_secrets) {
                let fp = fs.open('/etc/ppp/chap-secrets.' + name, 'w');
                if (fp) {
                    fp.write(cfg.chap_secrets);
                    fp.close();
                }
            }

            cur.commit('xl2tpd');
            service_restart('xl2tpd');
        }

        return { ok: true };
    },

    /**
     * Delete an instance
     */
    delete: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        /* Try network first */
        let proto = cur.get('network', name, 'proto');
        if (proto === 'l2tp' || proto === 'l2tpserver') {
            cur.delete('network', name);
            cur.commit('network');
            service_reload('network');
        }

        /* Try xl2tpd */
        let lns = cur.get('xl2tpd', name);
        if (lns) {
            cur.delete('xl2tpd', name);
            cur.commit('xl2tpd');
            service_restart('xl2tpd');
        }

        /* Clean up chap-secrets */
        fs.unlink('/etc/ppp/chap-secrets.' + name);

        return { ok: true };
    },

    /**
     * Toggle enable/disable
     */
    toggle: function(args) {
        let name = args.name;
        let enabled = args.enabled;
        let cur = uci_cursor();

        let proto = cur.get('network', name, 'proto');
        if (proto === 'l2tp' || proto === 'l2tpserver') {
            cur.set('network', name, 'disabled', (enabled === '1') ? '0' : '1');
            cur.commit('network');
            service_reload('network');
            return { ok: true };
        }

        let lns = cur.get('xl2tpd', name);
        if (lns) {
            cur.set('xl2tpd', name, 'disabled', (enabled === '1') ? '0' : '1');
            cur.commit('xl2tpd');
            service_restart('xl2tpd');
            return { ok: true };
        }

        return { error: 'Instance not found' };
    },
};

/* ── OpenVPN handler ────────────────────────────────────────── */
/* Add this to bwr.vpn.uc, inside the file, before the dispatcher section.
   Then add  openvpn: openvpn,  to the handlers map. */

let openvpn = {
    /**
     * List all OpenVPN instances with runtime status
     */
    list: function() {
        let cur = uci_cursor();
        let instances = [];

        cur.foreach('openvpn', 'openvpn', function(s) {
            let name = s['.name'];
            let enabled = (s.enabled === '1');
            let config_file = s.config || ('/etc/openvpn/' + name + '.ovpn');

            let inst = {
                name: name,
                enabled: enabled ? '1' : '0',
                status: 'disconnected',
                tun_tap: '',
                local_ip: '',
                remote_ip: '',
                rx_bytes: 0,
                tx_bytes: 0,
                uptime: 0,
                log_count: 0,
                config_file: config_file,
                proto: s.proto || '',
                port: s.port || '1194',
                dev_type: s.dev || 'tun',
            };

            /* Check if process is running */
            if (enabled) {
                let pid = trim(exec('pgrep -f "openvpn.*' + name + '" 2>/dev/null'));
                if (pid) {
                    inst.status = 'connected';

                    /* Try to get interface stats */
                    let dev = s.dev || 'tun0';
                    /* Find the actual device name from status */
                    let ifname = trim(exec("ip link show type tun 2>/dev/null | grep " + name + " | awk -F: '{print $2}' | tr -d ' '"));
                    if (!ifname) {
                        /* Fallback: check tun/tap devices */
                        ifname = trim(exec("ls /sys/class/net/ 2>/dev/null | grep -E '^tun|^tap' | head -1"));
                    }

                    if (ifname) {
                        let rx = trim(exec('cat /sys/class/net/' + ifname + '/statistics/rx_bytes 2>/dev/null'));
                        let tx = trim(exec('cat /sys/class/net/' + ifname + '/statistics/tx_bytes 2>/dev/null'));
                        inst.rx_bytes = +rx || 0;
                        inst.tx_bytes = +tx || 0;

                        /* Get local IP */
                        let addr = trim(exec("ip -4 addr show " + ifname + " 2>/dev/null | grep inet | awk '{print $2}' | cut -d/ -f1"));
                        if (addr) inst.local_ip = addr;

                        /* Get remote IP (point-to-point peer) */
                        let peer = trim(exec("ip -4 addr show " + ifname + " 2>/dev/null | grep peer | awk '{print $4}' | cut -d/ -f1"));
                        if (peer) inst.remote_ip = peer;

                        inst.tun_tap = (ifname.match(/^tap/)) ? 'TAP' : 'TUN';
                    }

                    /* Uptime from process start */
                    let elapsed = trim(exec("ps -o etimes= -p " + pid + " 2>/dev/null"));
                    inst.uptime = +elapsed || 0;
                }
            }

            /* Count log entries */
            let lc = trim(exec("logread 2>/dev/null | grep -ci openvpn || echo 0"));
            inst.log_count = +lc || 0;

            push(instances, inst);
        });

        return { instances: instances };
    },

    /**
     * Get full config for one instance (including file content)
     */
    get: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        let s = cur.get_all('openvpn', name);
        if (!s) return { error: 'Instance not found' };

        let config_file = s.config || ('/etc/openvpn/' + name + '.ovpn');
        let config_content = '';

        let fp = fs.open(config_file, 'r');
        if (fp) {
            config_content = fp.read('all') || '';
            fp.close();
        }

        return {
            name: name,
            enabled: (s.enabled === '1') ? '1' : '0',
            config_file: config_file,
            config_content: config_content,
            proto: s.proto || '',
            port: s.port || '1194',
            dev_type: s.dev || 'tun',
            username: s.auth_user || '',
            password: '',
            extra_options: s.extra || '',
        };
    },

    /**
     * Add a new instance from uploaded .ovpn content
     */
    add: function(args) {
        let name = args.name;
        let content = args.config_content || '';
        let cur = uci_cursor();

        /* Write the .ovpn file */
        let config_path = '/etc/openvpn/' + name + '.ovpn';
        exec('mkdir -p /etc/openvpn');

        if (content) {
            let fp = fs.open(config_path, 'w');
            if (fp) {
                fp.write(content);
                fp.close();
            }
        }

        /* Create UCI section */
        cur.set('openvpn', name, 'openvpn');
        cur.set('openvpn', name, 'enabled', '1');
        cur.set('openvpn', name, 'config', config_path);
        cur.commit('openvpn');

        service_restart('openvpn');

        return { ok: true };
    },

    /**
     * Save instance config
     */
    set: function(args) {
        let name = args.name;
        let cfg = args.config;
        let cur = uci_cursor();

        let existing = cur.get('openvpn', name);
        if (!existing) {
            cur.set('openvpn', name, 'openvpn');
        }

        cur.set('openvpn', name, 'enabled', (cfg.enabled === '0') ? '0' : '1');

        if (cfg.proto) cur.set('openvpn', name, 'proto', cfg.proto);
        if (cfg.port) cur.set('openvpn', name, 'port', cfg.port);
        if (cfg.dev_type) cur.set('openvpn', name, 'dev', cfg.dev_type);

        /* Auth credentials — write to file */
        if (cfg.username || cfg.password) {
            let auth_path = '/etc/openvpn/' + name + '.auth';
            let fp = fs.open(auth_path, 'w');
            if (fp) {
                fp.write((cfg.username || '') + '\n' + (cfg.password || '') + '\n');
                fp.close();
            }
            exec('chmod 600 ' + auth_path);
            cur.set('openvpn', name, 'auth_user_pass', auth_path);
        }

        /* Extra options */
        if (cfg.extra_options !== undefined) {
            cur.set('openvpn', name, 'extra', cfg.extra_options);
        }

        /* Replace config file if new content provided */
        if (cfg.config_content) {
            let config_path = cur.get('openvpn', name, 'config') || ('/etc/openvpn/' + name + '.ovpn');
            let fp = fs.open(config_path, 'w');
            if (fp) {
                fp.write(cfg.config_content);
                fp.close();
            }
        }

        cur.commit('openvpn');
        service_restart('openvpn');

        return { ok: true };
    },

    /**
     * Delete an instance
     */
    delete: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        let config_path = cur.get('openvpn', name, 'config') || ('/etc/openvpn/' + name + '.ovpn');

        cur.delete('openvpn', name);
        cur.commit('openvpn');

        /* Remove config and auth files */
        fs.unlink(config_path);
        fs.unlink('/etc/openvpn/' + name + '.auth');

        service_restart('openvpn');

        return { ok: true };
    },

    /**
     * Toggle enable/disable
     */
    toggle: function(args) {
        let name = args.name;
        let enabled = args.enabled;
        let cur = uci_cursor();

        let existing = cur.get('openvpn', name);
        if (!existing) return { error: 'Instance not found' };

        cur.set('openvpn', name, 'enabled', (enabled === '1') ? '1' : '0');
        cur.commit('openvpn');
        service_restart('openvpn');

        return { ok: true };
    },
};

/* ── WireGuard handler ──────────────────────────────────────── */
/* Add this to bwr.vpn.uc, before the dispatcher section.
   Then add  wireguard: wireguard,  to the handlers map.
   Also add wg_genkeys to the ubus registration at the bottom. */

let wireguard = {
    list: function() {
        let cur = uci_cursor();
        let instances = [];

        cur.foreach('network', 'interface', function(s) {
            if (s.proto !== 'wireguard')
                return;

            let name = s['.name'];
            let enabled = (s.disabled !== '1');

            let inst = {
                name: name,
                enabled: enabled ? '1' : '0',
                status: 'inactive',
                listen_port: s.listen_port || '',
                local_ip: '',
                public_key: '',
                private_key: '',
                mtu: s.mtu || '',
                rx_bytes: 0,
                tx_bytes: 0,
                uptime: 0,
                peers: [],
            };

            /* Get addresses */
            let addrs = s.addresses;
            if (type(addrs) === 'array') {
                inst.local_ip = join(', ', addrs);
            } else if (addrs) {
                inst.local_ip = addrs;
            }

            /* Derive public key from private key */
            if (s.private_key) {
                inst.private_key = s.private_key;
                let pub = trim(exec("echo '" + s.private_key + "' | wg pubkey 2>/dev/null"));
                if (pub) inst.public_key = pub;
            }

            /* Get runtime status from wg show */
            if (enabled) {
                let wg_out = exec('wg show ' + name + ' 2>/dev/null');
                if (wg_out && index(wg_out, 'interface:') >= 0) {
                    inst.status = 'active';

                    /* Parse interface-level stats */
                    let lp = match(wg_out, /listening port: (\d+)/);
                    if (lp) inst.listen_port = lp[1];

                    /* Parse peer sections */
                    let peer_blocks = split(wg_out, '\npeer: ');
                    for (let i = 1; i < length(peer_blocks); i++) {
                        let block = peer_blocks[i];
                        let peer = {
                            public_key: '',
                            endpoint: '',
                            allowed_ips: '',
                            latest_handshake: 0,
                            rx_bytes: 0,
                            tx_bytes: 0,
                        };

                        let lines = split(block, '\n');
                        if (length(lines) > 0) {
                            peer.public_key = trim(lines[0]);
                        }

                        for (let ln in lines) {
                            let l = trim(ln);
                            if (match(l, /^endpoint: (.+)/)) {
                                peer.endpoint = match(l, /^endpoint: (.+)/)[1];
                            }
                            if (match(l, /^allowed ips: (.+)/)) {
                                peer.allowed_ips = match(l, /^allowed ips: (.+)/)[1];
                            }
                            if (match(l, /^latest handshake: /)) {
                                /* wg show outputs relative time, we need epoch */
                                let hs = match(l, /(\d+) seconds? ago/);
                                if (hs) {
                                    let now_str = trim(exec('date +%s'));
                                    peer.latest_handshake = (+now_str) - (+hs[1]);
                                }
                            }
                            if (match(l, /^transfer: /)) {
                                let rx_m = match(l, /(\d[\d.]*)\s*(B|KiB|MiB|GiB) received/);
                                let tx_m = match(l, /(\d[\d.]*)\s*(B|KiB|MiB|GiB) sent/);
                                if (rx_m) peer.rx_bytes = parseWgBytes(rx_m[1], rx_m[2]);
                                if (tx_m) peer.tx_bytes = parseWgBytes(tx_m[1], tx_m[2]);
                            }
                        }

                        inst.rx_bytes += peer.rx_bytes;
                        inst.tx_bytes += peer.tx_bytes;
                        push(inst.peers, peer);
                    }
                }

                /* Uptime from interface */
                let status_json = exec('ubus call network.interface.' + name + ' status 2>/dev/null');
                if (status_json) {
                    let st = json(status_json);
                    if (st && st.uptime) inst.uptime = st.uptime;
                }
            }

            /* Collect peers from UCI if not already from wg show */
            if (length(inst.peers) === 0) {
                cur.foreach('network', 'wireguard_' + name, function(ps) {
                    push(inst.peers, {
                        public_key: ps.public_key || '',
                        preshared_key: ps.preshared_key ? true : false,
                        preshared_key_value: ps.preshared_key || '',
                        endpoint: (ps.endpoint_host ? ps.endpoint_host + ':' + (ps.endpoint_port || '51820') : ''),
                        allowed_ips: type(ps.allowed_ips) === 'array' ? join(', ', ps.allowed_ips) : (ps.allowed_ips || ''),
                        persistent_keepalive: ps.persistent_keepalive || '',
                        latest_handshake: 0,
                        rx_bytes: 0,
                        tx_bytes: 0,
                    });
                });
            }

            push(instances, inst);
        });

        return { instances: instances };
    },

    get: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        let s = cur.get_all('network', name);
        if (!s || s.proto !== 'wireguard') return { error: 'Interface not found' };

        let addrs = s.addresses;
        let local_ip = '';
        if (type(addrs) === 'array') {
            local_ip = join(', ', addrs);
        } else if (addrs) {
            local_ip = addrs;
        }

        let public_key = '';
        if (s.private_key) {
            public_key = trim(exec("echo '" + s.private_key + "' | wg pubkey 2>/dev/null"));
        }

        let peers = [];
        cur.foreach('network', 'wireguard_' + name, function(ps) {
            push(peers, {
                public_key: ps.public_key || '',
                preshared_key: ps.preshared_key ? true : false,
                preshared_key_value: ps.preshared_key || '',
                endpoint: (ps.endpoint_host ? ps.endpoint_host + ':' + (ps.endpoint_port || '51820') : ''),
                allowed_ips: type(ps.allowed_ips) === 'array' ? join(', ', ps.allowed_ips) : (ps.allowed_ips || ''),
                persistent_keepalive: ps.persistent_keepalive || '',
            });
        });

        return {
            name: name,
            enabled: (s.disabled !== '1') ? '1' : '0',
            private_key: s.private_key || '',
            public_key: public_key,
            listen_port: s.listen_port || '51820',
            local_ip: local_ip,
            mtu: s.mtu || '',
            peers: peers,
        };
    },

    add: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        /* Generate keys */
        let priv = trim(exec('wg genkey 2>/dev/null'));
        let pub = '';
        if (priv) {
            pub = trim(exec("echo '" + priv + "' | wg pubkey 2>/dev/null"));
        }

        cur.set('network', name, 'interface');
        cur.set('network', name, 'proto', 'wireguard');
        cur.set('network', name, 'private_key', priv || '');
        cur.set('network', name, 'listen_port', '51820');
        cur.set('network', name, 'addresses', ['10.0.0.1/24']);
        cur.commit('network');

        service_reload('network');

        return { ok: true, private_key: priv, public_key: pub };
    },

    set: function(args) {
        let name = args.name;
        let cfg = args.config;
        let cur = uci_cursor();

        let existing = cur.get('network', name, 'proto');
        if (!existing) {
            cur.set('network', name, 'interface');
            cur.set('network', name, 'proto', 'wireguard');
        }

        cur.set('network', name, 'disabled', (cfg.enabled === '0') ? '1' : '0');
        cur.set('network', name, 'private_key', cfg.private_key || '');
        cur.set('network', name, 'listen_port', cfg.listen_port || '51820');

        /* Addresses — split by comma into array */
        let addr_str = cfg.local_ip || '';
        let addrs = [];
        for (let a in split(addr_str, /[,\s]+/)) {
            let trimmed = trim(a);
            if (trimmed) push(addrs, trimmed);
        }
        cur.set('network', name, 'addresses', addrs);

        if (cfg.mtu) {
            cur.set('network', name, 'mtu', cfg.mtu);
        } else {
            cur.delete('network', name, 'mtu');
        }

        /* Delete existing peer sections */
        let to_delete = [];
        cur.foreach('network', 'wireguard_' + name, function(ps) {
            push(to_delete, ps['.name']);
        });
        for (let d in to_delete) {
            cur.delete('network', d);
        }

        /* Add new peers */
        let peers = cfg.peers;
        if (type(peers) === 'array') {
            for (let i = 0; i < length(peers); i++) {
                let p = peers[i];
                let section_name = name + '_peer' + i;
                cur.set('network', section_name, 'wireguard_' + name);
                cur.set('network', section_name, 'public_key', p.public_key || '');

                if (p.preshared_key) {
                    cur.set('network', section_name, 'preshared_key', p.preshared_key);
                }

                /* Parse endpoint host:port */
                if (p.endpoint) {
                    let ep = match(p.endpoint, /^(.+):(\d+)$/);
                    if (ep) {
                        cur.set('network', section_name, 'endpoint_host', ep[1]);
                        cur.set('network', section_name, 'endpoint_port', ep[2]);
                    }
                }

                /* Allowed IPs — split into array */
                let aips = [];
                if (p.allowed_ips) {
                    for (let a in split(p.allowed_ips, /[,\s]+/)) {
                        let trimmed = trim(a);
                        if (trimmed) push(aips, trimmed);
                    }
                }
                cur.set('network', section_name, 'allowed_ips', aips);

                if (p.keepalive && +p.keepalive > 0) {
                    cur.set('network', section_name, 'persistent_keepalive', p.keepalive);
                }

                cur.set('network', section_name, 'route_allowed_ips', '1');
            }
        }

        cur.commit('network');
        service_reload('network');

        return { ok: true };
    },

    delete: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        /* Delete peer sections first */
        let to_delete = [];
        cur.foreach('network', 'wireguard_' + name, function(ps) {
            push(to_delete, ps['.name']);
        });
        for (let d in to_delete) {
            cur.delete('network', d);
        }

        /* Delete interface */
        cur.delete('network', name);
        cur.commit('network');

        service_reload('network');

        return { ok: true };
    },

    toggle: function(args) {
        let name = args.name;
        let enabled = args.enabled;
        let cur = uci_cursor();

        let existing = cur.get('network', name, 'proto');
        if (existing !== 'wireguard') return { error: 'Interface not found' };

        cur.set('network', name, 'disabled', (enabled === '1') ? '0' : '1');
        cur.commit('network');
        service_reload('network');

        return { ok: true };
    },
};

/* Helper to parse wg show byte values */
function parseWgBytes(val, unit) {
    let n = +val || 0;
    if (unit === 'KiB') return Math.floor(n * 1024);
    if (unit === 'MiB') return Math.floor(n * 1024 * 1024);
    if (unit === 'GiB') return Math.floor(n * 1024 * 1024 * 1024);
    return Math.floor(n);
}

/* ─────────────────────────────────────────────────────────────
   Shared tunnel helper — all three types use network UCI
   with minor differences in proto and fields.
   ───────────────────────────────────────────────────────────── */

function tunnel_list(proto_match, vpn_label) {
    let cur = uci_cursor();
    let instances = [];

    cur.foreach('network', 'interface', function(s) {
        if (s.proto !== proto_match)
            return;

        let name = s['.name'];
        let enabled = (s.disabled !== '1');

        let inst = {
            name: name,
            enabled: enabled ? '1' : '0',
            status: 'down',
            local_ip: s.peeraddr ? '' : (s.ipaddr || ''),
            remote_ip: s.peeraddr || '',
            tunnel_ip: '',
            mtu: s.mtu || '',
            ttl: s.ttl || '',
            rx_bytes: 0,
            tx_bytes: 0,
            uptime: 0,
        };

        /* Proto-specific fields */
        if (proto_match === 'gretap' || proto_match === 'gre') {
            inst.local_ip = s.ipaddr || '';
            inst.remote_ip = s.peeraddr || '';
            inst.gre_key = s.ikey || s.okey || '';
            inst.keepalive = s.keepalive || '';
            inst.tunnel_ip = s.tunnel_ip || '';
            inst.peer_tunnel_ip = s.peer_tunnel_ip || '';
        }

        if (proto_match === 'l2tpeth') {
            inst.local_ip = s.local_address || s.ipaddr || '';
            inst.remote_ip = s.peer_address || s.peeraddr || '';
            inst.tunnel_id = s.tunnel_id || '';
            inst.peer_tunnel_id = s.peer_tunnel_id || '';
            inst.session_id = s.session_id || '';
            inst.peer_session_id = s.peer_session_id || '';
            inst.encap = s.encap || 'udp';
            inst.local_port = s.local_port || '5000';
            inst.remote_port = s.peer_port || '5000';
            inst.bridge = s.bridge || '';
        }

        /* EoIP uses gretap with a key as tunnel_id */
        if (s._eoip === '1' || s.eoip === '1') {
            inst.tunnel_id = s.ikey || s.okey || '';
            inst.bridge = s.bridge || '';
            inst.macaddr = s.macaddr || '';
            inst.keepalive = s.keepalive || '';
        }

        /* Runtime status */
        if (enabled) {
            let sj = exec('ubus call network.interface.' + name + ' status 2>/dev/null');
            if (sj) {
                let st = json(sj);
                if (st) {
                    inst.status = st.up ? 'up' : 'down';
                    inst.uptime = st.uptime || 0;

                    if (st.l3_device || st.device) {
                        let dev = st.l3_device || st.device;
                        let rx = trim(exec('cat /sys/class/net/' + dev + '/statistics/rx_bytes 2>/dev/null'));
                        let tx = trim(exec('cat /sys/class/net/' + dev + '/statistics/tx_bytes 2>/dev/null'));
                        inst.rx_bytes = +rx || 0;
                        inst.tx_bytes = +tx || 0;
                    }

                    if (st['ipv4-address'] && length(st['ipv4-address']) > 0) {
                        inst.tunnel_ip = st['ipv4-address'][0].address || '';
                        if (st['ipv4-address'][0].mask)
                            inst.tunnel_ip += '/' + st['ipv4-address'][0].mask;
                    }
                }
            }
        }

        push(instances, inst);
    });

    return { instances: instances };
}

function tunnel_get(proto_match, args) {
    let name = args.name;
    let cur = uci_cursor();
    let s = cur.get_all('network', name);
    if (!s) return { error: 'Not found' };

    let result = {
        name: name,
        enabled: (s.disabled !== '1') ? '1' : '0',
        mtu: s.mtu || '',
        ttl: s.ttl || '',
    };

    if (proto_match === 'gretap' || proto_match === 'gre') {
        result.local_ip = s.ipaddr || '';
        result.remote_ip = s.peeraddr || '';
        result.tunnel_ip = s.tunnel_ip || '';
        result.peer_tunnel_ip = s.peer_tunnel_ip || '';
        result.gre_key = s.ikey || s.okey || '';
        result.keepalive = s.keepalive || '';
    } else if (proto_match === 'l2tpeth') {
        result.local_ip = s.local_address || '';
        result.remote_ip = s.peer_address || '';
        result.tunnel_id = s.tunnel_id || '';
        result.peer_tunnel_id = s.peer_tunnel_id || '';
        result.session_id = s.session_id || '';
        result.peer_session_id = s.peer_session_id || '';
        result.encap = s.encap || 'udp';
        result.local_port = s.local_port || '5000';
        result.remote_port = s.peer_port || '5000';
        result.bridge = s.bridge || '';
    }

    /* EoIP extras */
    if (s._eoip === '1' || s.eoip === '1') {
        result.tunnel_id = s.ikey || s.okey || '';
        result.bridge = s.bridge || '';
        result.macaddr = s.macaddr || '';
        result.keepalive = s.keepalive || '';
    }

    return result;
}

function tunnel_add(proto_val, args, extra_fn) {
    let name = args.name;
    let cur = uci_cursor();

    cur.set('network', name, 'interface');
    cur.set('network', name, 'proto', proto_val);
    cur.set('network', name, 'disabled', '0');

    if (extra_fn) extra_fn(cur, name);

    cur.commit('network');
    service_reload('network');
    return { ok: true };
}

function tunnel_set(proto_val, args, field_fn) {
    let name = args.name;
    let cfg = args.config;
    let cur = uci_cursor();

    let existing = cur.get('network', name, 'proto');
    if (!existing) {
        cur.set('network', name, 'interface');
        cur.set('network', name, 'proto', proto_val);
    }

    cur.set('network', name, 'disabled', (cfg.enabled === '0') ? '1' : '0');

    if (cfg.mtu) cur.set('network', name, 'mtu', cfg.mtu);
    else cur.delete('network', name, 'mtu');

    if (cfg.ttl) cur.set('network', name, 'ttl', cfg.ttl);

    if (field_fn) field_fn(cur, name, cfg);

    cur.commit('network');
    service_reload('network');
    return { ok: true };
}

function tunnel_delete(args) {
    let name = args.name;
    let cur = uci_cursor();
    cur.delete('network', name);
    cur.commit('network');
    service_reload('network');
    return { ok: true };
}

function tunnel_toggle(args) {
    let name = args.name;
    let enabled = args.enabled;
    let cur = uci_cursor();

    let existing = cur.get('network', name, 'proto');
    if (!existing) return { error: 'Not found' };

    cur.set('network', name, 'disabled', (enabled === '1') ? '0' : '1');
    cur.commit('network');
    service_reload('network');
    return { ok: true };
}


/* ── GRE handler ───────────────────────────────────────────── */

let gre_handler = {
    list: function() { return tunnel_list('gretap', 'GRE'); },
    get: function(args) { return tunnel_get('gretap', args); },
    add: function(args) {
        return tunnel_add('gretap', args, function(cur, name) {
            cur.set('network', name, 'ipaddr', '0.0.0.0');
            cur.set('network', name, 'peeraddr', '');
        });
    },
    set: function(args) {
        return tunnel_set('gretap', args, function(cur, name, cfg) {
            cur.set('network', name, 'ipaddr', cfg.local_ip || '');
            cur.set('network', name, 'peeraddr', cfg.remote_ip || '');

            if (cfg.tunnel_ip) cur.set('network', name, 'tunnel_ip', cfg.tunnel_ip);
            if (cfg.peer_tunnel_ip) cur.set('network', name, 'peer_tunnel_ip', cfg.peer_tunnel_ip);

            if (cfg.gre_key) {
                cur.set('network', name, 'ikey', cfg.gre_key);
                cur.set('network', name, 'okey', cfg.gre_key);
            } else {
                cur.delete('network', name, 'ikey');
                cur.delete('network', name, 'okey');
            }

            if (cfg.keepalive) cur.set('network', name, 'keepalive', cfg.keepalive);
        });
    },
    delete: tunnel_delete,
    toggle: tunnel_toggle,
};


/* ── L2TPv3 handler ────────────────────────────────────────── */

let l2tpv3_handler = {
    list: function() { return tunnel_list('l2tpeth', 'L2TPv3'); },
    get: function(args) { return tunnel_get('l2tpeth', args); },
    add: function(args) {
        return tunnel_add('l2tpeth', args, function(cur, name) {
            cur.set('network', name, 'local_address', '');
            cur.set('network', name, 'peer_address', '');
            cur.set('network', name, 'tunnel_id', '');
            cur.set('network', name, 'peer_tunnel_id', '');
            cur.set('network', name, 'encap', 'udp');
        });
    },
    set: function(args) {
        return tunnel_set('l2tpeth', args, function(cur, name, cfg) {
            cur.set('network', name, 'local_address', cfg.local_ip || '');
            cur.set('network', name, 'peer_address', cfg.remote_ip || '');
            cur.set('network', name, 'tunnel_id', cfg.tunnel_id || '');
            cur.set('network', name, 'peer_tunnel_id', cfg.peer_tunnel_id || '');
            cur.set('network', name, 'session_id', cfg.session_id || '');
            cur.set('network', name, 'peer_session_id', cfg.peer_session_id || '');
            cur.set('network', name, 'encap', cfg.encap || 'udp');

            if (cfg.encap !== 'ip') {
                cur.set('network', name, 'local_port', cfg.local_port || '5000');
                cur.set('network', name, 'peer_port', cfg.remote_port || '5000');
            }

            if (cfg.bridge) {
                /* TODO: add interface to bridge */
            }
        });
    },
    delete: tunnel_delete,
    toggle: tunnel_toggle,
};


/* ── EoIP handler (uses gretap with key + eoip flag) ───────── */

let eoip_handler = {
    list: function() {
        /* EoIP uses gretap but with an _eoip marker */
        let cur = uci_cursor();
        let instances = [];

        cur.foreach('network', 'interface', function(s) {
            if (s.proto !== 'gretap' || s._eoip !== '1')
                return;

            let name = s['.name'];
            let enabled = (s.disabled !== '1');

            let inst = {
                name: name,
                enabled: enabled ? '1' : '0',
                status: 'down',
                local_ip: s.ipaddr || '',
                remote_ip: s.peeraddr || '',
                tunnel_id: s.ikey || s.okey || '',
                bridge: s.bridge || '',
                mtu: s.mtu || '',
                macaddr: s.macaddr || '',
                keepalive: s.keepalive || '',
                rx_bytes: 0,
                tx_bytes: 0,
                uptime: 0,
            };

            if (enabled) {
                let sj = exec('ubus call network.interface.' + name + ' status 2>/dev/null');
                if (sj) {
                    let st = json(sj);
                    if (st) {
                        inst.status = st.up ? 'up' : 'down';
                        inst.uptime = st.uptime || 0;
                        if (st.l3_device || st.device) {
                            let dev = st.l3_device || st.device;
                            inst.rx_bytes = +(trim(exec('cat /sys/class/net/' + dev + '/statistics/rx_bytes 2>/dev/null'))) || 0;
                            inst.tx_bytes = +(trim(exec('cat /sys/class/net/' + dev + '/statistics/tx_bytes 2>/dev/null'))) || 0;
                        }
                    }
                }
            }

            push(instances, inst);
        });

        return { instances: instances };
    },

    get: function(args) {
        let name = args.name;
        let cur = uci_cursor();
        let s = cur.get_all('network', name);
        if (!s) return { error: 'Not found' };

        return {
            name: name,
            enabled: (s.disabled !== '1') ? '1' : '0',
            local_ip: s.ipaddr || '',
            remote_ip: s.peeraddr || '',
            tunnel_id: s.ikey || s.okey || '',
            bridge: s.bridge || '',
            mtu: s.mtu || '',
            macaddr: s.macaddr || '',
            keepalive: s.keepalive || '',
        };
    },

    add: function(args) {
        return tunnel_add('gretap', args, function(cur, name) {
            cur.set('network', name, '_eoip', '1');
            cur.set('network', name, 'ipaddr', '0.0.0.0');
            cur.set('network', name, 'peeraddr', '');
        });
    },

    set: function(args) {
        let name = args.name;
        let cfg = args.config;
        let cur = uci_cursor();

        let existing = cur.get('network', name, 'proto');
        if (!existing) {
            cur.set('network', name, 'interface');
            cur.set('network', name, 'proto', 'gretap');
        }
        cur.set('network', name, '_eoip', '1');
        cur.set('network', name, 'disabled', (cfg.enabled === '0') ? '1' : '0');
        cur.set('network', name, 'ipaddr', cfg.local_ip || '');
        cur.set('network', name, 'peeraddr', cfg.remote_ip || '');

        /* Tunnel ID → GRE key */
        if (cfg.tunnel_id) {
            cur.set('network', name, 'ikey', cfg.tunnel_id);
            cur.set('network', name, 'okey', cfg.tunnel_id);
        }

        if (cfg.mtu) cur.set('network', name, 'mtu', cfg.mtu);
        if (cfg.macaddr) cur.set('network', name, 'macaddr', cfg.macaddr);
        if (cfg.keepalive) cur.set('network', name, 'keepalive', cfg.keepalive);

        cur.commit('network');
        service_reload('network');
        return { ok: true };
    },

    delete: tunnel_delete,
    toggle: tunnel_toggle,
};

/* ── IPsec handler (strongswan) ─────────────────────────────── */
/* Add to bwr.vpn.uc. Then: ipsec: ipsec_handler, in handlers map */

let ipsec_handler = {
    list: function() {
        let cur = uci_cursor();
        let instances = [];

        cur.foreach('ipsec', 'remote', function(s) {
            let name = s['.name'];
            let enabled = (s.enabled !== '0');

            let inst = {
                name: name,
                enabled: enabled ? '1' : '0',
                status: 'disconnected',
                type: s.mode || 'tunnel',
                ike_version: s.ike_version || 'ikev2',
                remote_host: s.gateway || '',
                local_subnet: '',
                remote_subnet: '',
                local_id: s.local_id || '',
                remote_id: s.remote_id || '',
                auth_method: s.authentication_method || 'psk',
                active_clients: '',
                rx_bytes: 0,
                tx_bytes: 0,
                uptime: 0,
                log_count: 0,
            };

            /* Get child SA subnets */
            cur.foreach('ipsec', 'child', function(ch) {
                if (ch.remote !== name) return;
                if (ch.local_ts) inst.local_subnet = type(ch.local_ts) === 'array' ? join(', ', ch.local_ts) : ch.local_ts;
                if (ch.remote_ts) inst.remote_subnet = type(ch.remote_ts) === 'array' ? join(', ', ch.remote_ts) : ch.remote_ts;
            });

            /* Parse ipsec statusall for runtime info */
            if (enabled) {
                let out = exec('ipsec statusall 2>/dev/null');
                if (out && index(out, name) >= 0) {
                    if (index(out, 'ESTABLISHED') >= 0 || index(out, 'INSTALLED') >= 0) {
                        inst.status = 'connected';
                    }
                    let up_m = match(out, /ESTABLISHED/);
                    if (up_m) inst.uptime = +up_m[1] || 0;
                }
                let lc = trim(exec("logread 2>/dev/null | grep -ci ipsec || echo 0"));
                inst.log_count = +lc || 0;
            }

            push(instances, inst);
        });

        return { instances: instances };
    },

    get: function(args) {
        let name = args.name;
        let cur = uci_cursor();
        let s = cur.get_all('ipsec', name);
        if (!s) return { error: 'Not found' };

        let result = {
            name: name,
            enabled: (s.enabled !== '0') ? '1' : '0',
            type: s.mode || 'tunnel',
            ike_version: s.ike_version || 'ikev2',
            remote_host: s.gateway || '',
            local_id: s.local_id || '',
            remote_id: s.remote_id || '',
            auth_method: s.authentication_method || 'psk',
            psk: s.pre_shared_key || '',
            cert_file: s.cert_file || '',
            key_file: s.key_file || '',
            ca_file: s.ca_file || '',
            dpd_action: s.dpd_action || 'restart',
            dpd_delay: s.dpd_delay || '30',
            start_action: s.start_action || 'start',
            local_subnet: '',
            remote_subnet: '',
            ike_encryption: 'aes256',
            ike_hash: 'sha256',
            ike_dh_group: 'modp2048',
            ike_lifetime: s.ike_lifetime || '28800',
            esp_encryption: 'aes256',
            esp_hash: 'sha256',
            esp_pfs: '',
            esp_lifetime: '3600',
        };

        /* Parse proposals */
        if (s.crypto_proposal) {
            let prop_name = type(s.crypto_proposal) === 'array' ? s.crypto_proposal[0] : s.crypto_proposal;
            let prop = cur.get_all('ipsec', prop_name);
            if (prop) {
                result.ike_encryption = type(prop.encryption_algorithm) === 'array' ? prop.encryption_algorithm[0] : (prop.encryption_algorithm || 'aes256');
                result.ike_hash = type(prop.hash_algorithm) === 'array' ? prop.hash_algorithm[0] : (prop.hash_algorithm || 'sha256');
                result.ike_dh_group = type(prop.dh_group) === 'array' ? prop.dh_group[0] : (prop.dh_group || 'modp2048');
            }
        }

        /* Child SA */
        cur.foreach('ipsec', 'child', function(ch) {
            if (ch.remote !== name) return;
            result.local_subnet = type(ch.local_ts) === 'array' ? join(', ', ch.local_ts) : (ch.local_ts || '');
            result.remote_subnet = type(ch.remote_ts) === 'array' ? join(', ', ch.remote_ts) : (ch.remote_ts || '');
            if (ch.esp_proposal) {
                let ep_name = type(ch.esp_proposal) === 'array' ? ch.esp_proposal[0] : ch.esp_proposal;
                let ep = cur.get_all('ipsec', ep_name);
                if (ep) {
                    result.esp_encryption = type(ep.encryption_algorithm) === 'array' ? ep.encryption_algorithm[0] : (ep.encryption_algorithm || 'aes256');
                    result.esp_hash = type(ep.hash_algorithm) === 'array' ? ep.hash_algorithm[0] : (ep.hash_algorithm || 'sha256');
                    result.esp_pfs = type(ep.dh_group) === 'array' ? ep.dh_group[0] : (ep.dh_group || '');
                }
            }
            result.esp_lifetime = ch.lifetime || '3600';
        });

        return result;
    },

    add: function(args) {
        let name = args.name;
        let cur = uci_cursor();

        /* IKE proposal */
        let ike_prop = name + '_ike';
        cur.set('ipsec', ike_prop, 'crypto_proposal');
        cur.set('ipsec', ike_prop, 'encryption_algorithm', ['aes256']);
        cur.set('ipsec', ike_prop, 'hash_algorithm', ['sha256']);
        cur.set('ipsec', ike_prop, 'dh_group', ['modp2048']);

        /* ESP proposal */
        let esp_prop = name + '_esp';
        cur.set('ipsec', esp_prop, 'crypto_proposal');
        cur.set('ipsec', esp_prop, 'encryption_algorithm', ['aes256']);
        cur.set('ipsec', esp_prop, 'hash_algorithm', ['sha256']);

        /* Remote (connection) */
        cur.set('ipsec', name, 'remote');
        cur.set('ipsec', name, 'enabled', '1');
        cur.set('ipsec', name, 'gateway', '');
        cur.set('ipsec', name, 'authentication_method', 'psk');
        cur.set('ipsec', name, 'pre_shared_key', '');
        cur.set('ipsec', name, 'ike_version', '2');
        cur.set('ipsec', name, 'crypto_proposal', [ike_prop]);

        /* Child SA */
        let child_name = name + '_child';
        cur.set('ipsec', child_name, 'child');
        cur.set('ipsec', child_name, 'remote', name);
        cur.set('ipsec', child_name, 'local_ts', ['']);
        cur.set('ipsec', child_name, 'remote_ts', ['']);
        cur.set('ipsec', child_name, 'esp_proposal', [esp_prop]);
        cur.set('ipsec', child_name, 'start_action', 'start');

        cur.commit('ipsec');
        service_restart('ipsec');
        return { ok: true };
    },

    set: function(args) {
        let name = args.name;
        let cfg = args.config;
        let cur = uci_cursor();

        /* Update remote */
        cur.set('ipsec', name, 'enabled', (cfg.enabled === '0') ? '0' : '1');
        cur.set('ipsec', name, 'gateway', cfg.remote_host || '');
        cur.set('ipsec', name, 'mode', cfg.type || 'tunnel');
        cur.set('ipsec', name, 'ike_version', cfg.ike_version === 'ikev1' ? '1' : '2');
        cur.set('ipsec', name, 'authentication_method', cfg.auth_method || 'psk');

        if (cfg.local_id) cur.set('ipsec', name, 'local_id', cfg.local_id);
        if (cfg.remote_id) cur.set('ipsec', name, 'remote_id', cfg.remote_id);

        if (cfg.auth_method === 'psk') {
            cur.set('ipsec', name, 'pre_shared_key', cfg.psk || '');
        }

        cur.set('ipsec', name, 'dpd_action', cfg.dpd_action || 'restart');
        cur.set('ipsec', name, 'dpd_delay', cfg.dpd_delay || '30');

        /* Update IKE proposal */
        let ike_prop = name + '_ike';
        cur.set('ipsec', ike_prop, 'encryption_algorithm', [cfg.ike_encryption || 'aes256']);
        cur.set('ipsec', ike_prop, 'hash_algorithm', [cfg.ike_hash || 'sha256']);
        cur.set('ipsec', ike_prop, 'dh_group', [cfg.ike_dh_group || 'modp2048']);

        /* Update ESP proposal */
        let esp_prop = name + '_esp';
        cur.set('ipsec', esp_prop, 'encryption_algorithm', [cfg.esp_encryption || 'aes256']);
        cur.set('ipsec', esp_prop, 'hash_algorithm', [cfg.esp_hash || 'sha256']);
        if (cfg.esp_pfs) {
            cur.set('ipsec', esp_prop, 'dh_group', [cfg.esp_pfs]);
        } else {
            cur.delete('ipsec', esp_prop, 'dh_group');
        }

        /* Update child SA */
        let child_name = name + '_child';
        let existing_child = cur.get('ipsec', child_name);
        if (!existing_child) {
            cur.set('ipsec', child_name, 'child');
            cur.set('ipsec', child_name, 'remote', name);
            cur.set('ipsec', child_name, 'esp_proposal', [esp_prop]);
        }
        let local_ts = split(cfg.local_subnet || '', /[,\s]+/);
        let remote_ts = split(cfg.remote_subnet || '', /[,\s]+/);
        cur.set('ipsec', child_name, 'local_ts', filter(local_ts, (v) => trim(v) !== ''));
        cur.set('ipsec', child_name, 'remote_ts', filter(remote_ts, (v) => trim(v) !== ''));
        cur.set('ipsec', child_name, 'lifetime', cfg.esp_lifetime || '3600');
        cur.set('ipsec', child_name, 'start_action', cfg.start_action || 'start');

        cur.commit('ipsec');
        service_restart('ipsec');
        return { ok: true };
    },

    delete: function(args) {
        let name = args.name;
        let cur = uci_cursor();
        cur.delete('ipsec', name);
        cur.delete('ipsec', name + '_ike');
        cur.delete('ipsec', name + '_esp');
        cur.delete('ipsec', name + '_child');
        cur.commit('ipsec');
        service_restart('ipsec');
        return { ok: true };
    },

    toggle: function(args) {
        let name = args.name;
        let cur = uci_cursor();
        cur.set('ipsec', name, 'enabled', (args.enabled === '1') ? '1' : '0');
        cur.commit('ipsec');
        service_restart('ipsec');
        return { ok: true };
    },
};


/* ── ZeroTier handler ──────────────────────────────────────── */
/* Uses zerotier UCI config + zerotier-cli for runtime status */

let zerotier_handler = {
    list: function() {
        let networks = [];
        let node = { id: '', online: false, version: '' };

        /* Node info */
        let info_json = exec('zerotier-cli -j info 2>/dev/null');
        if (info_json) {
            let info = json(info_json);
            if (info) {
                node.id = info.address || '';
                node.online = (info.online === true);
                node.version = info.version || '';
            }
        }

        /* List networks */
        let nets_json = exec('zerotier-cli -j listnetworks 2>/dev/null');
        if (nets_json) {
            let nets = json(nets_json);
            if (type(nets) === 'array') {
                for (let n in nets) {
                    push(networks, {
                        id: n.id || n.nwid || '',
                        name: n.name || '',
                        status: n.status || 'disconnected',
                        type: n.type || '',
                        assigned_ips: n.assignedAddresses || [],
                        bridge: n.bridge || false,
                        device: n.portDeviceName || '',
                        mac: n.mac || '',
                    });
                }
            }
        }

        /* Fallback: read from UCI if CLI not available */
        if (length(networks) === 0) {
            let cur = uci_cursor();
            let join_list = cur.get('zerotier', 'sample_config', 'join') || [];
            if (type(join_list) !== 'array') join_list = [join_list];
            for (let nid in join_list) {
                if (nid) push(networks, { id: nid, name: '', status: 'disconnected', assigned_ips: [] });
            }
        }

        return { networks: networks, node: node };
    },

    get: function(args) { return {}; },

    add: function(args) {
        let nid = args.name;
        /* Join via CLI */
        exec('zerotier-cli join ' + nid + ' 2>/dev/null');

        /* Also add to UCI for persistence */
        let cur = uci_cursor();
        let join_list = cur.get('zerotier', 'sample_config', 'join') || [];
        if (type(join_list) !== 'array') join_list = join_list ? [join_list] : [];
        if (index(join_list, nid) < 0) {
            push(join_list, nid);
            cur.set('zerotier', 'sample_config', 'join', join_list);
            cur.commit('zerotier');
        }
        return { ok: true };
    },

    set: function(args) { return { ok: true }; },

    delete: function(args) {
        let nid = args.name;
        exec('zerotier-cli leave ' + nid + ' 2>/dev/null');

        let cur = uci_cursor();
        let join_list = cur.get('zerotier', 'sample_config', 'join') || [];
        if (type(join_list) !== 'array') join_list = join_list ? [join_list] : [];
        join_list = filter(join_list, (v) => v !== nid);
        cur.set('zerotier', 'sample_config', 'join', join_list);
        cur.commit('zerotier');
        return { ok: true };
    },

    toggle: function(args) {
        if (args.name === '_service') {
            if (args.enabled === '1') {
                exec('/etc/init.d/zerotier start 2>/dev/null');
                exec('/etc/init.d/zerotier enable 2>/dev/null');
            } else {
                exec('/etc/init.d/zerotier stop 2>/dev/null');
                exec('/etc/init.d/zerotier disable 2>/dev/null');
            }
            return { ok: true };
        }
        return { error: 'Not supported' };
    },
};


/* ── FRP handler ───────────────────────────────────────────── */
/* FRP is cloud-controlled. Config in /etc/config/frp,
   runtime via frpc process check. */

let frp_handler = {
    list: function() {
        let cur = uci_cursor();
        let config = {
            enabled: '0',
            server_addr: '',
            server_port: '7000',
            token: '',
            status: 'disconnected',
        };

        let s = cur.get_all('frp', 'config');
        if (s) {
            config.enabled = (s.enabled === '1') ? '1' : '0';
            config.server_addr = s.server_addr || '';
            config.server_port = s.server_port || '7000';
            config.token = s.token || '';
        }

        /* Check if frpc is running */
        let pid = trim(exec('pgrep -f frpc 2>/dev/null'));
        if (pid) config.status = 'connected';

        /* Read active tunnels from frpc status or config */
        let tunnels = [];
        cur.foreach('frp', 'tunnel', function(t) {
            push(tunnels, {
                name: t.name || t['.name'] || '',
                type: t.type || 'tcp',
                local_port: t.local_port || '',
                remote_port: t.remote_port || '',
                server_addr: config.server_addr,
                status: pid ? 'connected' : 'disconnected',
                source: t.source || 'cloud',
            });
        });

        return { tunnels: tunnels, config: config };
    },

    get: function(args) { return {}; },
    add: function(args) { return { ok: true }; },

    set: function(args) {
        if (args.name === '_config') {
            let cfg = args.config;
            let cur = uci_cursor();
            let existing = cur.get('frp', 'config');
            if (!existing) cur.set('frp', 'config', 'frp');

            if (cfg.server_addr) cur.set('frp', 'config', 'server_addr', cfg.server_addr);
            if (cfg.server_port) cur.set('frp', 'config', 'server_port', cfg.server_port);
            if (cfg.token !== undefined) cur.set('frp', 'config', 'token', cfg.token);

            cur.commit('frp');
            /* Restart if running */
            let pid = trim(exec('pgrep -f frpc 2>/dev/null'));
            if (pid) exec('/etc/init.d/frpc restart 2>/dev/null');
            return { ok: true };
        }
        return { error: 'Not supported' };
    },

    delete: function(args) { return { ok: true }; },

    toggle: function(args) {
        if (args.name === '_service') {
            if (args.enabled === '1') {
                exec('/etc/init.d/frpc start 2>/dev/null');
                exec('/etc/init.d/frpc enable 2>/dev/null');
            } else {
                exec('/etc/init.d/frpc stop 2>/dev/null');
                exec('/etc/init.d/frpc disable 2>/dev/null');
            }
            return { ok: true };
        }
        return { error: 'Not supported' };
    },
};


/* ── Dispatcher ────────────────────────────────────────── */

let handlers = {
    l2tp: l2tp,
    openvpn: openvpn,
    wireguard: wireguard,
    gre: gre_handler,
    l2tpv3: l2tpv3_handler,
    eoip: eoip_handler,
    ipsec: ipsec_handler,
    zerotier: zerotier_handler,
    frp: frp_handler,
    /* Additional handlers will be added as pages are built:
    ipsec: ipsec,
    openvpn: openvpn,
    wireguard: wireguard,
    gre: gre,
    l2tpv3: l2tpv3,
    eoip: eoip,
    zerotier: zerotier,
    frp: frp,
    */
};

function dispatch(method, args) {
    let vpn_type = args.vpn_type;
    if (!vpn_type || !handlers[vpn_type]) {
        return { error: 'Unknown vpn_type: ' + (vpn_type || '(empty)') };
    }
    let handler = handlers[vpn_type];
    if (!handler[method]) {
        return { error: 'Unknown method: ' + method + ' for vpn_type: ' + vpn_type };
    }
    return handler[method](args);
}

/* ── ubus registration ─────────────────────────────────── */

return {
    list: {
        args: { vpn_type: '' },
        call: function(req) {
            return dispatch('list', req.args);
        }
    },
    get: {
        args: { vpn_type: '', name: '' },
        call: function(req) {
            return dispatch('get', req.args);
        }
    },
    add: {
        args: { vpn_type: '', name: '', mode: '' },
        call: function(req) {
            return dispatch('add', req.args);
        }
    },
    set: {
        args: { vpn_type: '', name: '', config: {} },
        call: function(req) {
            return dispatch('set', req.args);
        }
    },
    delete: {
        args: { vpn_type: '', name: '' },
        call: function(req) {
            return dispatch('delete', req.args);
        }
    },
    toggle: {
        args: { vpn_type: '', name: '', enabled: '' },
        call: function(req) {
            return dispatch('toggle', req.args);
        }
    },
    wg_genkeys: {
        args: {},
        call: function(req) {
            let priv = trim(exec('wg genkey 2>/dev/null'));
            let pub = '';
            if (priv) {
                pub = trim(exec("echo '" + priv + "' | wg pubkey 2>/dev/null"));
            }
            return { private_key: priv, public_key: pub };
        }
    },
};
