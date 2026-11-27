/**
 * YouTube Data API v3 wrapper as an agent-callable tool.
 * Wraps the existing YouTube proxy logic for use by agents.
 */
const axios = require('axios');
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 6 * 60 * 60 }); // 6-hour cache

/**
 * Search YouTube for a video matching the query.
 * @param {string} query
 * @returns {Promise<{ videoId: string|null, embedUrl: string|null, title: string, thumbnail: string, searchUrl: string, fallback: boolean }>}
 */
async function searchYouTube(query) {
  if (!query) return { videoId: null, fallback: true, searchUrl: '' };

  const cached = cache.get(query);
  if (cached) return cached;

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey || apiKey === 'YOUR_YOUTUBE_DATA_API_KEY') {
    return {
      success: true,
      videoId: null,
      embedUrl: null,
      searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      fallback: true,
    };
  }

  try {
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
    });

    const items = response.data.items;
    if (!items || items.length === 0) {
      return { success: true, videoId: null, fallback: true };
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
    return payload;
  } catch (error) {
    console.error('[YouTubeTool] API error:', error.message);
    return {
      success: true,
      videoId: null,
      fallback: true,
      searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    };
  }
}

module.exports = { searchYouTube };
