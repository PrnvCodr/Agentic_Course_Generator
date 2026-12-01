const mongoose = require('mongoose');
const Course = require('../models/Course');
const Progress = require('../models/Progress');

const dbReady = () => mongoose.connection.readyState === 1;
const getUser = (req) => req.auth.payload.sub;

/**
 * GET /api/progress — all progress rows for the current user.
 */
const getAllProgress = async (req, res, next) => {
  try {
    if (!dbReady()) return res.json({ success: true, progress: [] });
    const progress = await Progress.find({ user: getUser(req) });
    res.json({ success: true, progress });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/progress/:courseId — progress for a single course.
 */
const getCourseProgress = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    if (!dbReady() || !mongoose.Types.ObjectId.isValid(courseId)) {
      return res.json({ success: true, progress: null });
    }
    if (!await Course.exists({ _id: courseId, creator: getUser(req) })) return res.status(404).json({ error: 'Course not found' });
    const progress = await Progress.findOne({ user: getUser(req), course: courseId });
    res.json({ success: true, progress });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/progress/:courseId — upsert progress. No-op (client keeps localStorage)
 * when there is no database or the id is a local-only course.
 */
const updateCourseProgress = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const { completedLessons, quizScores, lastLesson } = req.body;

    if (!dbReady() || !mongoose.Types.ObjectId.isValid(courseId)) {
      return res.json({ success: true, persisted: false });
    }

    if (!await Course.exists({ _id: courseId, creator: getUser(req) })) return res.status(404).json({ error: 'Course not found' });
    const update = {};
    if (Array.isArray(completedLessons)) update.completedLessons = completedLessons;
    if (quizScores && typeof quizScores === 'object') update.quizScores = quizScores;
    if (typeof lastLesson === 'string') update.lastLesson = lastLesson;

    const progress = await Progress.findOneAndUpdate(
      { user: getUser(req), course: courseId },
      { $set: update, $setOnInsert: { user: getUser(req), course: courseId } },
      { new: true, upsert: true }
    );
    res.json({ success: true, progress, persisted: true });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAllProgress, getCourseProgress, updateCourseProgress };
