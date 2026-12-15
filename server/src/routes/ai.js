import { Router } from 'express';
import multer from 'multer';
import { generateSpec, translateSpec, importPdf, rewriteSpec } from '../services/ai.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

const uploadPdf = (req, res, next) =>
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'PDF is larger than 20 MB. Please compress or split it.' : err.message;
    return res.status(400).json({ error: msg || 'Upload failed.' });
  });

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    console.error('[ai]', err);
    const rawMsg = err?.message || '';
    const isInvalidKey =
      err?.status === 401 ||
      err?.status === 403 ||
      rawMsg.includes('API_KEY_INVALID') ||
      rawMsg.includes('API key not valid') ||
      rawMsg.includes('GEMINI_API_KEY');
    let msg = rawMsg || 'AI request failed';
    if (isInvalidKey) {
      msg = 'Invalid or missing GEMINI_API_KEY. Please configure a valid Gemini API key in Settings > Secrets.';
    } else if (rawMsg.startsWith('{')) {
      try {
        msg = JSON.parse(rawMsg)?.error?.message || msg;
      } catch {}
    }
    res.status(err?.status && err.status < 600 ? err.status : 500).json({ error: msg });
  });

// Auto-spec maker: prompt (+ optional existing spec as the company-standard base)
router.post(
  '/generate',
  wrap(async (req, res) => {
    const { prompt, base, truckType } = req.body || {};
    if (!prompt || prompt.trim().length < 5) return res.status(400).json({ error: 'Please describe the product.' });
    res.json(await generateSpec({ prompt: prompt.trim(), base, truckType }));
  })
);

// Targeted AI rewrite: small edit (e.g. body capacity) without affecting unrelated sections
router.post(
  '/rewrite',
  wrap(async (req, res) => {
    const { spec, instruction } = req.body || {};
    if (!spec) return res.status(400).json({ error: 'spec is required' });
    if (!instruction || instruction.trim().length < 3) {
      return res.status(400).json({ error: 'Please describe the change you want to rewrite.' });
    }
    res.json(await rewriteSpec({ spec, instruction: instruction.trim() }));
  })
);

// AI translation: mode = fill (only empty fields) | en2ar | ar2en (overwrite the target side)
router.post(
  '/translate',
  wrap(async (req, res) => {
    const { spec, mode = 'fill' } = req.body || {};
    if (!spec) return res.status(400).json({ error: 'spec is required' });
    if (!['fill', 'en2ar', 'ar2en'].includes(mode)) return res.status(400).json({ error: 'invalid mode' });
    res.json(await translateSpec(spec, mode));
  })
);

// PDF reader: upload an existing spec PDF -> editable structured spec
router.post(
  '/import-pdf',
  uploadPdf,
  wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Attach a PDF file.' });
    const mime = (req.file.mimetype || '').toLowerCase();
    const isPdfMime = mime === 'application/pdf' || mime === 'application/x-pdf' || mime === 'application/octet-stream' || !mime;
    const isPdfExt = (req.file.originalname || '').toLowerCase().endsWith('.pdf');
    const hasMagic = req.file.buffer?.subarray(0, 5).toString('ascii') === '%PDF-';
    if (!hasMagic && !(isPdfMime && isPdfExt)) {
      return res.status(400).json({ error: 'Only valid PDF files are supported.' });
    }
    res.json(await importPdf(req.file.buffer));
  })
);

export default router;
