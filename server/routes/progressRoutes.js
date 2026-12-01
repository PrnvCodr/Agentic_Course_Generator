const express = require('express');
const router = express.Router();
const {
  getAllProgress,
  getCourseProgress,
  updateCourseProgress,
} = require('../controllers/progressController');
const { requireAuth } = require('../middlewares/authMiddleware');

router.get('/progress', requireAuth, getAllProgress);
router.get('/progress/:courseId', requireAuth, getCourseProgress);
router.put('/progress/:courseId', requireAuth, require('../middlewares/validate')(require('../validators/schemas').progressSchema), updateCourseProgress);

module.exports = router;
