const mongoose = require('mongoose');

const chunk = new mongoose.Schema({
  id: { type: String, required: true },
  page: { type: Number, required: true },
  offset: { type: Number, required: true },
  text: { type: String, required: true },
}, { _id: false });
const schema = new mongoose.Schema({
  owner: { type: String, required: true },
  courseId: { type: String, required: true },
  slot: { type: Number, required: true },
  digest: { type: String, required: true },
  name: { type: String, required: true },
  size: { type: Number, required: true },
  bytes: { type: Buffer, required: true, select: false },
  status: { type: String, enum: ['queued', 'indexing', 'ready', 'failed', 'deleting'], default: 'queued' },
  version: { type: String, required: true },
  mode: String,
  chunks: { type: [chunk], select: false, default: [] },
  progress: { type: Number, default: 0 },
  chunkCount: { type: Number, default: 0 },
  failure: String,
}, { timestamps: true });
schema.index({ owner: 1, slot: 1 }, { unique: true });
schema.index({ owner: 1, courseId: 1, digest: 1 }, { unique: true });
schema.index({ owner: 1, courseId: 1, status: 1 });
module.exports = mongoose.model('KnowledgeDocument', schema);
