import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export default function EmbeddedPdfViewer({ pdfBlob, updating, onError }) {
  const hostRef = useRef(null);
  const [pageCount, setPageCount] = useState(0);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    if (!pdfBlob || !hostRef.current) return;
    let cancelled = false;
    let pdfDoc = null;
    const host = hostRef.current;

    const renderPages = async () => {
      setRendering(true);
      try {
        const buf = await pdfBlob.arrayBuffer();
        if (cancelled) return;
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
        pdfDoc = await loadingTask.promise;
        if (cancelled) {
          pdfDoc.destroy();
          return;
        }
        setPageCount(pdfDoc.numPages);

        const availW = Math.max(260, host.clientWidth - 28);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const frag = document.createDocumentFragment();

        for (let p = 1; p <= pdfDoc.numPages; p++) {
          const page = await pdfDoc.getPage(p);
          if (cancelled) break;
          const baseVp = page.getViewport({ scale: 1 });
          const cssScale = Math.min(availW / baseVp.width, 1.5);
          const vp = page.getViewport({ scale: cssScale * dpr });

          const wrap = document.createElement('div');
          wrap.className = 'pdf-page';

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(vp.width);
          canvas.height = Math.floor(vp.height);
          canvas.style.width = `${Math.floor(baseVp.width * cssScale)}px`;
          canvas.style.height = `${Math.floor(baseVp.height * cssScale)}px`;

          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          if (cancelled) break;

          wrap.appendChild(canvas);
          frag.appendChild(wrap);
        }

        if (!cancelled) {
          const prevScroll = host.scrollTop;
          host.innerHTML = '';
          host.appendChild(frag);
          host.scrollTop = prevScroll;
        }
      } catch (err) {
        if (!cancelled) onError?.(err?.message || 'Failed to render embedded PDF');
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    renderPages();

    let resizeTimer;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!cancelled && pdfBlob) renderPages();
      }, 200);
    });
    ro.observe(host);

    return () => {
      cancelled = true;
      clearTimeout(resizeTimer);
      ro.disconnect();
      if (pdfDoc) {
        try {
          pdfDoc.destroy();
        } catch {}
      }
    };
  }, [pdfBlob]);

  return (
    <div className="pdf-embed">
      {pageCount > 0 && (
        <div className="pdf-meta">
          Embedded A4 PDF · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
          {updating || rendering ? ' (updating…)' : ''}
        </div>
      )}
      <div ref={hostRef} className="pdf-scroll" />
    </div>
  );
}
