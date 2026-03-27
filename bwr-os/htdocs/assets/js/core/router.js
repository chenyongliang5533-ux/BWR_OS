/* ═══════════════════════════════════════════════════════════════
   BWR_OS — SPA Router (router.js)
   Hash-based router for single-page navigation.
   Loads page modules dynamically, updates sidebar active state.
   ═══════════════════════════════════════════════════════════════ */

let _routes = {};
let _currentRoute = null;
let _contentEl = null;
let _onNavigate = null;

/* ── Route Registration ──────────────────────────────────────── */
function register(path, loaderFn) {
    _routes[path] = loaderFn;
}

/* ── Initialize Router ───────────────────────────────────────── */
function init(contentSelector, onNavigate) {
    _contentEl = document.querySelector(contentSelector);
    _onNavigate = onNavigate;

    window.addEventListener('hashchange', handleRoute);

    // Navigate to current hash or default
    if (!window.location.hash || window.location.hash === '#') {
        window.location.hash = '#/dashboard';
    } else {
        handleRoute();
    }
}

/* ── Navigation ──────────────────────────────────────────────── */
function navigate(path) {
    window.location.hash = '#' + path;
}

/* ── Route Handler ───────────────────────────────────────────── */
async function handleRoute() {
    const hash = window.location.hash.slice(1) || '/dashboard';
    const path = hash.split('?')[0]; // strip query params

    if (path === _currentRoute) return;
    _currentRoute = path;

    // Show loading state
    if (_contentEl) {
        _contentEl.innerHTML = '<div class="page-loading"><div class="spinner"></div></div>';
    }

    // Find route handler
    const loader = _routes[path];

    if (loader) {
        try {
            const module = await loader();
            if (_contentEl && _currentRoute === path) {
                // Module should export a render() function
                const html = await module.render();
                _contentEl.innerHTML = html;

                // Run module's init if present (bind events, start polling, etc.)
                if (module.init) module.init();
            }
        } catch (err) {
            console.error('[Router] Failed to load:', path, err);
            if (_contentEl) {
                _contentEl.innerHTML =
                    '<div style="padding:40px;text-align:center;color:var(--c-text-muted)">' +
                    '<p style="font-size:16px;margin-bottom:8px">Failed to load page</p>' +
                    '<p style="font-size:13px">' + err.message + '</p></div>';
            }
        }
    } else {
        // 404
        if (_contentEl) {
            _contentEl.innerHTML =
                '<div style="padding:40px;text-align:center;color:var(--c-text-muted)">' +
                '<p style="font-size:48px;margin-bottom:16px">404</p>' +
                '<p style="font-size:14px">Page not found: ' + path + '</p></div>';
        }
    }

    // Notify layout to update sidebar active state
    if (_onNavigate) _onNavigate(path);
}

function getCurrentRoute() {
    return _currentRoute;
}

const router = { register, init, navigate, getCurrentRoute };
export default router;
