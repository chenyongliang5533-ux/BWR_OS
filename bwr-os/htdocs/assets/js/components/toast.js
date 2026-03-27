/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Toast Notifications (toast.js)
   ═══════════════════════════════════════════════════════════════ */

let _container = null;

function ensureContainer() {
    if (!_container) {
        _container = document.createElement('div');
        _container.className = 'toast-container';
        document.body.appendChild(_container);
    }
    return _container;
}

function show(message, type, duration) {
    type = type || 'info';
    duration = duration || 3000;

    const container = ensureContainer();
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(function() {
        toast.classList.add('removing');
        setTimeout(function() { toast.remove(); }, 300);
    }, duration);
}

function success(msg) { show(msg, 'success'); }
function error(msg)   { show(msg, 'error', 5000); }
function info(msg)    { show(msg, 'info'); }

const toast = { show, success, error, info };
export default toast;
