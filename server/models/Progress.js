const mongoose = require('mongoose');

// One document per (user, course). Tracks completed lessons and quiz scores.
const progressSchema = new mongoose.Schema({
  user: { type: String, required: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  completedLessons: [{ type: String }],
  quizScores: { type: mongoose.Schema.Types.Mixed, default: {} }, // { lessonKey: { correct, total } }
  lastLesson: { type: String, default: '' },
}, { timestamps: true });

progressSchema.index({ user: 1, course: 1 }, { unique: true });

module.exports = mongoose.model('Progress', progressSchema);
