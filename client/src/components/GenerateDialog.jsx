import React, { useState } from 'react';

const EXAMPLE =
  'Rear loading refuse compactor, 16 cubic yard, mounted on a 4x2 chassis. Hydraulic winch 12,000 lbs, aluminium rear curtain, ' +
  'body floor 5 mm S500MC, sides 4 mm S355JR, 150-liter oil tank. Saudi market (SASO side barriers).';

export default function GenerateDialog({ hasCurrent, types = [], currentType = '', onClose, onGenerate, busy }) {
  const [prompt, setPrompt] = useState('');
  const [truckType, setTruckType] = useState(currentType || '');
  const [useBase, setUseBase] = useState(true);

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>✨ AI Auto-Spec</h3>
        <p className="hint">
          Describe the new product. Include every figure you know — the AI never invents numbers; unknown values are
          marked <b>[TBC]</b> and listed for review.
        </p>
        <label className="chk">
          Truck type
          <select value={truckType} onChange={(e) => setTruckType(e.target.value)}>
            <option value="">— choose —</option>
            {types.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name.en} · {t.name.ar}
              </option>
            ))}
          </select>
        </label>
        <textarea
          rows={7}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={EXAMPLE}
          autoFocus
        />
        {hasCurrent && (
          <label className="chk">
            <input type="checkbox" checked={useBase} onChange={(e) => setUseBase(e.target.checked)} />
            Use the spec currently open as the company standard (structure, tone, wording)
          </label>
        )}
        <div className="row-btns">
          <button onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy || prompt.trim().length < 5} onClick={() => onGenerate(prompt, hasCurrent && useBase, truckType)}>
            Generate English + Arabic spec
          </button>
        </div>
      </div>
    </div>
  );
}
