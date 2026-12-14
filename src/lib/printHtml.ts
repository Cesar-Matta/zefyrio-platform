// Mobile-safe report printer using a top-level #zefyrio-print-root portal + @media print.
// Why: iOS Safari and Android Chrome often ignore hidden iframe.contentWindow.print()
// and print the parent app UI instead. Rendering the formatted report into
// #zefyrio-print-root (hidden on screen, sole visible element in @media print)
// guarantees every phone and desktop prints/saves ONLY the clean formatted report.

const PRINT_ROOT_ID = 'zefyrio-print-root';

export async function printReportHtml(opts: {
  title: string;
  pageCss: string;
  scopedCss: string;
  bodyHtml: string;
}): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  let root = document.getElementById(PRINT_ROOT_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = PRINT_ROOT_ID;
    document.body.appendChild(root);
  }

  root.innerHTML = `<style>${opts.pageCss}\n${opts.scopedCss}</style><div class="zpr-doc">${opts.bodyHtml}</div>`;

  // Wait briefly for logo / evidence images inside the report to decode before printing.
  const imgs = Array.from(root.querySelectorAll('img'));
  if (imgs.length > 0) {
    await Promise.race([
      Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              })
        )
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  }

  const prevTitle = document.title;
  document.title = opts.title;

  const restore = () => {
    document.title = prevTitle;
    window.removeEventListener('afterprint', restore);
  };
  window.addEventListener('afterprint', restore);

  // Give the browser one frame to lay out the print container before opening dialog.
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  window.print();
  setTimeout(restore, 4000);
}
