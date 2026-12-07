import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

export default function Preview({ spec, lang, onError }) {
  const [mode, setMode] = useState('html'); // html (live) | pdf (real PDF viewer)
  const [html, setHtml] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const timer = useRef();
  const seq = useRef(0);

  // Live HTML preview (debounced)
  useEffect(() => {
    if (mode !== 'html') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const my = ++seq.current;
      api
        .html(spec, lang)
        .then((h) => my === seq.current && setHtml(h))
        .catch((e) => onError(e.message));
    }, 500);
    return () => clearTimeout(timer.current);
  }, [spec, lang, mode]);

  const buildPdf = async () => {
    setLoading(true);
    try {
      const blob = await api.pdf(spec, lang);
      setPdfUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
    } catch (e) {
      onError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'pdf') buildPdf();
  }, [mode, lang]);

  const download = () => {
    if (!pdfUrl) return;
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = `${spec.model?.en || 'spec'}_${lang}.pdf`;
    a.click();
  };

  return (
    <div className="pv">
      <div className="pv-bar">
        <div className="seg">
          <button className={mode === 'html' ? 'on' : ''} onClick={() => setMode('html')}>
            Live preview
          </button>
          <button className={mode === 'pdf' ? 'on' : ''} onClick={() => setMode('pdf')}>
            PDF viewer (A4)
          </button>
        </div>
        {mode === 'pdf' && (
          <div className="actions">
            <button onClick={buildPdf} disabled={loading}>
              {loading ? 'Rendering…' : '↻ Refresh'}
            </button>
            <button className="primary" onClick={download} disabled={!pdfUrl}>
              ⬇ Download PDF
            </button>
          </div>
        )}
      </div>
      {mode === 'html' ? (
        <iframe title="preview" className="pv-frame" srcDoc={html} />
      ) : pdfUrl ? (
        <iframe title="pdf" className="pv-frame" src={pdfUrl} />
      ) : (
        <div className="pv-empty">{loading ? 'Rendering PDF…' : 'No PDF yet'}</div>
      )}
      <small className="pv-note">Live preview approximates A4 page breaks; the PDF viewer shows the exact printed result.</small>
    </div>
  );
}
