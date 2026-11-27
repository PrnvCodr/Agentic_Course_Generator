/**
 * Database context tool — fetches user progress & course hierarchy from MongoDB.
 * Used by the TutorAgent for grounded, context-aware responses.
 */
const mongoose = require('mongoose');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');

function isDbReady() {
  return mongoose.connection.readyState === 1;
}

/**
 * Fetch the full course hierarchy for context.
 * @param {string} courseId
 * @returns {Promise<Object|null>}
 */
async function getCourseContext(courseId) {
  if (!isDbReady() || !mongoose.Types.ObjectId.isValid(courseId)) return null;

  try {
    const course = await Course.findById(courseId)
      .populate({ path: 'modules', populate: { path: 'lessons', select: 'title objectives order' } })
      .lean();
    return course;
  } catch (err) {
    console.error('[dbContextTool] getCourseContext error:', err.message);
    return null;
  }
}

/**
 * Fetch user progress for a course.
 * @param {string} userId
 * @param {string} courseId
 * @returns {Promise<Object|null>}
 */
async function getUserProgress(userId, courseId) {
  if (!isDbReady() || !mongoose.Types.ObjectId.isValid(courseId)) return null;

  try {
    const progress = await Progress.findOne({ user: userId, course: courseId }).lean();
    return progress;
  } catch (err) {
    console.error('[dbContextTool] getUserProgress error:', err.message);
    return null;
  }
}

/**
 * Fetch a specific lesson's content.
 * @param {string} lessonId
 * @returns {Promise<Object|null>}
 */
async function getLessonContent(lessonId) {
  if (!isDbReady() || !mongoose.Types.ObjectId.isValid(lessonId)) return null;

  try {
    return await Lesson.findById(lessonId).lean();
  } catch (err) {
    console.error('[dbContextTool] getLessonContent error:', err.message);
    return null;
  }
}

/**
 * Get summaries of all lessons in a course (for lesson continuity).
 * @param {string} courseId
 * @returns {Promise<{ moduleTitle: string, lessonTitle: string, objectives: string[] }[]>}
 */
async function getCourseLessonSummaries(courseId) {
  if (!isDbReady() || !mongoose.Types.ObjectId.isValid(courseId)) return [];

  try {
    const course = await Course.findById(courseId)
      .populate({
        path: 'modules',
        populate: { path: 'lessons', select: 'title objectives isEnriched order' },
      })
      .lean();

    if (!course) return [];

    const summaries = [];
    for (const mod of course.modules || []) {
      for (const lesson of mod.lessons || []) {
        if (lesson.isEnriched) {
          summaries.push({
            moduleTitle: mod.title,
            lessonTitle: lesson.title,
            objectives: lesson.objectives || [],
          });
        }
      }
    }
    return summaries;
  } catch (err) {
    console.error('[dbContextTool] getCourseLessonSummaries error:', err.message);
    return [];
  }
}

module.exports = { getCourseContext, getUserProgress, getLessonContent, getCourseLessonSummaries };
