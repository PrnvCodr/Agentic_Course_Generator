const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  _id: String,
  owner: { type: String, required: true },
  courseId: { type: String, required: true },
  runId: String,
  revision: String,
  topic: { type: String, required: true },
  status: { type: String, default: 'queued' },
  timeline: { type: [mongoose.Schema.Types.Mixed], default: [] },
  course: mongoose.Schema.Types.Mixed,
  usage: mongoose.Schema.Types.Mixed,
  error: String,
  code: String,
  expiresAt: { type: Date, expires: 0 },
}, { timestamps: true });
schema.index({ owner: 1, courseId: 1 });
module.exports = mongoose.model('CourseGeneration', schema);
