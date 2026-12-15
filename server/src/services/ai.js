import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { getTruckType, truckTypes } from '../config/truckTypes.js';

const MODEL = process.env.AI_MODEL || 'gemini-4-hydrogen';
const FAST_MODEL = process.env.AI_FAST_MODEL || 'gemini-3.5-flash-lite';
let ai;
const getClient = () => {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    const err = new Error('Missing or unconfigured GEMINI_API_KEY. Please add a valid Gemini API key in Settings > Secrets.');
    err.status = 401;
    throw err;
  }
  return (ai ??= new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  }));
};

/* ---------- schema ---------- */
const bi = {
  type: Type.OBJECT,
  properties: { en: { type: Type.STRING }, ar: { type: Type.STRING } },
  required: ['en', 'ar']
};
const biList = { type: Type.ARRAY, items: bi };

export const SPEC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: bi,
    model: bi,
    headline: biList,
    keySpecs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { label: bi, value: bi },
        required: ['label', 'value']
      }
    },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { title: bi, items: biList },
        required: ['title', 'items']
      }
    },
    gallery: {
      type: Type.ARRAY,
      items: { type: Type.OBJECT, properties: { caption: bi }, required: ['caption'] }
    },
    reviewNotes: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
  required: ['title', 'model', 'headline', 'keySpecs', 'sections']
};

/* ---------- helpers ---------- */
// Flat, deterministic list of every bilingual {en, ar} field in a spec.
export function flatBi(spec) {
  const out = [];
  const add = (o) => {
    if (o) {
      o.en ??= '';
      o.ar ??= '';
      if (typeof o.en !== 'string') o.en = String(o.en);
      if (typeof o.ar !== 'string') o.ar = String(o.ar);
      out.push(o);
    }
  };
  if (!spec || typeof spec !== 'object') return out;
  add(spec.title);
  add(spec.model);
  (spec.headline || []).forEach(add);
  (spec.keySpecs || []).forEach((k) => {
    add(k.label);
    add(k.value);
  });
  (spec.sections || []).forEach((s) => {
    add(s.title);
    (s.items || []).forEach(add);
  });
  (spec.gallery || []).forEach((g) => add(g.caption));
  return out;
}

export function normalize(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    throw new Error('The AI result was not a valid specification object.');
  }
  spec.title ??= { en: '', ar: '' };
  spec.model ??= { en: '', ar: '' };
  spec.headline ??= [];
  spec.keySpecs ??= [];
  spec.sections ??= [];
  spec.gallery ??= [];
  spec.reviewNotes ??= [];
  spec.revision ??= 'R.1';
  spec.coverImage ??= '';
  flatBi(spec);
  return spec;
}

const hasEmpty = (spec) => flatBi(spec).some((b) => !b.en.trim() || !b.ar.trim());

// Strip heavy fields (images) before sending a spec to the model.
const slim = (spec) => ({
  title: spec.title,
  model: spec.model,
  headline: spec.headline,
  keySpecs: spec.keySpecs,
  sections: spec.sections,
  gallery: (spec.gallery || []).map((g) => ({ caption: g.caption }))
});

async function callStructured({
  systemInstruction,
  contents,
  schema = SPEC_SCHEMA,
  model = MODEL,
  thinkingLevel = ThinkingLevel.LOW
}) {
  const client = getClient();
  const isRetryable = (err) => {
    const s = err?.status;
    const m = err?.message || '';
    return s === 503 || s === 429 || m.includes('UNAVAILABLE') || m.includes('high demand');
  };

  const runAttempt = (m, tLevel) =>
    client.models.generateContent({
      model: m,
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: schema,
        thinkingConfig: { thinkingLevel: tLevel }
      }
    });

  let res;
  try {
    res = await runAttempt(model, thinkingLevel);
  } catch (err) {
    if (!isRetryable(err)) throw err;
    await new Promise((r) => setTimeout(r, 1200));
    const fallbackModel = model === FAST_MODEL ? MODEL : FAST_MODEL;
    const fallbackThinking = fallbackModel === FAST_MODEL ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
    try {
      res = await runAttempt(model, thinkingLevel);
    } catch (err2) {
      if (!isRetryable(err2)) throw err2;
      res = await runAttempt(fallbackModel, fallbackThinking);
    }
  }

  if (!res.text) {
    throw new Error('The AI did not return a structured result. Please try again.');
  }

  try {
    return JSON.parse(res.text);
  } catch {
    throw new Error('The AI returned invalid JSON. Please try again.');
  }
}

