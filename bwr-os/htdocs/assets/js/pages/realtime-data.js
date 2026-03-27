/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Realtime Data Page
   Live-updating bar charts for CPU, memory, traffic, signal.
   ═══════════════════════════════════════════════════════════════ */

import api from '../core/api.js';

let _timer = null;
const POINTS = 30;
const _data = {
    cpu:    [],
    ram:    [],
    rx:     [],
    tx:     [],
    signal: [],
    tcp:    [],
    udp:    [],
};

function randRange(min, max) { return min + Math.random() * (max - min); }

function seedData() {
    for (let i = 0; i < POINTS; i++) {
        _data.cpu.push(randRange(15, 55));
        _data.ram.push(randRange(45, 70));
        _data.rx.push(randRange(0.5, 4.5));
        _data.tx.push(randRange(0.2, 1.5));
        _data.signal.push(randRange(-85, -60));
        _data.tcp.push(Math.floor(randRange(80, 250)));
        _data.udp.push(Math.floor(randRange(20, 80)));
    }
}

function pushPoint() {
    _data.cpu.push(randRange(15, 55));    _data.cpu.shift();
    _data.ram.push(randRange(45, 70));    _data.ram.shift();
    _data.rx.push(randRange(0.5, 4.5));   _data.rx.shift();
    _data.tx.push(randRange(0.2, 1.5));   _data.tx.shift();
    _data.signal.push(randRange(-85, -60));_data.signal.shift();
    _data.tcp.push(Math.floor(randRange(80, 250))); _data.tcp.shift();
    _data.udp.push(Math.floor(randRange(20, 80)));  _data.udp.shift();
}

function renderBars(containerId, data, minVal, maxVal, color) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const range = maxVal - minVal;
    el.innerHTML = data.map(function(v) {
        const pct = Math.max(3, ((v - minVal) / range) * 100);
        return '<div style="flex:1;background:' + color + ';border-radius:2px 2px 0 0;height:' + pct + '%;min-height:2px;transition:height 0.3s"></div>';
    }).join('');
}

function renderDualBars(containerId, data1, data2, max, color1, color2) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = data1.map(function(v, i) {
        const h1 = Math.max(2, (v / max) * 100);
        const h2 = Math.max(2, (data2[i] / max) * 100);
        return '<div style="flex:1;display:flex;flex-direction:column;gap:1px;height:100%;justify-content:flex-end">'
             + '<div style="background:' + color1 + ';border-radius:2px 2px 0 0;height:' + h1 + '%;min-height:2px;transition:height 0.3s"></div>'
             + '<div style="background:' + color2 + ';border-radius:2px 2px 0 0;height:' + h2 + '%;min-height:2px;transition:height 0.3s"></div>'
             + '</div>';
    }).join('');
}

function updateCharts() {
    pushPoint();
    const cpu = _data.cpu[POINTS - 1];
    const ram = _data.ram[POINTS - 1];
    const rx  = _data.rx[POINTS - 1];
    const tx  = _data.tx[POINTS - 1];
    const sig = _data.signal[POINTS - 1];
    const tcp = _data.tcp[POINTS - 1];
    const udp = _data.udp[POINTS - 1];

    const el = (id) => document.getElementById(id);
    if (el('rt-cpu-val'))  el('rt-cpu-val').textContent  = Math.round(cpu) + '%';
    if (el('rt-ram-val'))  el('rt-ram-val').textContent  = Math.round(ram) + '%';
    if (el('rt-rx-val'))   el('rt-rx-val').textContent   = rx.toFixed(1) + ' MB/s';
    if (el('rt-tx-val'))   el('rt-tx-val').textContent   = tx.toFixed(1) + ' MB/s';
    if (el('rt-sig-val'))  el('rt-sig-val').textContent  = Math.round(sig) + ' dBm';
    if (el('rt-tcp-val'))  el('rt-tcp-val').textContent  = tcp;
    if (el('rt-udp-val'))  el('rt-udp-val').textContent  = udp;

    renderBars('rt-cpu-bars',  _data.cpu,    0, 100,  'var(--c-primary)');
    renderBars('rt-ram-bars',  _data.ram,    0, 100,  '#8b5cf6');
    renderDualBars('rt-traf-bars', _data.rx, _data.tx, 5, 'var(--c-primary)', 'var(--c-success)');
    renderBars('rt-sig-bars',  _data.signal.map(v => v + 100), 0, 50, 'var(--c-success)');
    renderDualBars('rt-conn-bars', _data.tcp, _data.udp, 300, 'var(--c-primary)', '#f59e0b');
}

