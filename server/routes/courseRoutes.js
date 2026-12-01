const express = require('express');
const router = express.Router();
const {
  generateCourse,
  generateLesson,
  saveCourse,
  getCourses,
  getCourseById,
  deleteCourse,
  updateLesson,
} = require('../controllers/courseController');
const { demoOrAuth, requireAuth } = require('../middlewares/authMiddleware');
const { reserveAI } = require('../ai/quotas');
const validate = require('../middlewares/validate');
const { generateCourseSchema, generateLessonSchema, outlineSchema, lessonSchema } = require('../validators/schemas');

// Demo requests use sample content. Live requests require access tokens and budget.
router.post('/generate-course', demoOrAuth, validate(generateCourseSchema), reserveAI, generateCourse);
router.post('/generate-lesson', demoOrAuth, validate(generateLessonSchema), reserveAI, generateLesson);

// Course CRUD
router.get('/courses',        requireAuth, getCourses);
router.post('/courses',       requireAuth, validate(outlineSchema.extend({ prompt: require('zod').z.string().max(200).optional() })), saveCourse);
router.get('/courses/:id',    requireAuth, getCourseById);
router.delete('/courses/:id', requireAuth, deleteCourse);
router.put('/lessons/:id',    requireAuth, validate(lessonSchema.omit({ title: true })), updateLesson);

module.exports = router;
