'use strict';

function load(path) {
    let fn = loadfile(path);
    if (!fn) {
        warn('bwr.uc: failed to load ' + path + '\n');
        return null;
    }
    return fn();
}

let rv = {};

let mods = {
    'bwr.system':   '/usr/share/bwr-os/api/bwr.system.uc',
    'bwr.cellular': '/usr/share/bwr-os/api/bwr.cellular.uc',
    'bwr.network':  '/usr/share/bwr-os/api/bwr.network.uc',
    'bwr.services': '/usr/share/bwr-os/api/bwr.services.uc',
    'bwr.config':   '/usr/share/bwr-os/api/bwr.config.uc',
    'bwr.io':       '/usr/share/bwr-os/api/bwr.io.uc',
    'bwr.serial':   '/usr/share/bwr-os/api/bwr.serial.uc',
    'bwr.packages': '/usr/share/bwr-os/api/bwr.packages.uc',
    'bwr.firmware': '/usr/share/bwr-os/api/bwr.firmware.uc',
    'bwr.log':      '/usr/share/bwr-os/api/bwr.log.uc',
    'bwr.vpn':      '/usr/share/bwr-os/api/bwr.vpn.uc',
    'bwr.svcconfig': '/usr/share/bwr-os/api/bwr.svcconfig.uc',
};

for (let name in mods) {
    let mod = load(mods[name]);
    if (mod) rv[name] = mod;
}

return rv;