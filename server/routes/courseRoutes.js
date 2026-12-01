const express = require('express');
const router = express.Router();
const { z } = require('zod');
const {
  generateCourse,
  generateLesson,
  saveCourse,
  getCourses,
  getCourseById,
  deleteCourse,
  updateLesson,
  createWorkspace,
  applyGeneration,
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
router.post('/courses',       requireAuth, validate(outlineSchema.extend({ prompt: z.string().max(200).optional() })), saveCourse);
router.post('/courses/workspaces', requireAuth, validate(generateCourseSchema), createWorkspace);
router.put('/courses/:id/curriculum', requireAuth, validate(z.object({ jobId: z.string().regex(/^[a-f0-9]{64}$/) })), applyGeneration);
router.get('/courses/:id',    requireAuth, getCourseById);
router.delete('/courses/:id', requireAuth, deleteCourse);
router.put('/lessons/:id',    requireAuth, validate(lessonSchema.omit({ title: true })), updateLesson);

module.exports = router;
