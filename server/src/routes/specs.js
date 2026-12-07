import { Router } from 'express';
import Spec from '../models/Spec.js';

const router = Router();
const strip = ({ _id, __v, createdAt, updatedAt, ...rest }) => rest;

router.get('/', async (_req, res) => {
  res.json(await Spec.find({}, 'title model truckType updatedAt').sort({ updatedAt: -1 }).lean());
});

router.get('/:id', async (req, res) => {
  const doc = await Spec.findById(req.params.id).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.post('/', async (req, res) => {
  const doc = await Spec.create(strip(req.body));
  res.status(201).json(doc);
});

router.put('/:id', async (req, res) => {
  const doc = await Spec.findByIdAndUpdate(req.params.id, strip(req.body), { new: true, overwrite: true, runValidators: true });
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', async (req, res) => {
  await Spec.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;
