const express = require('express');
const router = express.Router();
const { translateHinglish } = require('../orchestrator/orchestrator');
const validate = require('../middlewares/validate');
const { ttsSchema } = require('../validators/schemas');

/**
 * POST /api/tts
 * Translates lesson text to Hinglish via the HinglishAgent pipeline.
 * Response: { success: true, hinglishText: "..." }
 */
router.post('/tts', validate(ttsSchema), async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'text is required' });

    // Limit text length to avoid excessive API usage
    const truncated = text.substring(0, 2000);

    const { hinglishText } = await translateHinglish(truncated);
    res.json({ success: true, hinglishText });
  } catch (error) {
    console.error('TTS error:', error.message);
    next(error);
  }
});

module.exports = router;
