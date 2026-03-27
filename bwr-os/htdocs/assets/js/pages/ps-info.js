import api from '../core/api.js';

async function render() {
    const services = await api.getServiceStatus();

    const legend = `
    <div style="display:flex;gap:20px;align-items:center;margin-bottom:20px;padding:12px 16px;background:var(--c-surface);border-radius:var(--r-lg);box-shadow:var(--shadow-sm)">
        <span style="font-size:12px;font-weight:500;color:var(--c-text-muted)">Status:</span>
        <span style="display:flex;align-items:center;gap:6px;font-size:12px"><span style="width:8px;height:8px;border-radius:50%;background:var(--c-success)"></span>Running</span>
        <span style="display:flex;align-items:center;gap:6px;font-size:12px"><span style="width:8px;height:8px;border-radius:50%;background:var(--c-text-dim)"></span>Stopped</span>
        <span style="display:flex;align-items:center;gap:6px;font-size:12px"><span style="width:8px;height:8px;border-radius:50%;background:var(--c-danger)"></span>Error</span>
    </div>`;

    const cards = services.map(function(s) {
        const running = s.status === 'running';
        const errored = s.status === 'error';
        const statusClass = running ? 'badge-success' : (errored ? 'badge-danger' : 'badge-neutral');
        const dotColor = running ? 'var(--c-success)' : (errored ? 'var(--c-danger)' : 'var(--c-text-dim)');

        return `
        <div class="card">
            <div class="card-body">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
                    <span style="font-size:14px;font-weight:600">${s.name}</span>
                    <span class="badge ${statusClass}">${s.status}</span>
                </div>
                ${running ? `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;padding-top:10px;border-top:1px solid var(--c-border)">
                    <div><span style="color:var(--c-text-muted)">PID:</span> <span style="font-weight:500">${s.pid}</span></div>
                    <div><span style="color:var(--c-text-muted)">Uptime:</span> <span style="font-weight:500">${s.uptime}</span></div>
                    <div><span style="color:var(--c-text-muted)">CPU:</span> <span style="font-weight:500">${s.cpu}%</span></div>
                    <div><span style="color:var(--c-text-muted)">Memory:</span> <span style="font-weight:500">${s.mem} MB</span></div>
                </div>` : '<div style="font-size:12px;color:var(--c-text-dim);padding-top:10px;border-top:1px solid var(--c-border)">Not running</div>'}
            </div>
        </div>`;
    }).join('');

    return `
    <div class="page-header"><h1 class="page-title">Process / Service Status</h1></div>
    ${legend}
    <div class="grid-3">${cards}</div>`;
}

export { render };
