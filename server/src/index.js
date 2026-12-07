import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import specs from './routes/specs.js';
import ai from './routes/ai.js';
import render from './routes/render.js';
import { truckTypes } from './config/truckTypes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json({ limit: '40mb' }));

app.use('/api/specs', specs);
app.use('/api/ai', ai);
app.use('/api/render', render);
app.get('/api/truck-types', (_req, res) => res.json(truckTypes));
app.get('/api/health', (_req, res) => res.json({ ok: true, ai: !!process.env.GEMINI_API_KEY }));

// Serve the built React app in production
const dist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mwc_specs')
  .then(() => app.listen(PORT, () => console.log(`MWC Spec Studio API on http://localhost:${PORT}`)))
  .catch((e) => {
    console.error('MongoDB connection failed:', e.message);
    process.exit(1);
  });
  