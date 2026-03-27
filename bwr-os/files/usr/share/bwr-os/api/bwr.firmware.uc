/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Firmware API Module (bwr.firmware.uc)
   
   Provides:
     bwr.firmware.upload   { data }           → { status: "ok", size: N }
     bwr.firmware.verify   {}                 → { valid: true/false, info: "..." }
     bwr.firmware.flash    { keep_settings }  → { status: "ok" } (device reboots)
     bwr.firmware.status   {}                 → { version, build_date, ... }
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const FW_TMP_PATH = '/tmp/firmware.bin';

/* ── Helper: run command and capture output ──────────────────── */
function exec_capture(cmd) {
    let tmpfile = '/tmp/bwr-fw-' + time() + '.tmp';
    system(cmd + ' > ' + tmpfile + ' 2>&1');
    let fh = fs.open(tmpfile, 'r');
    let output = '';
    if (fh) {
        output = fh.read('all') || '';
        fh.close();
    }
    system('rm -f ' + tmpfile);
    return trim(output);
}

function read_file(path) {
    let fh = fs.open(path, 'r');
    if (!fh) return null;
    let data = fh.read('all');
    fh.close();
    return data ? trim(data) : null;
}

/* ── RPC method table ────────────────────────────────────────── */
return {
    upload: {
        args: { data: '' },
        call: function(req) {
            let data = req.args.data;
            if (!data)
                return { status: 'error', message: 'firmware data required' };

            /* Decode base64 and write to /tmp */
            let fh = fs.open(FW_TMP_PATH, 'w');
            if (!fh)
                return { status: 'error', message: 'failed to open temp file' };
            fh.write(b64dec(data));
            fh.close();

            /* Get file size */
            let stat = fs.stat(FW_TMP_PATH);
            let size = stat ? stat.size : 0;

            return { status: 'ok', size: size, path: FW_TMP_PATH };
        }
    },

    verify: {
        args: {},
        call: function(req) {
            /* Check if firmware file exists */
            let stat = fs.stat(FW_TMP_PATH);
            if (!stat)
                return { valid: false, message: 'no firmware image uploaded' };

            /* Use sysupgrade -T to test the image without flashing */
            let result = exec_capture('sysupgrade -T ' + FW_TMP_PATH);
            let rc = system('sysupgrade -T ' + FW_TMP_PATH + ' >/dev/null 2>&1');

            if (rc == 0) {
                return {
                    valid: true,
                    size: stat.size,
                    message: 'Image is valid for this device',
                    info: result,
                };
            } else {
                return {
                    valid: false,
                    size: stat.size,
                    message: 'Image verification failed',
                    info: result,
                };
            }
        }
    },

    flash: {
        args: { keep_settings: true },
        call: function(req) {
            let keep = req.args.keep_settings;

            /* Verify file exists */
            let stat = fs.stat(FW_TMP_PATH);
            if (!stat)
                return { status: 'error', message: 'no firmware image uploaded' };

            /* Build sysupgrade command */
            let cmd = 'sysupgrade';
            if (!keep)
                cmd += ' -n';   /* -n = do not keep settings */
            cmd += ' ' + FW_TMP_PATH;

            /* Execute in background — device will reboot */
            system(cmd + ' &');

            return { status: 'ok', message: 'Firmware flash initiated, device will reboot' };
        }
    },

    status: {
        args: {},
        call: function(req) {
            let version = read_file('/etc/bwr_version') || read_file('/etc/openwrt_release') || 'unknown';
            let build = read_file('/etc/openwrt_build') || '—';

            return {
                firmware_version: version,
                build_date: build,
                has_pending: fs.stat(FW_TMP_PATH) ? true : false,
            };
        }
    },
};
