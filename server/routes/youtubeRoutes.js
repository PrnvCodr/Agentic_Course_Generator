const express = require('express');
const router = express.Router();
const axios = require('axios');
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 6 * 60 * 60 });

router.get('/youtube', async (req, res) => {
  const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
  if (!query || query.length > 250) return res.status(400).json({ error: 'A valid video query is required.' });

  const cached = cache.get(query);
  if (cached) return res.json(cached);

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey || apiKey === 'YOUR_YOUTUBE_DATA_API_KEY') return res.json({ videoId: null });

  try {
    const { data } = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        key: apiKey,
        q: query,
        part: 'snippet',
        maxResults: 1,
        type: 'video',
        videoEmbeddable: 'true',
        videoSyndicated: 'true',
        relevanceLanguage: 'en',
        safeSearch: 'strict',
      },
      timeout: 5000,
    });

    const match = data.items?.[0];
    const videoId = match?.id?.videoId;
    const result = /^[\w-]{11}$/.test(videoId || '') ? { videoId, title: match.snippet?.title } : { videoId: null };
    cache.set(query, result, result.videoId ? 21600 : 300);
    return res.json(result);
  } catch {
    console.warn('[Video] YouTube search unavailable');
    return res.status(503).json({ error: 'The video search is temporarily unavailable.' });
  }
});

module.exports = router;
