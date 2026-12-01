const { generateCourseOutline, generateLessonContent } = require('../services/promptService');
const { runWorkflow } = require('../agents/workflows.ts');
const { ApiError, limit } = require('../ai/provider.ts');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const mongoose = require('mongoose');
const CourseGeneration = require('../models/CourseGeneration');
const KnowledgeDocument = require('../models/KnowledgeDocument');
const TutorMemory = require('../models/TutorMemory');
const Progress = require('../models/Progress');
const { removeDocument, ownedCourse } = require('../rag/documents.ts');
const { cached, scopedKey } = require('../infra/cache.ts');
const { lessonEvidence } = require('../tools/learning.ts');
const { documentRevision } = require('../agents/tutoring.ts');
const { retrieve } = require('../rag/retrieval.ts');

/**
 * POST /api/generate-course
 * Generates a course outline using AI (does NOT save to DB)
 */
const generateCourse = async (req, res, next) => {
  try {
    const { topic, courseId } = req.body;
    if (!topic || topic.trim().length < 3) {
      return res.status(400).json({ error: 'Please provide a valid topic (at least 3 characters)' });
    }

    if (req.demo) {
      const course = await generateCourseOutline(topic, { demo: true });
      return res.json({ success: true, course });
    }
    const scope = courseId ? { owner: req.auth.payload.sub, courseId } : undefined;
    const owner = req.auth.payload.sub;
    if (scope) await ownedCourse(scope);
    const revision = scope ? await documentRevision(scope) : 'open-topic';
    const key = scopedKey('course-outline', scope ?? { owner, courseId: 'open-topic' }, revision, topic);
    const answer = await cached(key, 300, () => runWorkflow('course', { query: topic, scope }), true);
    if (!answer.course) throw new ApiError(422, 'insufficient_evidence', answer.reply);
    res.json({ success: true, course: answer.course, usage: answer.usage });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/generate-lesson
 * Generates detailed lesson content using AI
 */
const generateLesson = async (req, res, next) => {
  try {
    const { courseTitle, moduleTitle, lessonTitle, courseId, lessonId } = req.body;
    if (!courseTitle || !moduleTitle || !lessonTitle) {
      return res.status(400).json({ error: 'courseTitle, moduleTitle, and lessonTitle are required' });
    }

    const scope = { owner: req.auth?.payload?.sub, courseId };
    let result;
    if (!req.demo && courseId && lessonId) {
      await lessonEvidence(scope, lessonId);
      const revision = await documentRevision(scope);
      const key = scopedKey('lesson', scope, revision, [lessonId, courseTitle, moduleTitle, lessonTitle]);
      result = await cached(key, 300, async () => {
        const { evidence } = revision ? await retrieve(scope, lessonTitle, 'hybrid', 4) : { evidence: [] };
        return generateLessonContent(courseTitle, moduleTitle, lessonTitle, { evidence });
      }, true);
    } else {
      result = await generateLessonContent(courseTitle, moduleTitle, lessonTitle, { demo: req.demo });
    }
    const lessonData = result;
    res.json({ success: true, lesson: lessonData });
  } catch (error) {
    next(error);
  }
};

const withCurriculum = { path: 'modules', populate: { path: 'lessons' } };

async function storeOutline(parameters, course) {
  const { title, description, tags, modules, prompt, citations } = parameters;
  const createdModules = [];
  const createdLessons = [];
  try {
    for (const [i, mod] of modules.entries()) {
      const module = await Module.create({ title: mod.title, course: course._id, order: i });
      createdModules.push(module._id);
      const lessons = await Lesson.insertMany(mod.lessons.map((lesson, j) => ({
        title: typeof lesson === 'string' ? lesson : lesson.title, module: module._id, order: j,
      })));
      createdLessons.push(...lessons.map(({ _id }) => _id));
      await Module.updateOne({ _id: module._id }, { lessons: lessons.map(({ _id }) => _id) });
    }
    const saved = await Course.findOneAndUpdate(
      { _id: course._id, creator: course.creator, draft: true, deleting: { $ne: true } },
      { title, description, tags, prompt, citations, modules: createdModules, draft: false },
      { new: true },
    );
    if (!saved) throw new ApiError(409, 'course_finalized', 'The course was already finalized or deleted.');
    return saved;
  } catch (error) {
    await Promise.allSettled([
      Lesson.deleteMany({ _id: { $in: createdLessons } }),
      Module.deleteMany({ _id: { $in: createdModules } }),
    ]);
    throw error;
  }
}

async function allowCourseCreation(creator) {
  if (await Course.countDocuments({ creator }) >= limit('MAX_COURSES_PER_USER', 35, 1, 50)) {
    throw new ApiError(413, 'course_limit', 'Your course library is full.');
  }
}

async function saveCourse(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) throw new ApiError(503, 'db_unavailable', 'The database is getting ready.');
    const creator = req.auth.payload.sub;
    await allowCourseCreation(creator);
    const course = await Course.create({ title: req.body.title, creator, draft: true });
    let saved;
    try {
      saved = await storeOutline({ ...req.body, citations: [] }, course);
    } catch (error) {
      await Course.deleteOne({ _id: course._id, creator, draft: true });
      throw error;
    }
    await saved.populate(withCurriculum);
    res.status(201).json({ success: true, course: saved });
  } catch (error) { next(error); }
}

