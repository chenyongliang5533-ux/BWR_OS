/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Serial Port API Module (bwr.serial.uc)
   
   Provides:
     bwr.serial.get_config  { port: "rs232"|"rs485" } → config object
     bwr.serial.set_config  { port, data }            → { status: "ok" }
     bwr.serial.get_status  { port: "rs232"|"rs485" } → { status: "disabled"|... }
     bwr.serial.send        { port, data, line_ending } → { response: "..." }
   
   Hardware mapping:
     RS232: /dev/ttyS0 (UART0) via SP3232 level shifter
     RS485: /dev/ttyS1 (UART1) via SP3494 transceiver, RE/DE on GPIO
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const PORTS = {
    rs232: { device: '/dev/ttyS0', name: 'RS232' },
    rs485: { device: '/dev/ttyS1', name: 'RS485' },
};

const VALID_MODES_RS232 = ['disabled', 'debug', 'application', 'oam'];
const VALID_MODES_RS485 = ['disabled', 'application'];
const VALID_BAUD = ['9600', '19200', '38400', '57600', '115200'];
const VALID_DATABITS = ['7', '8'];
const VALID_PARITY = ['none', 'odd', 'even'];
const VALID_STOPBITS = ['1', '2'];

/* ── Helper: read a file ─────────────────────────────────────── */
function read_file(path) {
    let fh = fs.open(path, 'r');
    if (!fh) return null;
    let data = fh.read('all');
    fh.close();
    return data ? trim(data) : null;
}

/* ── Determine port runtime status ───────────────────────────── */
function get_port_status(port) {
    let cursor = uci.cursor();
    let mode = cursor.get('bwr', port, 'mode') || 'disabled';

    if (mode == 'disabled')
        return 'disabled';

    let dev = PORTS[port].device;

    if (mode == 'debug') {
        /* Check if a console/getty process is using the port */
        let result = system('fuser ' + dev + ' 2>/dev/null');
        /* fuser returns 0 if process found */
        return (result == 0) ? 'debug-running' : 'debug-idle';
    }

    if (mode == 'application') {
        let result = system('fuser ' + dev + ' 2>/dev/null');
        return (result == 0) ? 'app-running' : 'app-idle';
    }

    if (mode == 'oam')
        return 'oam';

    return 'disabled';
}

/* ── Build stty flags from config ────────────────────────────── */
function build_stty_flags(config) {
    let baud = config.baudrate || '115200';
    let dbits = config.databits || '8';
    let par = config.parity || 'none';
    let sbits = config.stopbits || '1';

    let flags = baud + ' raw -echo';

    /* Data bits */
    if (dbits == '7')
        flags += ' cs7';
    else
        flags += ' cs8';

    /* Parity */
    if (par == 'odd')
        flags += ' parenb parodd';
    else if (par == 'even')
        flags += ' parenb -parodd';
    else
        flags += ' -parenb';

    /* Stop bits */
    if (sbits == '2')
        flags += ' cstopb';
    else
        flags += ' -cstopb';

    return flags;
}

/* ── Apply serial config to hardware ─────────────────────────── */
function apply_serial_config(port) {
    let cursor = uci.cursor();
    let mode = cursor.get('bwr', port, 'mode') || 'disabled';
    let dev = PORTS[port].device;

    if (mode == 'disabled') {
        /* Kill any process using the port */
        system('fuser -k ' + dev + ' 2>/dev/null');
        return;
    }

    /* Read full config */
    let config = {
        baudrate: cursor.get('bwr', port, 'baudrate') || '115200',
        databits: cursor.get('bwr', port, 'databits') || '8',
        parity:   cursor.get('bwr', port, 'parity')   || 'none',
        stopbits: cursor.get('bwr', port, 'stopbits')  || '1',
    };

    /* Apply stty settings */
    let flags = build_stty_flags(config);
    system('stty -F ' + dev + ' ' + flags);

    if (mode == 'debug') {
        /* Restart getty/console on this port */
        /* For OpenWRT, this is typically handled by /etc/inittab */
        /* We just ensure stty is set correctly */
    }
}