function chartCard(id, title, valId, barsId, extra) {
    return `
    <div class="card">
        <div class="card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;padding-bottom:10px;border-bottom:2px solid var(--c-border)">
                <span style="font-size:15px;font-weight:600">${title}</span>
                <span style="font-size:22px;font-weight:700;color:var(--c-primary)" id="${valId}">—</span>
            </div>
            <div style="height:140px;display:flex;align-items:flex-end;gap:3px;background:linear-gradient(to bottom,#f9fafb,#fff);border-radius:6px;padding:12px" id="${barsId}"></div>
            ${extra || ''}
        </div>
    </div>`;
}

async function render() {
    seedData();

    return `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:center">
        <h1 class="page-title">Realtime Data</h1>
        <div style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--c-text-muted)">
            <span style="width:8px;height:8px;border-radius:50%;background:var(--c-success);animation:pulse 2s infinite"></span>
            Live — refreshing every 2s
        </div>
    </div>
    <style>@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}</style>
    <div class="grid-2">
        ${chartCard('cpu', 'CPU Usage', 'rt-cpu-val', 'rt-cpu-bars')}
        ${chartCard('ram', 'Memory Usage', 'rt-ram-val', 'rt-ram-bars')}
        ${chartCard('traf', 'Data Traffic', 'rt-rx-val', 'rt-traf-bars',
            '<div style="display:flex;gap:16px;margin-top:10px;font-size:12px;color:var(--c-text-muted)">'
          + '<span>↓ Download: <strong id="rt-rx-val2">—</strong></span>'
          + '<span>↑ Upload: <strong id="rt-tx-val">—</strong></span>'
          + '</div>'
          + '<div style="display:flex;gap:12px;margin-top:6px;font-size:11px;color:var(--c-text-dim)">'
          + '<span><span style="display:inline-block;width:8px;height:8px;background:var(--c-primary);border-radius:2px;vertical-align:middle;margin-right:3px"></span>Download</span>'
          + '<span><span style="display:inline-block;width:8px;height:8px;background:var(--c-success);border-radius:2px;vertical-align:middle;margin-right:3px"></span>Upload</span>'
          + '</div>'
        )}
        ${chartCard('sig', 'Signal Strength', 'rt-sig-val', 'rt-sig-bars')}
        ${chartCard('conn', 'TCP / UDP Connections', 'rt-tcp-val', 'rt-conn-bars',
            '<div style="display:flex;gap:16px;margin-top:10px;font-size:12px;color:var(--c-text-muted)">'
          + '<span>TCP: <strong id="rt-tcp-val2">—</strong></span>'
          + '<span>UDP: <strong id="rt-udp-val">—</strong></span>'
          + '</div>'
          + '<div style="display:flex;gap:12px;margin-top:6px;font-size:11px;color:var(--c-text-dim)">'
          + '<span><span style="display:inline-block;width:8px;height:8px;background:var(--c-primary);border-radius:2px;vertical-align:middle;margin-right:3px"></span>TCP</span>'
          + '<span><span style="display:inline-block;width:8px;height:8px;background:#f59e0b;border-radius:2px;vertical-align:middle;margin-right:3px"></span>UDP</span>'
          + '</div>'
        )}
    </div>`;
}

function init() {
    updateCharts();
    _timer = setInterval(updateCharts, 2000);
}

function destroy() {
    if (_timer) clearInterval(_timer);
    _timer = null;
}

export { render, init, destroy };
