// Mobile- & PWA-safe document preview, synchronous printer, and downloadable document exporter.
// Why: On iOS Safari, Android Chrome, and installed PWAs, calling `window.print()` after an
// `await` loses the user-gesture token and is silently ignored. Showing a clean full-screen
// preview with a 100% synchronous "Imprimir / Guardar PDF" button + a standalone file download
// fallback guarantees every pilot can ALWAYS see, print, save as PDF, or share their document.

const PRINT_ROOT_ID = 'zefyrio-print-root';

function buildStandaloneHtml(opts: {
  title: string;
  pageCss: string;
  scopedCss: string;
  bodyHtml: string;
}): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const fixedBody = opts.bodyHtml.replace(/src="\/(?!\/)/g, `src="${origin}/`);
  const cleanCss = opts.scopedCss.replace(/#zefyrio-print-root\s*/g, '');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${opts.title.replace(/</g, '&lt;')}</title>
<style>
  ${opts.pageCss}
  html, body { margin: 0; padding: 0; background: #ffffff; color: #0f172a; }
  ${cleanCss}
</style>
</head>
<body>${fixedBody}</body>
</html>`;
}

export function printReportHtml(opts: {
  title: string;
  pageCss: string;
  scopedCss: string;
  bodyHtml: string;
}): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  // Remove any previous preview container cleanly
  const existing = document.getElementById(PRINT_ROOT_ID);
  if (existing) existing.remove();

  const root = document.createElement('div');
  root.id = PRINT_ROOT_ID;
  root.className = 'zpr-overlay';

  const prevTitle = document.title;
  const closeOverlay = () => {
    document.title = prevTitle;
    root.remove();
  };

  // Top action bar (hidden in @media print)
  const toolbar = document.createElement('div');
  toolbar.id = 'zefyrio-print-toolbar';
  toolbar.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;max-width:860px;margin:0 auto;width:100%;">
      <button type="button" data-zpr="close" style="height:36px;padding:0 14px;border-radius:999px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-weight:700;font-size:13px;cursor:pointer;">
        ✕ Cerrar
      </button>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" data-zpr="download" style="height:36px;padding:0 14px;border-radius:999px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font-weight:700;font-size:12px;cursor:pointer;">
          Descargar
        </button>
        <button type="button" data-zpr="print" style="height:36px;padding:0 16px;border-radius:999px;border:none;background:#0A84FF;color:#ffffff;font-weight:700;font-size:13px;cursor:pointer;">
          Imprimir / PDF
        </button>
      </div>
    </div>
    <p style="max-width:860px;margin:6px auto 0;font-size:11px;color:#475569;text-align:center;">
      Toca <b>Imprimir / PDF</b> y elige <b>Guardar como PDF</b>. Si estás en app instalada y no abre, toca <b>Descargar</b>.
    </p>
  `;

  const styleEl = document.createElement('style');
  styleEl.textContent = `${opts.pageCss}\n${opts.scopedCss}`;

  const docWrap = document.createElement('div');
  docWrap.className = 'zpr-doc';
  docWrap.innerHTML = opts.bodyHtml;

  root.appendChild(styleEl);
  root.appendChild(toolbar);
  root.appendChild(docWrap);
  document.body.appendChild(root);

  // Wire buttons synchronously inside click handlers (preserves mobile user gesture!)
  toolbar.querySelector('[data-zpr="close"]')?.addEventListener('click', closeOverlay);

  toolbar.querySelector('[data-zpr="print"]')?.addEventListener('click', () => {
    document.title = opts.title;
    window.print();
  });

  toolbar.querySelector('[data-zpr="download"]')?.addEventListener('click', () => {
    const html = buildStandaloneHtml(opts);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${opts.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
}
