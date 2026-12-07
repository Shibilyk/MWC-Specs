import mongoose from 'mongoose';

const BiSchema = new mongoose.Schema(
  { en: { type: String, default: '' }, ar: { type: String, default: '' } },
  { _id: false }
);
const bi = { type: BiSchema, default: () => ({}) };

const SpecSchema = new mongoose.Schema(
  {
    title: bi,
    model: bi,
    truckType: { type: String, default: '' },
    revision: { type: String, default: 'R.1' },
    year: { type: Number },
    headline: [BiSchema],
    keySpecs: [{ _id: false, label: bi, value: bi }],
    sections: [{ _id: false, title: bi, items: [BiSchema] }],
    gallery: [{ _id: false, src: String, caption: bi }],
    coverImage: { type: String, default: '' },
    reviewNotes: [String]
  },
  { timestamps: true }
);

export default mongoose.model('Spec', SpecSchema);
