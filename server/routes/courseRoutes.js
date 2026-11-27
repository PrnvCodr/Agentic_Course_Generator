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
const { optionalAuth, requireAuth } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validate');
const { generateCourseSchema, generateLessonSchema } = require('../validators/schemas');

// AI Generation — public
router.post('/generate-course', validate(generateCourseSchema), generateCourse);
router.post('/generate-lesson', validate(generateLessonSchema), generateLesson);

// Course CRUD
// requireAuth  -> enforces a signed-in user (a "guest" in demo mode)
// optionalAuth -> attaches the user when a token is present, else continues as guest
router.get('/courses',        requireAuth, getCourses);
router.post('/courses',       requireAuth, saveCourse);
router.get('/courses/:id',    optionalAuth, getCourseById);
router.delete('/courses/:id', optionalAuth, deleteCourse);
router.put('/lessons/:id',    optionalAuth, updateLesson);

module.exports = router;
