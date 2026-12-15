// Mobile-safe report printer using a top-level #zefyrio-print-root portal + @media print.
// Preserves user-gesture timing on iOS Safari / Android Chrome and always allows
// repeated exports without stale DOM state.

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

  // Only wait briefly if any image is not yet decoded (keeps mobile user-gesture alive).
  const pendingImgs = Array.from(root.querySelectorAll('img')).filter((img) => !img.complete);
  if (pendingImgs.length > 0) {
    await Promise.race([
      Promise.all(
        pendingImgs.map(
          (img) =>
            new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }),
        ),
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 600)),
    ]);
  }

  const prevTitle = document.title;
  document.title = opts.title;

  let cleaned = false;
  const restore = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = prevTitle;
    window.removeEventListener('afterprint', restore);
  };
  window.addEventListener('afterprint', restore);

  window.print();
  setTimeout(restore, 3000);
}