/* ── RPC method table ────────────────────────────────────────── */
return {
    get_config: {
        args: { port: 'rs232' },
        call: function(req) {
            let port = req.args.port;
            if (!PORTS[port])
                return { status: 'error', message: 'invalid port' };

            let cursor = uci.cursor();
            return {
                mode:     cursor.get('bwr', port, 'mode')     || 'disabled',
                baudrate: cursor.get('bwr', port, 'baudrate') || '115200',
                databits: cursor.get('bwr', port, 'databits') || '8',
                parity:   cursor.get('bwr', port, 'parity')   || 'none',
                stopbits: cursor.get('bwr', port, 'stopbits') || '1',
            };
        }
    },

    set_config: {
        args: { port: 'rs232', data: {} },
        call: function(req) {
            let port = req.args.port;
            let data = req.args.data;

            if (!PORTS[port])
                return { status: 'error', message: 'invalid port' };

            /* Validate mode */
            let valid_modes = (port == 'rs232') ? VALID_MODES_RS232 : VALID_MODES_RS485;
            if (data.mode && index(valid_modes, data.mode) < 0)
                return { status: 'error', message: 'invalid mode for ' + port };

            if (data.baudrate && index(VALID_BAUD, data.baudrate) < 0)
                return { status: 'error', message: 'invalid baudrate' };

            if (data.databits && index(VALID_DATABITS, data.databits) < 0)
                return { status: 'error', message: 'invalid databits' };

            if (data.parity && index(VALID_PARITY, data.parity) < 0)
                return { status: 'error', message: 'invalid parity' };

            if (data.stopbits && index(VALID_STOPBITS, data.stopbits) < 0)
                return { status: 'error', message: 'invalid stopbits' };

            /* Write UCI */
            let cursor = uci.cursor();
            for (let key in data) {
                cursor.set('bwr', port, key, data[key]);
            }
            cursor.commit('bwr');

            /* Apply to hardware */
            apply_serial_config(port);

            return { status: 'ok' };
        }
    },

    get_status: {
        args: { port: 'rs232' },
        call: function(req) {
            let port = req.args.port;
            if (!PORTS[port])
                return { status: 'error', message: 'invalid port' };

            return {
                port:   port,
                device: PORTS[port].device,
                status: get_port_status(port),
            };
        }
    },

    send: {
        args: { port: 'rs232', data: '', line_ending: 'crlf' },
        call: function(req) {
            let port = req.args.port;
            let data = req.args.data;
            let le = req.args.line_ending || 'crlf';

            if (!PORTS[port])
                return { status: 'error', message: 'invalid port' };

            /* Only allow send in O&M mode (RS232) */
            let cursor = uci.cursor();
            let mode = cursor.get('bwr', port, 'mode') || 'disabled';
            if (mode != 'oam')
                return { status: 'error', message: 'port not in O&M mode' };

            let dev = PORTS[port].device;

            /* Build line ending */
            let ending = '';
            if (le == 'crlf') ending = '\\r\\n';
            else if (le == 'cr') ending = '\\r';
            else if (le == 'lf') ending = '\\n';

            /* Send data and capture response
               Pattern: same as bwr-modem — start cat before echo */
            let tmpfile = '/tmp/bwr-serial-' + port + '.tmp';

            /* Use printf for the line ending and cat with timeout for response */
            let cmd = 'cat ' + dev + ' > ' + tmpfile + ' &'
                + ' CATPID=$!;'
                + ' printf "%s' + ending + '" "' + data + '" > ' + dev + ';'
                + ' sleep 1;'
                + ' kill $CATPID 2>/dev/null;'
                + ' wait $CATPID 2>/dev/null';

            system(cmd);

            let response = read_file(tmpfile);
            system('rm -f ' + tmpfile);

            return {
                status: 'ok',
                response: response || '',
            };
        }
    },
};
