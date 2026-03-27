/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Digital I/O API Module (bwr.io.uc)
   
   Provides:
     bwr.io.get_status { port: "di"|"do" }  → { value: 0|1 }
     bwr.io.set_do     { value: 0|1 }       → { status: "ok" }
     bwr.io.get_config { port: "di"|"do" }   → { protocol, address, port }
     bwr.io.set_config { port, data }        → { status: "ok" }
   
   GPIO mapping (verify with /sys/kernel/debug/gpio on actual hardware):
     DI: I2S_SDI  → GPIO pin, sysfs via /sys/class/gpio/
     DO: I2S_WS   → GPIO pin, sysfs via /sys/class/gpio/
   
   NOTE: GPIO numbers MUST be verified on the actual BWR352 board.
         The values below are placeholders from schematic analysis.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ── GPIO sysfs numbers (VERIFY ON HARDWARE) ─────────────────── */
const DI_GPIO = 515;   /* I2S_SDI — GPIO3 + sysfs offset 512 */
const DO_GPIO = 516;   /* I2S_WS  — GPIO4 + sysfs offset 512 */

const GPIO_BASE = '/sys/class/gpio';

/* ── Helper: read a file, return trimmed content or null ─────── */
function read_file(path) {
    let fh = fs.open(path, 'r');
    if (!fh) return null;
    let data = fh.read('all');
    fh.close();
    return data ? trim(data) : null;
}

/* ── Helper: write a string to a file ────────────────────────── */
function write_file(path, data) {
    let fh = fs.open(path, 'w');
    if (!fh) return false;
    fh.write(data);
    fh.close();
    return true;
}

/* ── Ensure GPIO is exported and direction is set ────────────── */
function gpio_setup(gpio_num, direction) {
    let dir_path = GPIO_BASE + '/gpio' + gpio_num + '/direction';
    /* Check if already exported */
    if (!fs.stat(dir_path)) {
        write_file(GPIO_BASE + '/export', '' + gpio_num);
        /* Brief delay for sysfs to create the node */
        system('sleep 0.1');
    }
    /* Set direction */
    let cur_dir = read_file(dir_path);
    if (cur_dir != direction) {
        write_file(dir_path, direction);
    }
}

/* ── Read GPIO value ─────────────────────────────────────────── */
function gpio_read(gpio_num) {
    gpio_setup(gpio_num, 'in');
    let val = read_file(GPIO_BASE + '/gpio' + gpio_num + '/value');
    return (val == '1') ? 1 : 0;
}

/* ── Write GPIO value ────────────────────────────────────────── */
function gpio_write(gpio_num, value) {
    gpio_setup(gpio_num, 'out');
    write_file(GPIO_BASE + '/gpio' + gpio_num + '/value', value ? '1' : '0');
}

/* ── UCI config helpers ──────────────────────────────────────── */
function uci_get_io(port) {
    let cursor = uci.cursor();
    let section = (port == 'di') ? 'di' : 'do';
    let result = {
        protocol: cursor.get('bwr', section, 'protocol') || 'none',
        address:  cursor.get('bwr', section, 'address')  || '0.0.0.0',
        port:     cursor.get('bwr', section, 'port')     || '502',
    };
    return result;
}

function uci_set_io(port, data) {
    let cursor = uci.cursor();
    let section = (port == 'di') ? 'di' : 'do';

    if (data.protocol != null)
        cursor.set('bwr', section, 'protocol', data.protocol);
    if (data.address != null)
        cursor.set('bwr', section, 'address', data.address);
    if (data.port != null)
        cursor.set('bwr', section, 'port', '' + data.port);

    cursor.commit('bwr');
    return true;
}

/* ── RPC method table ────────────────────────────────────────── */
return {
    get_status: {
        args: { port: 'di' },
        call: function(req) {
            let port = req.args.port;
            let gpio = (port == 'do') ? DO_GPIO : DI_GPIO;
            let value = gpio_read(gpio);
            return { port: port, value: value };
        }
    },

    set_do: {
        args: { value: 0 },
        call: function(req) {
            let value = +req.args.value;
            if (value != 0 && value != 1)
                return { status: 'error', message: 'value must be 0 or 1' };

            gpio_write(DO_GPIO, value);
            return { status: 'ok', value: value };
        }
    },

    get_config: {
        args: { port: 'di' },
        call: function(req) {
            return uci_get_io(req.args.port);
        }
    },

    set_config: {
        args: { port: 'di', data: {} },
        call: function(req) {
            let port = req.args.port;
            let data = req.args.data;

            if (port != 'di' && port != 'do')
                return { status: 'error', message: 'invalid port' };

            /* Validate protocol */
            let valid_protos = ['none', 'modbus_tcp', 'iec104', 'dnp3'];
            if (data.protocol && index(valid_protos, data.protocol) < 0)
                return { status: 'error', message: 'invalid protocol' };

            /* Validate port number */
            if (data.port) {
                let p = +data.port;
                if (p < 1 || p > 65535)
                    return { status: 'error', message: 'port out of range' };
            }

            uci_set_io(port, data);

            /* TODO: restart protocol slave daemon if running */
            /* system('/etc/init.d/bwr-io-slave restart'); */

            return { status: 'ok' };
        }
    },
};
