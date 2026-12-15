import React, { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import Editor from './components/Editor.jsx';
import Preview from './components/Preview.jsx';
import RewriteDialog from './components/RewriteDialog.jsx';

const blank = () => ({
  title: { en: '', ar: '' },
  model: { en: '', ar: '' },
  truckType: '',
  revision: 'R.1',
  headline: [],
  keySpecs: [],
  sections: [],
  gallery: [],
  coverImage: '',
  reviewNotes: []
});

export default function App() {
  const [list, setList] = useState([]);
  const [types, setTypes] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [spec, setSpec] = useState(blank());
  const [dirty, setDirty] = useState(false);
  const [lang, setLang] = useState('both'); // en | ar | both  (controls the PDF + preview)
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState(null);
  const [showRewrite, setShowRewrite] = useState(false);
  const fileRef = useRef();

  const notify = (text, type = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 5000);
  };
  const refresh = () => api.list().then(setList).catch((e) => notify(e.message, 'err'));
  useEffect(() => {
    refresh();
    api.truckTypes().then(setTypes).catch(() => {});
  }, []);
  const typeName = (k) => types.find((t) => t.key === k)?.name.en || '';

  const change = (next) => {
    setSpec(typeof next === 'function' ? next : () => next);
    setDirty(true);
  };

  const run = async (label, fn) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy('');
    }
  };

  const open = (id) =>
    run('Loading…', async () => {
      setSpec(await api.get(id));
      setDirty(false);
    });

  const save = () =>
    run('Saving…', async () => {
      const saved = await api.save(spec);
      setSpec(saved);
      setDirty(false);
      await refresh();
      notify('Saved');
    });

  const remove = () =>
    spec._id &&
    confirm('Delete this specification?') &&
    run('Deleting…', async () => {
      await api.remove(spec._id);
      setSpec(blank());
      setDirty(false);
      await refresh();
    });

  const translate = (mode) =>
    run('Translating with AI…', async () => {
      const out = await api.translate(spec, mode);
      change({ ...spec, ...out });
      notify(mode === 'fill' ? 'Missing translations filled' : 'Translation complete');
    });

  const importPdf = (file) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      notify('PDF is larger than 20 MB. Please compress or split it.', 'err');
      return;
    }
    return run('Reading PDF with AI…', async () => {
      const out = await api.importPdf(file);
      setSpec({ ...blank(), ...out });
      setDirty(true);
      notify('PDF imported — review the content, then Save');
    });
  };

  const rewrite = (instruction) =>
    run('Rewriting with AI…', async () => {
      const out = await api.rewrite(spec, instruction);
      setSpec(out);
      setDirty(true);
      setShowRewrite(false);
      notify('Selected parts rewritten — review changes, then Save');
    });

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="dot" /> MWC Spec Studio
        </div>

        <div className="seg" title="Language of preview and PDF">
          {[
            ['en', 'English'],
            ['ar', 'العربية'],
            ['both', 'Both']
          ].map(([k, label]) => (
            <button key={k} className={lang === k ? 'on' : ''} onClick={() => setLang(k)}>
              {label}
            </button>
          ))}
        </div>

        <div className="actions">
          <button onClick={() => setShowRewrite(true)}>✨ AI Rewrite</button>
          <select
            value=""
            onChange={(e) => e.target.value && translate(e.target.value)}
            title="AI translation"
          >
            <option value="">🌐 AI Translate…</option>
            <option value="fill">Fill missing languages</option>
            <option value="en2ar">English → Arabic (overwrite Arabic)</option>
            <option value="ar2en">Arabic → English (overwrite English)</option>
          </select>
          <button onClick={() => fileRef.current.click()}>📄 Import PDF</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf"
            hidden
            onChange={(e) => {
              importPdf(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <button className="primary" onClick={save} disabled={!dirty && !!spec._id}>
            💾 Save{dirty ? ' •' : ''}
          </button>
        </div>
      </header>

      <aside className="side">
        <button className="wide" onClick={() => (setSpec(blank()), setDirty(false))}>
          + New spec
        </button>
        <select className="wide" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All truck types</option>
          {types.map((t) => (
            <option key={t.key} value={t.key}>
              {t.name.en}
            </option>
          ))}
        </select>
        <ul>
          {list.filter((s) => !typeFilter || s.truckType === typeFilter).map((s) => (
            <li key={s._id} className={s._id === spec._id ? 'on' : ''} onClick={() => open(s._id)}>
              <b>{s.model?.en || 'Untitled'}</b>
              <small>{typeName(s.truckType) || s.title?.en}</small>
            </li>
          ))}
        </ul>
        {spec._id && (
          <button className="wide danger" onClick={remove}>
            Delete
          </button>
        )}
      </aside>

      <main className="editor">
        <Editor spec={spec} onChange={change} types={types} />
      </main>

      <section className="preview">
        <Preview spec={spec} lang={lang} onError={(m) => notify(m, 'err')} />
      </section>

      {busy && <div className="busy">{busy}</div>}
      {toast && <div className={`toast ${toast.type}`}>{toast.text}</div>}
      {showRewrite && (
        <RewriteDialog
          hasContent={
            !!(
              spec.title?.en ||
              spec.title?.ar ||
              spec.model?.en ||
              spec.model?.ar ||
              spec.headline?.length ||
              spec.keySpecs?.length ||
              spec.sections?.length
            )
          }
          modelName={spec.model?.en || spec.title?.en}
          onClose={() => setShowRewrite(false)}
          onRewrite={rewrite}
          busy={!!busy}
        />
      )}
    </div>
  );
}
