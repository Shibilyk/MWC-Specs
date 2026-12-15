import React from 'react';
import { fileToDataUrl } from '../api.js';

// Bilingual input pair: English (LTR) + Arabic (RTL)
function Bi({ value = {}, onSet, multiline, placeholder }) {
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <div className="bi">
      <Tag dir="ltr" rows={2} value={value.en || ''} placeholder={`EN ${placeholder || ''}`} onChange={(e) => onSet('en', e.target.value)} />
      <Tag dir="rtl" className="arf" rows={2} value={value.ar || ''} placeholder={`عربي ${placeholder || ''}`} onChange={(e) => onSet('ar', e.target.value)} />
    </div>
  );
}

const empty = () => ({ en: '', ar: '' });
const move = (arr, i, d) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
};

export default function Editor({ spec, onChange, types = [] }) {
  // immutable update helper: edit(d => { d.title.en = 'x' })
  const edit = (fn) =>
    onChange((prev) => {
      const d = structuredClone(prev);
      fn(d);
      return d;
    });

  const pickImage = async (file, cb) => {
    if (file) cb(await fileToDataUrl(file));
  };

  return (
    <div className="ed">
      {spec.reviewNotes?.length > 0 && (
        <div className="notes">
          <b>⚠ Please review (from AI):</b>
          <ul>
            {spec.reviewNotes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
          <button onClick={() => edit((d) => (d.reviewNotes = []))}>Dismiss</button>
        </div>
      )}

      <fieldset>
        <legend>Product</legend>
        <label>Truck type</label>
        <select value={spec.truckType || ''} onChange={(e) => edit((d) => (d.truckType = e.target.value))}>
          <option value="">— not set —</option>
          {types.map((t) => (
            <option key={t.key} value={t.key}>
              {t.name.en} · {t.name.ar}
            </option>
          ))}
        </select>
        <label>Title</label>
        <Bi value={spec.title} onSet={(k, v) => edit((d) => ((d.title ??= empty())[k] = v))} placeholder="Refuse Compactor" />
        <label>Model</label>
        <Bi value={spec.model} onSet={(k, v) => edit((d) => ((d.model ??= empty())[k] = v))} placeholder="MWC-RLC22" />
        <label>Revision</label>
        <input value={spec.revision || ''} onChange={(e) => edit((d) => (d.revision = e.target.value))} />
        <label>Cover image</label>
        <div className="imgrow">
          {spec.coverImage && <img src={spec.coverImage} alt="" />}
          <input type="file" accept="image/*" onChange={(e) => pickImage(e.target.files[0], (u) => edit((d) => (d.coverImage = u)))} />
          {spec.coverImage && <button onClick={() => edit((d) => (d.coverImage = ''))}>Remove</button>}
        </div>
      </fieldset>

      <fieldset>
        <legend>Cover lines</legend>
        {(spec.headline || []).map((h, i) => (
          <div className="item" key={i}>
            <Bi value={h} onSet={(k, v) => edit((d) => (d.headline[i][k] = v))} />
            <button onClick={() => edit((d) => d.headline.splice(i, 1))}>✕</button>
          </div>
        ))}
        <button onClick={() => edit((d) => d.headline.push(empty()))}>+ Add line</button>
      </fieldset>

      <fieldset>
        <legend>Technical data table</legend>
        {(spec.keySpecs || []).map((k, i) => (
          <div className="item" key={i}>
            <div className="kv">
              <Bi value={k.label} placeholder="Label" onSet={(l, v) => edit((d) => (d.keySpecs[i].label[l] = v))} />
              <Bi value={k.value} placeholder="Value" onSet={(l, v) => edit((d) => (d.keySpecs[i].value[l] = v))} />
            </div>
            <button onClick={() => edit((d) => d.keySpecs.splice(i, 1))}>✕</button>
          </div>
        ))}
        <button onClick={() => edit((d) => d.keySpecs.push({ label: empty(), value: empty() }))}>+ Add row</button>
      </fieldset>

      {(spec.sections || []).map((s, si) => (
        <fieldset key={si} className="sec">
          <legend>Section {si + 1}</legend>
          <div className="sec-tools">
            <button onClick={() => edit((d) => move(d.sections, si, -1))}>↑</button>
            <button onClick={() => edit((d) => move(d.sections, si, 1))}>↓</button>
            <button onClick={() => edit((d) => d.sections.splice(si, 1))}>Delete section</button>
          </div>
          <Bi value={s.title} placeholder="Section title" onSet={(k, v) => edit((d) => (d.sections[si].title[k] = v))} />
          {(s.items || []).map((it, ii) => (
            <div className="item" key={ii}>
              <Bi multiline value={it} onSet={(k, v) => edit((d) => (d.sections[si].items[ii][k] = v))} />
              <div className="col">
                <button onClick={() => edit((d) => move(d.sections[si].items, ii, -1))}>↑</button>
                <button onClick={() => edit((d) => move(d.sections[si].items, ii, 1))}>↓</button>
                <button onClick={() => edit((d) => d.sections[si].items.splice(ii, 1))}>✕</button>
              </div>
            </div>
          ))}
          <button onClick={() => edit((d) => d.sections[si].items.push(empty()))}>+ Add item</button>
        </fieldset>
      ))}
      <button className="wide" onClick={() => edit((d) => d.sections.push({ title: empty(), items: [empty()] }))}>
        + Add section
      </button>

      <fieldset>
        <legend>Photos &amp; drawings</legend>
        {(spec.gallery || []).map((g, i) => (
          <div className="item" key={i}>
            <div className="kv">
              {g.src && <img className="thumb" src={g.src} alt="" />}
              <Bi value={g.caption} placeholder="Caption" onSet={(k, v) => edit((d) => ((d.gallery[i].caption ??= empty())[k] = v))} />
            </div>
            <button onClick={() => edit((d) => d.gallery.splice(i, 1))}>✕</button>
          </div>
        ))}
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            pickImage(e.target.files[0], (u) => edit((d) => d.gallery.push({ src: u, caption: empty() })));
            e.target.value = '';
          }}
        />
      </fieldset>
    </div>
  );
}
