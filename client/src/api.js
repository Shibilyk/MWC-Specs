const JSON_HDR = { 'Content-Type': 'application/json' };

async function check(r) {
  if (!r.ok) {
    let msg = r.statusText;
    try {
      msg = (await r.json()).error || msg;
    } catch {}
    throw new Error(msg);
  }
  return r;
}
const json = async (r) => (await check(r)).json();
const post = (url, body) => fetch(url, { method: 'POST', headers: JSON_HDR, body: JSON.stringify(body) });

export const api = {
  list: () => fetch('/api/specs').then(json),
  get: (id) => fetch(`/api/specs/${id}`).then(json),
  save: (s) =>
    fetch(s._id ? `/api/specs/${s._id}` : '/api/specs', {
      method: s._id ? 'PUT' : 'POST',
      headers: JSON_HDR,
      body: JSON.stringify(s)
    }).then(json),
  remove: (id) => fetch(`/api/specs/${id}`, { method: 'DELETE' }).then(json),

  truckTypes: () => fetch('/api/truck-types').then(json),
  generate: (prompt, base, truckType) => post('/api/ai/generate', { prompt, base, truckType }).then(json),
  rewrite: (spec, instruction) => post('/api/ai/rewrite', { spec, instruction }).then(json),
  translate: (spec, mode) => post('/api/ai/translate', { spec, mode }).then(json),
  importPdf: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return fetch('/api/ai/import-pdf', { method: 'POST', body: fd }).then(json);
  },

  html: async (spec, lang) => (await check(await post('/api/render/html', { spec, lang }))).text(),
  pdf: async (spec, lang) => (await check(await post('/api/render/pdf', { spec, lang }))).blob()
};

// Downscale an image file to a JPEG data URL (keeps Mongo documents small)
export function fileToDataUrl(file, maxW = 1600, quality = 0.86) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    img.src = url;
  });
}
