/* ═══════════════════════════════════════════════════════════════
   BWR_OS — Placeholder Page (for unimplemented routes)
   ═══════════════════════════════════════════════════════════════ */

function createPlaceholder(title, description) {
    return {
        render: async function() {
            return `
            <div class="page-header">
                <h1 class="page-title">${title}</h1>
                ${description ? '<p class="page-description">' + description + '</p>' : ''}
            </div>
            <div class="card">
                <div class="card-body" style="padding:48px;text-align:center">
                    <div style="font-size:36px;margin-bottom:16px;opacity:0.3">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:48px;height:48px;display:inline-block;color:var(--c-text-dim)">
                            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
                        </svg>
                    </div>
                    <p style="font-size:15px;font-weight:500;color:var(--c-text-secondary);margin-bottom:8px">Under Development</p>
                    <p style="font-size:13px;color:var(--c-text-muted)">This page is being built. The backend API and UI will be available in a future firmware update.</p>
                </div>
            </div>`;
        }
    };
}

export default createPlaceholder;