async function createWorkspace(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) throw new ApiError(503, 'db_unavailable', 'The database is getting ready.');
    await allowCourseCreation(req.auth.payload.sub);
    const course = await Course.create({ title: req.body.topic, creator: req.auth.payload.sub, draft: true, prompt: req.body.topic });
    res.status(201).json({ course });
  } catch (error) { next(error); }
}

async function applyGeneration(req, res, next) {
  try {
    const scope = { owner: req.auth.payload.sub, courseId: req.params.id };
    if (!mongoose.isValidObjectId(scope.courseId)) throw new ApiError(400, 'invalid_course', 'Invalid course ID.');
    const course = await ownedCourse(scope);
    if (!course.draft) throw new ApiError(409, 'course_finalized', 'This course already has a curriculum.');
    const generation = await CourseGeneration.findOne({ ...scope, _id: req.body.jobId, status: 'completed' }).lean();
    if (!generation?.course) throw new ApiError(404, 'job_not_found', 'Completed generation not found.');
    if (generation.revision !== await documentRevision(scope)) throw new ApiError(409, 'sources_changed', 'The indexed documents changed. Generate the course again.');
    const saved = await storeOutline({ ...generation.course, prompt: generation.topic }, course);
    await saved.populate(withCurriculum);
    res.json({ course: saved });
  } catch (error) { next(error); }
}

/**
 * GET /api/courses
 * Lists all courses (or user's courses if authenticated)
 */
const getCourses = async (req, res, next) => {
  try {
    const creator = req.auth?.payload?.sub;
    if (!creator) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // No database connected (e.g. demo mode) -> return an empty library gracefully
    if (mongoose.connection.readyState !== 1) {
      return res.json({ success: true, courses: [] });
    }

    const courses = await Course.find({ creator, deleting: { $ne: true } })
      .populate({ path: 'modules', select: 'title order lessons' })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, courses });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/courses/:id
 * Gets a single course fully populated
 */
const getCourseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const course = await Course.findOne({ _id: id, creator: req.auth.payload.sub, deleting: { $ne: true } })
      .populate({ path: 'modules', populate: { path: 'lessons' } });

    if (!course) return res.status(404).json({ error: 'Course not found' });
    res.json({ success: true, course });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/courses/:id
 */
const deleteCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const course = await Course.findOne({ _id: id, creator: req.auth.payload.sub });
    if (!course) return res.status(404).json({ error: 'Course not found' });

    const scope = { owner: req.auth.payload.sub, courseId: id };
    await Course.updateOne({ _id: id, creator: scope.owner }, { deleting: true });
    const documents = await KnowledgeDocument.find(scope).select('_id');
    for (const { _id } of documents) {
      await removeDocument(scope, String(_id));
    }
    await Promise.all([
      TutorMemory.deleteOne(scope),
      CourseGeneration.deleteMany(scope),
      Progress.deleteOne({ user: scope.owner, course: id }),
    ]);
    const modules = await Module.find({ course: id }).select('_id');
    await Lesson.deleteMany({ module: { $in: modules.map(({ _id }) => _id) } });
    await Module.deleteMany({ course: id });
    await course.deleteOne();

    res.json({ success: true, message: 'Course deleted' });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/lessons/:id
 * Save enriched lesson content
 */
const updateLesson = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content, objectives } = req.body;

    const existing = await Lesson.findById(id).select('module');
    const module = existing && await Module.findById(existing.module).select('course');
    const owned = module && await Course.exists({ _id: module.course, creator: req.auth.payload.sub });
    if (!owned) return res.status(404).json({ error: 'Lesson not found' });
    const lesson = await Lesson.findByIdAndUpdate(
      id,
      { content, objectives, isEnriched: true },
      { new: true }
    );

    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });
    res.json({ success: true, lesson });
  } catch (error) {
    next(error);
  }
};

module.exports = { generateCourse, generateLesson, saveCourse, getCourses, getCourseById, deleteCourse, updateLesson, createWorkspace, applyGeneration };
