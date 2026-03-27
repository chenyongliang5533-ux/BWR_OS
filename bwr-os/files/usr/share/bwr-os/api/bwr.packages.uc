/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Package Manager API Module (bwr.packages.uc)
   
   Provides:
     bwr.packages.list_installed  {}            → [ {name, version, size, description}, ... ]
     bwr.packages.info            { name }      → { name, version, size, depends, description }
     bwr.packages.install         { data }      → { status: "ok" }
     bwr.packages.remove          { name }      → { status: "ok" }
     bwr.packages.check_updates   {}            → { available: [...] }
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ── Helper: run command and capture output ──────────────────── */
function exec_capture(cmd) {
    let tmpfile = '/tmp/bwr-pkg-' + time() + '.tmp';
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

/* ── Parse opkg list-installed output ────────────────────────── */
function parse_installed() {
    let raw = exec_capture('opkg list-installed');
    let lines = split(raw, '\n');
    let pkgs = [];
    for (let i = 0; i < length(lines); i++) {
        let line = trim(lines[i]);
        if (!line) continue;
        let parts = split(line, ' - ');
        if (length(parts) >= 2) {
            let name = trim(parts[0]);
            let version = trim(parts[1]);
            pkgs[length(pkgs)] = {
                name: name,
                version: version,
                size: 0,
                description: '',
            };
        }
    }
    return pkgs;
}

/* ── RPC method table ────────────────────────────────────────── */
return {
    list_installed: {
        args: {},
        call: function(req) {
            return parse_installed();
        }
    },

    info: {
        args: { name: '' },
        call: function(req) {
            let name = req.args.name;
            if (!name)
                return { status: 'error', message: 'package name required' };

            let raw = exec_capture('opkg info ' + name);
            /* Parse opkg info output into key-value pairs */
            let info = { name: name };
            let lines = split(raw, '\n');
            for (let i = 0; i < length(lines); i++) {
                let line = lines[i];
                let sep = index(line, ': ');
                if (sep > 0) {
                    let key = substr(line, 0, sep);
                    let val = substr(line, sep + 2);
                    if (key == 'Version') info.version = val;
                    else if (key == 'Size') info.size = +val;
                    else if (key == 'Description') info.description = val;
                    else if (key == 'Depends') info.depends = val;
                }
            }
            return info;
        }
    },

    install: {
        args: { data: '' },
        call: function(req) {
            let data = req.args.data;
            if (!data)
                return { status: 'error', message: 'package data required' };

            /* Write base64-decoded .ipk to /tmp */
            let tmpfile = '/tmp/bwr-pkg-install.ipk';
            let fh = fs.open(tmpfile, 'w');
            if (!fh)
                return { status: 'error', message: 'failed to write temp file' };
            fh.write(b64dec(data));
            fh.close();

            /* Install via opkg */
            let result = exec_capture('opkg install ' + tmpfile);
            system('rm -f ' + tmpfile);

            return { status: 'ok', output: result };
        }
    },

    remove: {
        args: { name: '' },
        call: function(req) {
            let name = req.args.name;
            if (!name)
                return { status: 'error', message: 'package name required' };

            /* Safety: prevent removing critical packages */
            let critical = ['base-files', 'busybox', 'kernel', 'libc', 'libgcc', 'uclibc'];
            for (let i = 0; i < length(critical); i++) {
                if (name == critical[i])
                    return { status: 'error', message: 'cannot remove critical package: ' + name };
            }

            let result = exec_capture('opkg remove ' + name);
            return { status: 'ok', output: result };
        }
    },

    check_updates: {
        args: {},
        call: function(req) {
            let result = exec_capture('opkg list-upgradable');
            let lines = split(result, '\n');
            let available = [];
            for (let i = 0; i < length(lines); i++) {
                let line = trim(lines[i]);
                if (line) available[length(available)] = line;
            }
            return { available: available };
        }
    },
};
