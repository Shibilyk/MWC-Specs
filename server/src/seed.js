import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Spec from './models/Spec.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(__dirname, '../seed');

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mwc_specs');
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const exists = await Spec.findOne({ 'model.en': data.model.en });
  if (exists) console.log(`skip  ${data.model.en} (already exists)`);
  else {
    await Spec.create(data);
    console.log(`added ${data.model.en}`);
  }
}
await mongoose.disconnect();
