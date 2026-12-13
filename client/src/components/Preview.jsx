import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { renderHtmlToA4PdfBlob, triggerBlobDownload } from '../pdfExport.js';
import EmbeddedPdfViewer from './EmbeddedPdfViewer.jsx';

export default function Preview({ spec, lang, onError }) {
  const [mode, setMode] = useState('pdf'); // pdf (embedded A4 PDF viewer) | html (A4 live)
  const [html, setHtml] = useState('');
  const [pdfBlob, setPdfBlob] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const timer = useRef();
  const seq = useRef(0);
  const pdfSeq = useRef(0);
  const builtKeyRef = useRef('');
  const iframeRef = useRef(null);

  const specKey = () => JSON.stringify({ spec, lang });

  // Live A4 HTML preview (debounced)
  useEffect(() => {
    if (mode !== 'html') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const my = ++seq.current;
      api
        .html(spec, lang)
        .then((h) => my === seq.current && setHtml(h))
        .catch((e) => onError(e.message));
    }, 400);
    return () => clearTimeout(timer.current);
  }, [spec, lang, mode]);

  const fileName = () => `${(spec.model?.en || 'spec').replace(/[^\w.-]+/g, '_')}_${lang}.pdf`;

  const buildPdf = async () => {
    const my = ++pdfSeq.current;
    const key = specKey();
    setLoading(true);
    try {
      let blob;
      try {
        blob = await api.pdf(spec, lang);
      } catch {
        const latestHtml = await api.html(spec, lang);
        blob = await renderHtmlToA4PdfBlob(latestHtml);
      }
      if (my === pdfSeq.current) {
        builtKeyRef.current = key;
        setPdfBlob(blob);
      }
      return blob;
    } catch (e) {
      if (my === pdfSeq.current) onError(e.message);
      return null;
    } finally {
      if (my === pdfSeq.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (mode !== 'pdf') return;
    const t = setTimeout(() => buildPdf(), 500);
    return () => clearTimeout(t);
  }, [mode, lang, spec]);

  const download = async () => {
    setSaving(true);
    try {
      const key = specKey();
      const blob = pdfBlob && builtKeyRef.current === key ? pdfBlob : await buildPdf();
      if (blob) triggerBlobDownload(blob, fileName());
    } finally {
      setSaving(false);
    }
  };

  const saveA4Pdf = async () => {
    setSaving(true);
    try {
      const key = specKey();
      let blob;
      try {
        blob = await api.pdf(spec, lang);
      } catch {
        const latestHtml = html || (await api.html(spec, lang));
        blob = await renderHtmlToA4PdfBlob(latestHtml, iframeRef.current);
      }
      builtKeyRef.current = key;
      setPdfBlob(blob);
      triggerBlobDownload(blob, fileName());
    } catch (e) {
      onError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pv">
      <div className="pv-bar">
        <div className="seg">
          <button className={mode === 'pdf' ? 'on' : ''} onClick={() => setMode('pdf')}>
            PDF viewer (A4)
          </button>
          <button className={mode === 'html' ? 'on' : ''} onClick={() => setMode('html')}>
            Live preview (A4)
          </button>
        </div>
        {mode === 'html' ? (
          <div className="actions">
            <button className="primary" onClick={saveA4Pdf} disabled={!html || saving}>
              {saving ? 'Generating PDF…' : '⬇ Save A4 PDF'}
            </button>
          </div>
        ) : (
          <div className="actions">
            <button onClick={buildPdf} disabled={loading || saving}>
              {loading ? 'Rendering…' : '↻ Refresh'}
            </button>
            <button className="primary" onClick={download} disabled={saving}>
              {saving ? 'Preparing PDF…' : '⬇ Download PDF'}
            </button>
          </div>
        )}
      </div>
      {mode === 'html' ? (
        <iframe ref={iframeRef} title="preview" className="pv-frame" srcDoc={html} />
      ) : pdfBlob ? (
        <EmbeddedPdfViewer pdfBlob={pdfBlob} updating={loading} onError={onError} />
      ) : (
        <div className="pv-empty">{loading ? 'Rendering embedded A4 PDF…' : 'No PDF yet'}</div>
      )}
      <small className="pv-note">Embedded A4 PDF (210 × 297 mm). Click Download PDF to save a copy.</small>
    </div>
  );
}
