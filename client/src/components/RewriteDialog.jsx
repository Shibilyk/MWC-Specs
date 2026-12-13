import React, { useState } from 'react';

const EXAMPLE =
  'Change body capacity from 22 cubic yard to 16 cubic yard and update the model to MWC-RLC16.';

export default function RewriteDialog({ hasContent, modelName, onClose, onRewrite, busy }) {
  const [instruction, setInstruction] = useState('');

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>✨ AI Rewrite</h3>
        <p className="hint">
          Describe a small edit for <b>{modelName || 'this spec'}</b> (e.g., body capacity, oil tank size, steel
          thickness). Only the matching English and Arabic lines will be rewritten — all other parts stay untouched.
        </p>
        {!hasContent && (
          <p className="hint" style={{ color: '#c45' }}>
            Open a specification from the sidebar or add fields first before rewriting.
          </p>
        )}
        <textarea
          rows={5}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder={EXAMPLE}
          autoFocus
        />
        <div className="row-btns">
          <button onClick={onClose}>Cancel</button>
          <button
            className="primary"
            disabled={busy || !hasContent || instruction.trim().length < 3}
            onClick={() => onRewrite(instruction)}
          >
            Rewrite matching parts
          </button>
        </div>
      </div>
    </div>
  );
}