/* ---------- prompts ---------- */
const HOUSE_STYLE = `
You write standard technical specification sheets for Metal Work Co. (شركة تصنيع المعادن), a Saudi manufacturer of
refuse compactors and truck bodies. Every text field is bilingual: "en" (English) and "ar" (Arabic).

STYLE
- Short, factual, spec-sheet phrasing. One idea per bullet. No marketing fluff, no trailing full stops needed.
- English: sentence case, technical register. Headline lines are short and UPPER-CASE-friendly (e.g. "CAPACITY 22 CUBIC YARD").
- Arabic: clear Modern Standard Arabic, technical register, natural (not word-for-word) phrasing.
  Keep material grades, standards and codes in Latin characters (S500MC, S355JR, SASO, PTO, LED).
  Use Western digits (0-9) for numbers and units.
- Item i in "en" and item i in "ar" MUST be the same statement (rows are shown side by side).
- Master-template section order: General Features, Body Features, any type-specific sections (e.g. Hydraulic System, Hopper), Accessories, Finishing
  (use whatever sections fit the product; do not force empty ones).
- keySpecs: 6-12 rows of the most important measurable data (label + value), values bilingual.
- headline: 3-4 short lines shown on the cover under the product title (capacity, key equipment...).

ACCURACY — IMPORTANT
- Use ONLY facts, figures, grades and dimensions that the user supplied or that appear in the reference material.
- Never invent numbers. If a needed value is unknown, write "[TBC]" in English and "[يحدد لاحقاً]" in Arabic and add a
  short note to "reviewNotes" explaining what must be confirmed.
- Add reviewNotes for anything a human engineer should double-check.
`;

const GENERATE_SYSTEM = `${HOUSE_STYLE}
TASK: Produce a complete new specification sheet from the user's request. If an existing company standard spec is supplied,
follow its structure, section names, tone and level of detail, but change content to match the new product.`;

const TRANSLATE_SYSTEM = `${HOUSE_STYLE}
TASK: You receive a spec JSON where some "en" or "ar" strings are empty. Return the SAME structure with the SAME number
of items in the SAME order, filling every empty string with a faithful, natural translation of its counterpart.
Where both are present, copy them unchanged. If a model name has no Arabic yet, transliterate it into Arabic letters
(e.g. MWC-RLC22 -> ام دبليو سي - ار ال سي 22). Do not add or remove items. Leave reviewNotes empty unless you notice a
real mismatch between the two languages.`;

const TRUCK_TYPE_KEYS = truckTypes.map((t) => `${t.key} (${t.name.en})`).join(', ');

const IMPORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    truckType: { type: Type.STRING },
    title: bi,
    model: bi,
    revision: { type: Type.STRING },
    year: { type: Type.INTEGER },
    headline: biList,
    keySpecs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { label: bi, value: bi },
        required: ['label', 'value']
      }
    },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { title: bi, items: biList },
        required: ['title', 'items']
      }
    },
    reviewNotes: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
  required: ['title', 'model', 'headline', 'keySpecs', 'sections']
};

const IMPORT_SYSTEM = `${HOUSE_STYLE}
TASK: Read the attached specification-sheet PDF (it may be English, Arabic, or bilingual; visually inspect every page,
because extracted PDF Arabic text can be scrambled). Reproduce its content faithfully and completely as structured data:
- Keep the original wording and include EVERY section and EVERY bullet point from all pages — do NOT summarize, merge, or skip items.
- Preserve the exact visual top-to-bottom order of sections on each page (from page 1 through the last page).
- Pair each English bullet with its Arabic counterpart so item i in "en" matches item i in "ar". If one language is missing in the PDF for any field, translate it faithfully into the missing language and note that in "reviewNotes".
- Cover lines: put the product title in "title", the model code (without the "MODEL :" / "طراز :" prefix) in "model", and the remaining cover bullet lines in "headline".
- Technical data table ("keySpecs"): ONLY populate "keySpecs" if the PDF explicitly contains a Technical Data / Specifications table. If the PDF only has bulleted feature sections and no key-value table, return "keySpecs": [] — do NOT invent or duplicate bullet items into "keySpecs".
- Set "truckType" to the best matching key from: ${TRUCK_TYPE_KEYS}, or "" if none fits.
- Set "revision" (e.g. "R.1") and "year" (e.g. 2026) if visible in the footer.
- Do NOT include contact/branch details, page numbers, or the "subject to change" disclaimer — they are added automatically.`;

