import { useEffect, useState } from 'react'
import { getYouTubeVideo } from '../../utils/api'
import { demoVideoUrl, isDemo } from '../../utils/demo'

const videoIdPattern = /^[\w-]{11}$/
const youtubeHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com']

function youtubeId(value, allowBareId = false) {
  if (typeof value !== 'string') return null
  if (allowBareId && videoIdPattern.test(value)) return value
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    const [, page, id] = url.pathname.split('/')
    const videoId = url.hostname === 'youtu.be' ? page : youtubeHosts.includes(url.hostname)
      ? (page === 'watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live'].includes(page) ? id : null)
      : null
    return videoIdPattern.test(videoId || '') ? videoId : null
  } catch {
    return null
  }
}

function Player({ id, title }) {
  return <div className="video-iframe-wrap">
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${id}`}
      title={title || 'YouTube video resource'}
      referrerPolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
      loading="lazy"
    />
  </div>
}

function VideoSearch({ query }) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getYouTubeVideo(query, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ id: youtubeId(data.videoId, true), title: data.title })
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ failed: true })
    })
    return () => controller.abort()
  }, [query, attempt])

  if (!result) return <div className="video-placeholder skeleton" role="status" aria-label="Loading video resource" />
  if (result.id) return <Player id={result.id} title={result.title || query} />
  return <div className="video-unavailable">
    <p role="status">{result.failed ? 'The video search is temporarily unavailable.' : 'No embeddable video is available for this lesson.'}</p>
    {result.failed && <button type="button" className="btn btn-secondary" onClick={() => { setResult(null); setAttempt(attempt + 1) }}>Try again</button>}
  </div>
}

export default function VideoBlock({ query, url }) {
  const legacyDemoVideo = isDemo && query === 'active recall study technique' ? demoVideoUrl : null
  const queryId = youtubeId(query)
  const id = youtubeId(url, true) || queryId || youtubeId(legacyDemoVideo)
  return <section className="video-block" aria-label="Video resource">
    <div className="video-block-header">
      <span className="video-icon" aria-hidden="true">▶</span>
      <span>Video resource</span>
    </div>
    {id ? <Player id={id} title={query && !queryId ? query : undefined} /> :
      query ? <VideoSearch key={query} query={query} /> : <p className="video-unavailable">No embeddable video is available for this lesson.</p>}
  </section>
}
