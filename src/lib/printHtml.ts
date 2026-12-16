// Mobile- & PWA-safe document preview, iframe-based synchronous printer, and standalone exporter.
// Prints via a dedicated clean iframe so Chrome, Safari, Edge and Android always open the
// native Print / Save as PDF dialog with exact page sizing (e.g. US Letter) and zero app chrome.

const PRINT_ROOT_ID = 'zefyrio-print-root';

function currentLang(): 'es' | 'en' | 'pt' {
  if (typeof document === 'undefined') return 'es';
  const l = (document.documentElement.lang || '').toLowerCase();
  if (l.startsWith('en')) return 'en';
  if (l.startsWith('pt')) return 'pt';
  return 'es';
}

function buildStandaloneHtml(opts: {
  title: string;
  pageCss: string;
  scopedCss: string;
  bodyHtml: string;
  lang?: string;
}): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const fixedBody = opts.bodyHtml.replace(/src="\/(?!\/)/g, `src="${origin}/`);
  const cleanCss = opts.scopedCss.replace(/#zefyrio-print-root\s*/g, '');
  const lang = opts.lang || currentLang();
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${opts.title.replace(/</g, '&lt;')}</title>
<style>
  ${opts.pageCss}
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #ffffff; color: #0f172a; height: auto !important; overflow: visible !important; }
  .zpr-doc { display: block !important; width: 100% !important; height: auto !important; overflow: visible !important; margin: 0 !important; }
  ${cleanCss}
  @media print {
    html, body, .zpr-doc { height: auto !important; overflow: visible !important; display: block !important; }
    .cover { overflow: visible !important; }
  }
</style>
</head>
<body><div class="zpr-doc">${fixedBody}</div></body>
</html>`;
}

function printViaIframe(html: string): boolean {
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '816px';
    iframe.style.height = '1056px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      iframe.remove();
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
      } catch {
        window.print();
      }
      setTimeout(() => iframe.remove(), 4000);
    };

    // Wait briefly for logo/images inside iframe to decode, then print
    const imgs = Array.from(doc.images);
    if (imgs.length === 0) {
      setTimeout(triggerPrint, 80);
    } else {
      let fired = false;
      const done = () => {
        if (fired) return;
        fired = true;
        setTimeout(triggerPrint, 60);
      };
      Promise.all(
        imgs.map((img) =>
          img.complete ? Promise.resolve() : new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); }),
        ),
      ).then(done);
      setTimeout(done, 1200);
    }
    return true;
  } catch {
    return false;
  }
}

export function printReportHtml(opts: {
  title: string;
  pageCss: string;
  scopedCss: string;
  bodyHtml: string;
  lang?: 'es' | 'en' | 'pt';
}): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const lang = opts.lang || currentLang();
  const tr = (es: string, en: string, pt: string) => (lang === 'en' ? en : lang === 'pt' ? pt : es);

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

  const toolbar = document.createElement('div');
  toolbar.id = 'zefyrio-print-toolbar';
  toolbar.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;max-width:860px;margin:0 auto;width:100%;">
      <button type="button" data-zpr="close" style="height:36px;padding:0 14px;border-radius:999px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-weight:700;font-size:13px;cursor:pointer;">
        ✕ ${tr('Cerrar', 'Close', 'Fechar')}
      </button>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" data-zpr="print" style="height:36px;padding:0 18px;border-radius:999px;border:none;background:#0A84FF;color:#ffffff;font-weight:700;font-size:13px;cursor:pointer;">
          ⬇ ${tr('Descargar / Imprimir PDF', 'Download / Print PDF', 'Baixar / Imprimir PDF')}
        </button>
      </div>
    </div>
    <p style="max-width:860px;margin:6px auto 0;font-size:11px;color:#475569;text-align:center;">
      ${tr(
        'Formato tamaño Carta (US Letter). Toca <b>Descargar / Imprimir PDF</b> y elige <b>Guardar como PDF</b>.',
        'Formatted for US Letter. Click <b>Download / Print PDF</b> and choose <b>Save as PDF</b>.',
        'Formatado em tamanho Carta (US Letter). Clique em <b>Baixar / Imprimir PDF</b> e escolha <b>Salvar como PDF</b>.'
      )}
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

  toolbar.querySelector('[data-zpr="close"]')?.addEventListener('click', closeOverlay);

  toolbar.querySelector('[data-zpr="print"]')?.addEventListener('click', () => {
    document.title = opts.title;
    const standalone = buildStandaloneHtml({ ...opts, lang });
    if (!printViaIframe(standalone)) {
      window.print();
    }
  });
}
