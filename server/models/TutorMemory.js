const mongoose = require('mongoose');

const message = new mongoose.Schema({
  question: String, reply: String, citations: [mongoose.Schema.Types.Mixed],
  topics: [String], createdAt: Date,
}, { _id: false });
const schema = new mongoose.Schema({
  owner: { type: String, required: true },
  courseId: { type: String, required: true },
  turns: { type: [message], default: [] },
  preferences: {
    experience: { type: String, default: 'beginner' },
    style: { type: String, default: 'examples' },
  },
}, { timestamps: true });
schema.index({ owner: 1, courseId: 1 }, { unique: true });
module.exports = mongoose.model('TutorMemory', schema);
