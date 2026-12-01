const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  creator: { type: String, required: true, default: 'anonymous' },
  modules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Module' }],
  tags: [{ type: String, trim: true }],
  draft: { type: Boolean, default: false },
  deleting: { type: Boolean, default: false },
  citations: { type: [mongoose.Schema.Types.Mixed], default: [] },
  prompt: { type: String, default: '' },
}, { timestamps: true });

courseSchema.index({ creator: 1, createdAt: -1 });

module.exports = mongoose.model('Course', courseSchema);