/* ---------- public API ---------- */
export async function generateSpec({ prompt, base, truckType }) {
  const parts = [`REQUEST:\n${prompt}`];
  const preset = getTruckType(truckType);
  if (preset) {
    parts.push(
      `TRUCK TYPE: ${preset.name.en} / ${preset.name.ar}\nUse EXACTLY these section titles (English and Arabic) in this order, skipping a section only if it truly does not apply:\n${JSON.stringify(preset.sections)}\nSet the title field to the truck type name unless the request says otherwise.`
    );
  }
  if (base) {
    parts.push(
      `EXISTING COMPANY STANDARD SPEC (follow its structure and tone; do not copy figures that do not apply):\n${JSON.stringify(slim(base))}`
    );
  }

  let spec = await callStructured({
    systemInstruction: GENERATE_SYSTEM,
    contents: parts.join('\n\n')
  });
  normalize(spec);
  if (hasEmpty(spec)) spec = await translateSpec(spec, 'fill');
  return spec;
}

export async function translateSpec(spec, mode = 'fill') {
  normalize(spec);
  if (mode === 'fill' && !hasEmpty(spec)) return spec;

  const work = structuredClone(spec);
  const refs = flatBi(work);
  if (mode === 'en2ar') refs.forEach((r) => (r.ar = ''));
  if (mode === 'ar2en') refs.forEach((r) => (r.en = ''));

  const counts = `Preserve exact array lengths: headline=${work.headline.length}, keySpecs=${work.keySpecs.length}, sections=${work.sections.length} (items per section: [${work.sections.map((s) => (s.items || []).length).join(', ')}]), gallery=${work.gallery.length}.`;
  const out = await callStructured({
    systemInstruction: TRANSLATE_SYSTEM,
    contents: `${counts}\n\n${JSON.stringify(slim(work))}`
  });

  const orig = flatBi(spec);
  const got = flatBi(out);
  if (orig.length !== got.length) {
    throw new Error('Translation changed the number of items. Nothing was modified — please retry.');
  }
  orig.forEach((o, i) => {
    const g = got[i];
    if (mode === 'en2ar') o.ar = g.ar;
    else if (mode === 'ar2en') o.en = g.en;
    else {
      o.en = o.en.trim() ? o.en : g.en;
      o.ar = o.ar.trim() ? o.ar : g.ar;
    }
  });
  return spec;
}

export async function importPdf(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    const err = new Error('The uploaded file is not a valid PDF.');
    err.status = 400;
    throw err;
  }
  if (buffer.length > 20 * 1024 * 1024) {
    const err = new Error('PDF is larger than 20 MB. Please compress or split it before importing.');
    err.status = 400;
    throw err;
  }

  let spec = await callStructured({
    systemInstruction: IMPORT_SYSTEM,
    schema: IMPORT_SCHEMA,
    model: FAST_MODEL,
    thinkingLevel: ThinkingLevel.MINIMAL,
    contents: [
      {
        inlineData: {
          mimeType: 'application/pdf',
          data: buffer.toString('base64')
        }
      },
      'Extract every section and bullet from this specification sheet PDF accurately.'
    ]
  });

  normalize(spec);
  if (spec.truckType && !getTruckType(spec.truckType)) spec.truckType = '';
  spec.gallery = (spec.gallery || []).filter((g) => g && g.src);
  if (hasEmpty(spec)) spec = await translateSpec(spec, 'fill');
  return spec;
}

const REWRITE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: bi,
    model: bi,
    headlineEdits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.INTEGER },
          en: { type: Type.STRING },
          ar: { type: Type.STRING }
        },
        required: ['index', 'en', 'ar']
      }
    },
    keySpecEdits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.INTEGER },
          label: bi,
          value: bi
        },
        required: ['index', 'label', 'value']
      }
    },
    sectionTitleEdits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sectionIndex: { type: Type.INTEGER },
          en: { type: Type.STRING },
          ar: { type: Type.STRING }
        },
        required: ['sectionIndex', 'en', 'ar']
      }
    },
    sectionItemEdits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sectionIndex: { type: Type.INTEGER },
          itemIndex: { type: Type.INTEGER },
          en: { type: Type.STRING },
          ar: { type: Type.STRING }
        },
        required: ['sectionIndex', 'itemIndex', 'en', 'ar']
      }
    },
    galleryCaptionEdits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.INTEGER },
          en: { type: Type.STRING },
          ar: { type: Type.STRING }
        },
        required: ['index', 'en', 'ar']
      }
    },
    reviewNotes: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
  required: ['headlineEdits', 'keySpecEdits', 'sectionItemEdits', 'reviewNotes']
};

