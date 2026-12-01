const express = require('express');
const router = express.Router();
const { generateTutorReply } = require('../services/promptService');
const { demoOrAuth } = require('../middlewares/authMiddleware');
const { reserveAI } = require('../ai/quotas');
const validate = require('../middlewares/validate');
const { tutorSchema } = require('../validators/schemas');

/**
 * POST /api/tutor — ask the AI tutor a question about the current lesson.
 */
router.post('/tutor', demoOrAuth, validate(tutorSchema), reserveAI, async (req, res, next) => {
  try {
    const { question, context, history } = req.body;
    const reply = await generateTutorReply(question, context, history, { demo: req.demo });
    res.json({ success: true, reply });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
