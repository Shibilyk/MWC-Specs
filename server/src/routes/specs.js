import { Router } from 'express';
import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Spec from '../models/Spec.js';

const router = Router();
const strip = ({ _id, __v, createdAt, updatedAt, ...rest }) => rest;

// In-memory fallback store when MongoDB is offline (pre-seeded from server/seed/*.json)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedDir = path.resolve(__dirname, '../../seed');
const memStore = new Map();

try {
  if (fs.existsSync(seedDir)) {
    for (const f of fs.readdirSync(seedDir).filter((x) => x.endsWith('.json'))) {
      const data = JSON.parse(fs.readFileSync(path.join(seedDir, f), 'utf8'));
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      memStore.set(id, { ...data, _id: id, createdAt: now, updatedAt: now });
    }
  }
} catch (err) {
  console.warn('[specs] Failed to load seed files:', err.message);
}

const isDbConnected = () => mongoose.connection.readyState === 1;

router.get('/', async (_req, res) => {
  if (!isDbConnected()) {
    const list = Array.from(memStore.values())
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map(({ _id, title, model, truckType, updatedAt }) => ({ _id, title, model, truckType, updatedAt }));
    return res.json(list);
  }
  res.json(await Spec.find({}, 'title model truckType updatedAt').sort({ updatedAt: -1 }).lean());
});

router.get('/:id', async (req, res) => {
  if (!isDbConnected()) {
    const doc = memStore.get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    return res.json(doc);
  }
  const doc = await Spec.findById(req.params.id).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.post('/', async (req, res) => {
  if (!isDbConnected()) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const doc = { ...strip(req.body), _id: id, createdAt: now, updatedAt: now };
    memStore.set(id, doc);
    return res.status(201).json(doc);
  }
  const doc = await Spec.create(strip(req.body));
  res.status(201).json(doc);
});

router.put('/:id', async (req, res) => {
  if (!isDbConnected()) {
    const existing = memStore.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const doc = {
      ...strip(req.body),
      _id: req.params.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString()
    };
    memStore.set(req.params.id, doc);
    return res.json(doc);
  }
  const doc = await Spec.findByIdAndUpdate(req.params.id, strip(req.body), { new: true, overwrite: true, runValidators: true });
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', async (req, res) => {
  if (!isDbConnected()) {
    memStore.delete(req.params.id);
    return res.json({ ok: true });
  }
  await Spec.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;

