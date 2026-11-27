/**
 * Base Agent — shared Gemini client, structured JSON output, retries, telemetry.
 * All specialized agents extend this base.
 */
const { GoogleGenerativeAI } = require('@google/generative-ai');

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const isGeminiConfigured =
  GEMINI_API_KEY.length > 10 && !GEMINI_API_KEY.includes('YOUR_GEMINI');

const genAI = isGeminiConfigured ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

if (!isGeminiConfigured) {
  console.warn('[BaseAgent] GEMINI_API_KEY not configured — agents will use demo fallbacks.');
}

const MODEL_NAME = 'gemini-2.5-flash';
const DEFAULT_MAX_RETRIES = 2;

/**
 * Call Gemini and parse the response as JSON.
 * @param {Object} options
 * @param {string} options.prompt - The full prompt text
 * @param {string} options.agentName - For logging/telemetry
 * @param {number} [options.maxRetries=2] - Max retry attempts
 * @param {Object} [options.generationConfig] - Gemini generation config overrides
 * @returns {Promise<{ result: Object, telemetry: Object }>}
 */
async function callGemini({ prompt, agentName, maxRetries = DEFAULT_MAX_RETRIES, generationConfig = {} }) {
  if (!isGeminiConfigured || !genAI) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const startTime = Date.now();
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const model = genAI.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: {
          responseMimeType: 'application/json',
          ...generationConfig,
        },
      });

      const result = await model.generateContent(prompt);
      const text = result.response.text().trim();

      // Parse JSON — the model is configured for JSON output but handle edge cases
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        // Strip markdown backticks if present
        const cleaned = text
          .replace(/^```json\n?/i, '')
          .replace(/^```\n?/i, '')
          .replace(/\n?```$/i, '')
          .trim();
        parsed = JSON.parse(cleaned);
      }

      return {
        result: parsed,
        telemetry: {
          agent: agentName,
          attempt: attempt + 1,
          latencyMs: Date.now() - startTime,
          success: true,
        },
      };
    } catch (err) {
      lastError = err;
      console.warn(`[${agentName}] Attempt ${attempt + 1}/${maxRetries + 1} failed:`, err.message);

      if (attempt < maxRetries) {
        // Brief backoff before retry
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }

  return {
    result: null,
    telemetry: {
      agent: agentName,
      attempt: maxRetries + 1,
      latencyMs: Date.now() - startTime,
      success: false,
      error: lastError?.message,
    },
  };
}

/**
 * Call Gemini and return plain text (non-JSON).
 * @param {Object} options
 * @param {string} options.prompt
 * @param {string} options.agentName
 * @param {number} [options.maxRetries=2]
 * @returns {Promise<{ result: string, telemetry: Object }>}
 */
async function callGeminiText({ prompt, agentName, maxRetries = DEFAULT_MAX_RETRIES }) {
  if (!isGeminiConfigured || !genAI) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const startTime = Date.now();
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const model = genAI.getGenerativeModel({ model: MODEL_NAME });
      const result = await model.generateContent(prompt);
      const text = result.response.text().trim();

      return {
        result: text,
        telemetry: {
          agent: agentName,
          attempt: attempt + 1,
          latencyMs: Date.now() - startTime,
          success: true,
        },
      };
    } catch (err) {
      lastError = err;
      console.warn(`[${agentName}] Text attempt ${attempt + 1}/${maxRetries + 1} failed:`, err.message);
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }

  return {
    result: null,
    telemetry: {
      agent: agentName,
      attempt: maxRetries + 1,
      latencyMs: Date.now() - startTime,
      success: false,
      error: lastError?.message,
    },
  };
}

module.exports = { callGemini, callGeminiText, isGeminiConfigured, MODEL_NAME };
