const { generateCourse, generateLesson, indexCourse, deindexCourse } = require('../orchestrator/orchestrator');
const { indexLesson } = require('../orchestrator/pipelines/lessonPipeline');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const mongoose = require('mongoose');

/**
 * POST /api/generate-course
 * Generates a course outline using the Agentic RAG pipeline (does NOT save to DB).
 * Response: { success: true, course: { title, description, tags, modules } }
 */
const generateCourseHandler = async (req, res, next) => {
  try {
    const { topic } = req.body;
    if (!topic || topic.trim().length < 3) {
      return res.status(400).json({ error: 'Please provide a valid topic (at least 3 characters)' });
    }

    const { course } = await generateCourse(topic.trim());
    res.json({ success: true, course });
  } catch (error) {
    console.error('Course generation error:', error.message);
    next(error);
  }
};

/**
 * POST /api/generate-lesson
 * Generates detailed lesson content using the Agentic RAG pipeline.
 * Response: { success: true, lesson: { title, objectives, content } }
 */
const generateLessonHandler = async (req, res, next) => {
  try {
    const { courseTitle, moduleTitle, lessonTitle } = req.body;
    if (!courseTitle || !moduleTitle || !lessonTitle) {
      return res.status(400).json({ error: 'courseTitle, moduleTitle, and lessonTitle are required' });
    }

    const { lesson } = await generateLesson({
      courseTitle,
      moduleTitle,
      lessonTitle,
    });
    res.json({ success: true, lesson });
  } catch (error) {
    console.error('Lesson generation error:', error.message);
    next(error);
  }
};

/**
 * POST /api/courses
 * Saves a complete generated course to MongoDB.
 * Also triggers async RAG indexing of the course outline.
 * Response: { success: true, course: <populated course> }
 */
const saveCourse = async (req, res, next) => {
  try {
    const { title, description, tags, modules, prompt } = req.body;
    const creator = req.auth?.payload?.sub;
    if (!creator) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Saving requires a database connection
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Connect a database (set MONGO_URI) to save courses.' });
    }

    // Create Course document
    const course = new Course({ title, description, tags, creator, prompt });
    await course.save();

    const moduleIds = [];
    for (let i = 0; i < modules.length; i++) {
      const mod = modules[i];
      const moduleDoc = new Module({ title: mod.title, course: course._id, order: i });
      await moduleDoc.save();

      const lessonIds = [];
      for (let j = 0; j < (mod.lessons || []).length; j++) {
        const lessonTitle = typeof mod.lessons[j] === 'string' ? mod.lessons[j] : mod.lessons[j].title;
        const lessonDoc = new Lesson({
          title: lessonTitle,
          content: [],
          module: moduleDoc._id,
          order: j,
        });
        await lessonDoc.save();
        lessonIds.push(lessonDoc._id);
      }

      moduleDoc.lessons = lessonIds;
      await moduleDoc.save();
      moduleIds.push(moduleDoc._id);
    }

    course.modules = moduleIds;
    await course.save();

    const populated = await Course.findById(course._id)
      .populate({ path: 'modules', populate: { path: 'lessons' } });

    // Async RAG indexing — fire and forget
    setImmediate(() => {
      indexCourse({ title, description, tags, modules }, course._id.toString()).catch((err) =>
        console.error('[CourseController] RAG index error:', err.message)
      );
    });

    res.status(201).json({ success: true, course: populated });
  } catch (error) {
    console.error('Save course error:', error.message);
    next(error);
  }
};

/**
 * GET /api/courses
 * Lists all courses (or user's courses if authenticated).
 * Response: { success: true, courses: [...] }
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

    const courses = await Course.find({ creator })
      .populate({ path: 'modules', select: 'title order' })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, courses });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/courses/:id
 * Gets a single course fully populated.
 * Response: { success: true, course: <populated> }
 */
const getCourseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const course = await Course.findById(id)
      .populate({ path: 'modules', populate: { path: 'lessons' } });

    if (!course) return res.status(404).json({ error: 'Course not found' });
    res.json({ success: true, course });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/courses/:id
 * Deletes a course and its modules/lessons.
 * Also removes the course from the RAG index.
 * Response: { success: true, message: 'Course deleted' }
 */
const deleteCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const course = await Course.findById(id);
    if (!course) return res.status(404).json({ error: 'Course not found' });

    // Check ownership
    const creator = req.auth?.payload?.sub;
    if (creator && course.creator !== creator && course.creator !== 'anonymous') {
      return res.status(403).json({ error: 'Not authorized to delete this course' });
    }

    // Cascade delete modules and lessons
    for (const modId of course.modules) {
      const mod = await Module.findById(modId);
      if (mod) {
        await Lesson.deleteMany({ _id: { $in: mod.lessons } });
        await mod.deleteOne();
      }
    }
    await course.deleteOne();

    // Async RAG de-indexing
    setImmediate(() => {
      deindexCourse(id).catch((err) =>
        console.error('[CourseController] RAG de-index error:', err.message)
      );
    });

    res.json({ success: true, message: 'Course deleted' });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/lessons/:id
 * Save enriched lesson content.
 * Also triggers async RAG indexing.
 * Response: { success: true, lesson: <updated> }
 */
const updateLesson = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content, objectives } = req.body;

    const lesson = await Lesson.findByIdAndUpdate(
      id,
      { content, objectives, isEnriched: true },
      { new: true }
    );

    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });

    // Async RAG indexing of the updated lesson
    if (lesson.module) {
      setImmediate(async () => {
        try {
          const modDoc = await Module.findById(lesson.module);
          if (modDoc) {
            await indexLesson(
              { title: lesson.title, objectives: lesson.objectives || [], content: lesson.content || [] },
              {
                courseId: modDoc.course?.toString() || '',
                moduleId: modDoc._id.toString(),
                lessonId: lesson._id.toString(),
                courseTitle: '',
                moduleTitle: modDoc.title || '',
              }
            );
          }
        } catch (err) {
          console.error('[CourseController] Lesson index error:', err.message);
        }
      });
    }

    res.json({ success: true, lesson });
  } catch (error) {
    next(error);
  }
};

module.exports = { generateCourse: generateCourseHandler, generateLesson: generateLessonHandler, saveCourse, getCourses, getCourseById, deleteCourse, updateLesson };
