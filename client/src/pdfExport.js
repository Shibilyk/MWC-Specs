import { domToJpeg } from 'modern-screenshot';
import { jsPDF } from 'jspdf';

async function waitForA4Ready(doc, timeoutMs = 15000) {
  const start = Date.now();
  while (doc.documentElement?.dataset?.a4Ready !== '1') {
    if (Date.now() - start > timeoutMs) break;
    await new Promise((r) => setTimeout(r, 80));
  }
  if (doc.fonts?.ready) {
    try {
      await doc.fonts.ready;
    } catch {}
  }
}

export async function renderHtmlToA4PdfBlob(html, existingIframe = null) {
  let iframe = existingIframe;
  let temp = false;

  if (!iframe || !iframe.contentDocument?.getElementById('pages')) {
    temp = true;
    iframe = document.createElement('iframe');
    iframe.style.cssText =
      'position:fixed;left:-99999px;top:0;width:900px;height:1200px;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(iframe);
    await new Promise((resolve) => {
      iframe.onload = resolve;
      iframe.srcdoc = html;
    });
  }

  try {
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    await waitForA4Ready(doc);

    const root = doc.getElementById('pages');
    if (!root) throw new Error('A4 pages container not found.');

    const prevZoom = root.style.zoom;
    root.style.zoom = '1';
    await new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(r)));

    const pageEls = Array.from(root.querySelectorAll('.cover, .a4-page'));
    if (!pageEls.length) throw new Error('No A4 pages to export.');

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    try {
      for (let i = 0; i < pageEls.length; i++) {
        const el = pageEls[i];
        const dataUrl = await domToJpeg(el, {
          scale: 2,
          quality: 0.92,
          backgroundColor: '#ffffff',
          style: {
            margin: '0',
            boxShadow: 'none'
          }
        });
        if (i > 0) pdf.addPage('a4', 'portrait');
        pdf.addImage(dataUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    } finally {
      root.style.zoom = prevZoom || '1';
      if (typeof win.__fitPages === 'function') win.__fitPages();
    }

    return pdf.output('blob');
  } finally {
    if (temp && iframe?.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