const REWRITE_SYSTEM = `${HOUSE_STYLE}
TASK: You are performing a small, surgical rewrite on an existing specification sheet.
You receive the current indexed specification JSON and an EDIT REQUEST from the engineer.
- Change ONLY the specific fields/items that must change to satisfy the EDIT REQUEST (for example: updating body capacity, model code, thickness, tank volume, or a specific bullet).
- Return ONLY the modified entries in headlineEdits, keySpecEdits, sectionTitleEdits, sectionItemEdits, galleryCaptionEdits, and (only if they changed) title / model.
- Do NOT include unchanged items in any edit array — leaving them out guarantees the rest of the specification stays 100% untouched.
- Whenever you edit an item, provide BOTH "en" and "ar" updated consistently in the same technical register, preserving all surrounding wording that did not change.`;

export async function rewriteSpec({ spec, instruction }) {
  const work = structuredClone(spec);
  normalize(work);

  const indexed = {
    title: work.title,
    model: work.model,
    headline: work.headline.map((h, index) => ({ index, en: h.en, ar: h.ar })),
    keySpecs: work.keySpecs.map((k, index) => ({ index, label: k.label, value: k.value })),
    sections: work.sections.map((s, sectionIndex) => ({
      sectionIndex,
      title: s.title,
      items: (s.items || []).map((it, itemIndex) => ({ itemIndex, en: it.en, ar: it.ar }))
    })),
    gallery: work.gallery.map((g, index) => ({ index, caption: g.caption }))
  };

  const patch = await callStructured({
    systemInstruction: REWRITE_SYSTEM,
    contents: `EDIT REQUEST:\n${instruction}\n\nCURRENT INDEXED SPEC:\n${JSON.stringify(indexed)}`,
    schema: REWRITE_SCHEMA
  });

  if (patch.title && (patch.title.en?.trim() || patch.title.ar?.trim())) {
    work.title = {
      en: patch.title.en?.trim() ? String(patch.title.en) : work.title.en,
      ar: patch.title.ar?.trim() ? String(patch.title.ar) : work.title.ar
    };
  }
  if (patch.model && (patch.model.en?.trim() || patch.model.ar?.trim())) {
    work.model = {
      en: patch.model.en?.trim() ? String(patch.model.en) : work.model.en,
      ar: patch.model.ar?.trim() ? String(patch.model.ar) : work.model.ar
    };
  }
  for (const e of patch.headlineEdits || []) {
    if (Number.isInteger(e.index) && work.headline[e.index]) {
      work.headline[e.index] = { en: String(e.en ?? ''), ar: String(e.ar ?? '') };
    }
  }
  for (const e of patch.keySpecEdits || []) {
    if (Number.isInteger(e.index) && work.keySpecs[e.index]) {
      work.keySpecs[e.index] = {
        label: { en: String(e.label?.en ?? work.keySpecs[e.index].label.en), ar: String(e.label?.ar ?? work.keySpecs[e.index].label.ar) },
        value: { en: String(e.value?.en ?? work.keySpecs[e.index].value.en), ar: String(e.value?.ar ?? work.keySpecs[e.index].value.ar) }
      };
    }
  }
  for (const e of patch.sectionTitleEdits || []) {
    if (Number.isInteger(e.sectionIndex) && work.sections[e.sectionIndex]) {
      work.sections[e.sectionIndex].title = { en: String(e.en ?? ''), ar: String(e.ar ?? '') };
    }
  }
  for (const e of patch.sectionItemEdits || []) {
    const sec = Number.isInteger(e.sectionIndex) ? work.sections[e.sectionIndex] : null;
    if (sec && Array.isArray(sec.items) && Number.isInteger(e.itemIndex) && sec.items[e.itemIndex]) {
      sec.items[e.itemIndex] = { en: String(e.en ?? ''), ar: String(e.ar ?? '') };
    }
  }
  for (const e of patch.galleryCaptionEdits || []) {
    if (Number.isInteger(e.index) && work.gallery[e.index]) {
      work.gallery[e.index].caption = { en: String(e.en ?? ''), ar: String(e.ar ?? '') };
    }
  }
  if (Array.isArray(patch.reviewNotes) && patch.reviewNotes.length > 0) {
    work.reviewNotes = patch.reviewNotes;
  }

  return work;
}