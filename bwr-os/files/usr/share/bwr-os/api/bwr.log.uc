/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Log API Module (bwr.log.uc)
   
   Provides:
     bwr.log.read        { source: "system"|"modem" }  → { log: "..." }
     bwr.log.clear       {}                            → { status: "ok" }
     bwr.log.send_at     { command: "ATI" }            → { response: "..." }
   
   System log: reads from logread
   Modem log:  filters logread for bwr-modem entries
   AT commands: sends to /dev/ttyUSB2 using cat-before-echo pattern
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ── Modem AT port (Fibocom NL668-EAU) ──────────────────────── */
const AT_PORT = '/dev/ttyUSB2';
const AT_BAUD = '115200';

/* ── Helper: run command, capture output ─────────────────────── */
function exec_capture(cmd) {
    let tmpfile = '/tmp/bwr-log-' + time() + '.tmp';
    system(cmd + ' > ' + tmpfile + ' 2>&1');
    let fh = fs.open(tmpfile, 'r');
    let output = '';
    if (fh) {
        output = fh.read('all') || '';
        fh.close();
    }
    system('rm -f ' + tmpfile);
    return output;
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
    read: {
        args: { source: 'system', lines: 500 },
        call: function(req) {
            let source = req.args.source || 'system';
            let lines = +req.args.lines || 500;

            if (lines < 1) lines = 1;
            if (lines > 5000) lines = 5000;

            let log = '';

            if (source == 'modem') {
                /* Filter logread for bwr-modem entries */
                log = exec_capture('logread | grep -i "bwr-modem" | tail -n ' + lines);

                /* Also append recent AT command cache if available */
                let at_log = read_file('/tmp/bwr-modem-at.log');
                if (at_log) {
                    log = log + '\n--- AT Command History ---\n' + at_log;
                }
            } else {
                /* Full system log */
                log = exec_capture('logread | tail -n ' + lines);
            }

            return { log: log };
        }
    },

    clear: {
        args: {},
        call: function(req) {
            /* logread -f keeps reading; we clear by restarting log daemon */
            system('/etc/init.d/log restart 2>/dev/null');
            return { status: 'ok' };
        }
    },

    send_at: {
        args: { command: '' },
        call: function(req) {
            let command = req.args.command;
            if (!command)
                return { status: 'error', message: 'AT command required' };

            /* Safety: only allow AT commands */
            if (substr(command, 0, 2) != 'AT' && substr(command, 0, 2) != 'at')
                return { status: 'error', message: 'command must start with AT' };

            /* Check if AT port exists */
            if (!fs.stat(AT_PORT))
                return { status: 'error', message: 'AT port ' + AT_PORT + ' not found' };

            /* Configure port */
            system('stty -F ' + AT_PORT + ' ' + AT_BAUD + ' raw -echo 2>/dev/null');

            /* Send AT command using cat-before-echo pattern
               (critical for BusyBox — start reader before writer) */
            let tmpfile = '/tmp/bwr-at-resp.tmp';
            let cmd = 'cat ' + AT_PORT + ' > ' + tmpfile + ' & '
                + 'CATPID=$!; '
                + 'sleep 0.2; '
                + 'printf "%s\\r" "' + command + '" > ' + AT_PORT + '; '
                + 'sleep 2; '
                + 'kill $CATPID 2>/dev/null; '
                + 'wait $CATPID 2>/dev/null';

            system(cmd);

            let response = read_file(tmpfile);
            system('rm -f ' + tmpfile);

            /* Log the AT command for history */
            let log_entry = time() + ' > ' + command + '\\n';
            if (response)
                log_entry = log_entry + time() + ' < ' + response + '\\n';

            /* Append to AT log (keep last 200 lines) */
            system('echo "' + log_entry + '" >> /tmp/bwr-modem-at.log');
            system('tail -n 200 /tmp/bwr-modem-at.log > /tmp/bwr-modem-at.log.tmp && mv /tmp/bwr-modem-at.log.tmp /tmp/bwr-modem-at.log');

            return {
                status: 'ok',
                command: command,
                response: response || '',
            };
        }
    },
};
