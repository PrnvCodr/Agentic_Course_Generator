const express = require('express');
const router = express.Router();
const axios = require('axios');
const NodeCache = require('node-cache');

// Cache YouTube lookups for 6 hours to save quota
const cache = new NodeCache({ stdTTL: 6 * 60 * 60 });

/**
 * GET /api/youtube?query=...
 * Proxy YouTube Data API v3 search to avoid exposing key on frontend.
 */
router.get('/youtube', async (req, res) => {
  try {
    const { query } = req.query;
    if (typeof query !== 'string' || !query.trim() || query.length > 250) return res.status(400).json({ error: 'query parameter is required' });

    const cached = cache.get(query);
    if (cached) return res.json(cached);

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey || apiKey === 'YOUR_YOUTUBE_DATA_API_KEY') {
      // Return a fallback search URL if no key
      return res.json({
        success: true,
        videoId: null,
        embedUrl: null,
        searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        fallback: true,
      });
    }

    const response = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        key: apiKey,
        q: query,
        part: 'snippet',
        maxResults: 1,
        type: 'video',
        videoEmbeddable: 'true',
        relevanceLanguage: 'en',
        safeSearch: 'strict',
      },
      timeout: 5000,
    });

    const items = response.data.items;
    if (!items || items.length === 0) {
      return res.json({ success: true, videoId: null, fallback: true });
    }

    const videoId = items[0].id.videoId;
    const payload = {
      success: true,
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      title: items[0].snippet.title,
      thumbnail: items[0].snippet.thumbnails?.high?.url,
      fallback: false,
    };
    cache.set(query, payload);
    res.json(payload);
  } catch {
    console.warn('[Video] YouTube search unavailable');
    // Graceful fallback
    res.json({
      success: true,
      videoId: null,
      fallback: true,
      searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(req.query.query || '')}`,
    });
  }
});

module.exports = router;
