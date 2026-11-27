/**
 * HinglishAgent — Converts lesson content into natural spoken Hinglish for TTS.
 */
const { callGeminiText } = require('./baseAgent');

const AGENT_NAME = 'HinglishAgent';

/**
 * Translate educational text to natural Hinglish suitable for TTS narration.
 * @param {string} text - English educational text
 * @returns {Promise<{ result: string, telemetry: Object }>}
 */
async function convertToHinglish(text) {
  const prompt = `Translate the following educational English text into Hinglish (a natural mix of Hindi and English commonly spoken in India). Keep technical terms in English. Make it conversational and easy to understand for students with partial English fluency. The output should sound natural when read aloud by a text-to-speech engine.

Rules:
- Keep technical/programming terms in English
- Use simple, conversational Hindi mixed with English
- Avoid complex Hindi vocabulary — keep it accessible
- Output should flow naturally for spoken narration
- Do not include any explanations — return only the translated text

Text to translate:
"${text}"

Translated Hinglish:`;

  return callGeminiText({ prompt, agentName: AGENT_NAME });
}

module.exports = { convertToHinglish };
