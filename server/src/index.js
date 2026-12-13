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
if (process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
  delete process.env.GEMINI_API_KEY;
}
const envFile = path.resolve(__dirname, '../../.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}
const app = express();

app.use(cors());
app.use(express.json({ limit: '40mb' }));

app.use('/api/specs', specs);
app.use('/api/ai', ai);
app.use('/api/render', render);
app.get('/api/truck-types', (_req, res) => res.json(truckTypes));
app.get('/api/health', (_req, res) =>
  res.json({ ok: true, ai: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') })
);

// Serve the built React app in production
const dist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  if (
    err.name === 'MongooseError' ||
    err.name === 'MongoNetworkError' ||
    (err.message && err.message.includes('buffering timed out'))
  ) {
    console.warn('[AI Studio] Database offline — returning mock empty response');
    if (req.method === 'GET') {
      return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
    }
    return res.status(503).json({ error: 'Service temporarily unavailable (database offline)' });
  }
  console.error(err);
  res.status(500).json({ error: err.message || 'Server error' });
});

const PORT = Number(process.env.PORT && process.env.PORT !== '8080' ? process.env.PORT : 3000);
mongoose.set('bufferCommands', false);
mongoose
  .connect(process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mwc_specs', {
    serverSelectionTimeoutMS: 2000
  })
  .then(() => console.log('Connected to MongoDB'))
  .catch((e) => {
    console.warn('MongoDB not connected — using in-memory spec store:', e.message);
  });

app.listen(PORT, '0.0.0.0', () => {
  console.log(`MWC Spec Studio API on http://0.0.0.0:${PORT}`);
});
