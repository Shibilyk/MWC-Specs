import { Router } from 'express';
import { renderSpecHtml } from '../templates/specTemplate.js';
import { renderSpecPdf } from '../services/pdf.js';

const router = Router();

router.post('/html', (req, res) => {
  const { spec, lang } = req.body || {};
  if (!spec) return res.status(400).json({ error: 'spec is required' });
  res.type('html').send(renderSpecHtml(spec, lang));
});

router.post('/pdf', async (req, res) => {
  try {
    const { spec, lang } = req.body || {};
    if (!spec) return res.status(400).json({ error: 'spec is required' });
    const pdf = await renderSpecPdf(spec, lang);
    const name = `${(spec.model?.en || 'spec').replace(/[^\w.-]+/g, '_')}_${lang || 'both'}.pdf`;
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${name}"` });
    res.send(pdf);
  } catch (err) {
    console.error('[pdf]', err);
    res.status(500).json({ error: `PDF generation failed: ${err.message}` });
  }
});

export default router;
