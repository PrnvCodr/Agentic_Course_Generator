import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  applyGeneration, cancelGeneration, deleteDocument, getDocuments,
  getGeneration, getNextLesson, reindexDocument, startGeneration, uploadDocument,
} from '../utils/api'
import SourceCitations from './SourceCitations'
import TutorChat from './TutorChat'

const running = (state) => state === 'queued' || state === 'running'
const indexing = (state) => state === 'queued' || state === 'indexing'

export default function CourseKnowledge({ course, onUpdated }) {
  const id = course._id
  const storageKey = `ttl_generation:${id}`
  const [jobId, setJobId] = useState(() => sessionStorage.getItem(storageKey))
  const [documents, setDocuments] = useState([])
  const [job, setJob] = useState(null)
  const [next, setNext] = useState(null)
  const [topic, setTopic] = useState(course.prompt || course.title)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const operation = useRef(null)
  useEffect(() => () => operation.current?.abort(), [])

  const activeIndexing = documents.some((document) => indexing(document.status))
  const activeGeneration = jobId && (!job || running(job.status))
  useEffect(() => {
    const abort = new AbortController()
    const refresh = () => getDocuments(id, abort.signal).then(({ data }) => setDocuments(data.documents))
      .catch((failure) => { if (!abort.signal.aborted) setError(failure.message) })
    refresh()
    const interval = activeIndexing ? setInterval(refresh, 2500) : undefined
    return () => { abort.abort(); clearInterval(interval) }
  }, [id, activeIndexing])

  useEffect(() => {
    if (!activeGeneration) return
    const abort = new AbortController()
    const refresh = () => getGeneration(id, jobId, abort.signal).then(({ data }) => setJob(data.job))
      .catch((failure) => { if (!abort.signal.aborted) setError(failure.message) })
    const interval = setInterval(refresh, 2500)
    refresh()
    return () => { abort.abort(); clearInterval(interval) }
  }, [id, jobId, activeGeneration])

  useEffect(() => {
    if (course.draft) return
    const abort = new AbortController()
    getNextLesson(id, abort.signal).then(({ data }) => setNext(data.lesson)).catch(() => {})
    return () => abort.abort()
  }, [id, course.draft])

  const run = async (label, fn) => {
    if (operation.current) return
    const abort = new AbortController()
    operation.current = abort
    setBusy(label)
    setError('')
    try {
      await fn(abort.signal)
    } catch (failure) {
      if (!abort.signal.aborted) setError(failure.message)
    } finally {
      operation.current = null
      setBusy('')
    }
  }
  const refresh = async () => setDocuments((await getDocuments(id)).data.documents)
  const upload = (event) => {
    event.preventDefault()
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return setError('Choose a file up to 2 MiB.')
    const form = event.currentTarget
    void run('Uploading…', async (signal) => {
      await uploadDocument(id, file, signal)
      setFile(null)
      form.reset()
      await refresh()
    })
  }
  const generate = (event) => {
    event.preventDefault()
    void run('Starting generation…', async (signal) => {
      const { data } = await startGeneration(id, topic.trim(), signal)
      setJob(data.job)
      setJobId(data.job.id)
      sessionStorage.setItem(storageKey, data.job.id)
    })
  }

  return <section className="glass-card course-knowledge">
    <div className="learning-actions">
      <h2>Course knowledge base</h2>
      <TutorChat courseId={id} />
    </div>
    {next && <p><Link className="text-accent" to={next.path}>{next.title}</Link> · {next.reason}</p>}
    <form className="learning-actions" onSubmit={upload}>
      <label>Upload PDF, TXT, or Markdown <input type="file" accept=".pdf,.txt,.md,.markdown" onChange={(e) => setFile(e.target.files[0] ?? null)} /></label>
      <button className="btn btn-sm btn-secondary" disabled={!file || Boolean(busy)}>Upload and index</button>
    </form>
    {documents.length ? <ul className="knowledge-list">{documents.map((document) => (
      <li className="learning-actions" key={document.id}>
        <div><strong>{document.name}</strong><p className="text-xs text-muted">{document.status}{document.status === 'indexing' && document.progress > 0 ? ` · ${document.progress}%` : ''}{document.mode && document.status === 'ready' ? ` · ${document.mode} · ${document.chunkCount} chunks` : ''}{document.failure ? ` · ${document.failure}` : ''}</p></div>
        <button className="btn btn-ghost btn-sm" disabled={Boolean(busy) || indexing(document.status)} onClick={() => run('Re-indexing…', async () => { await reindexDocument(id, document.id); await refresh() })}>Re-index</button>
        <button className="btn btn-ghost btn-sm" disabled={Boolean(busy) || indexing(document.status)} onClick={() => run('Deleting…', async () => { await deleteDocument(id, document.id); await refresh() })}>Delete</button>
      </li>
    ))}</ul> : <p className="text-sm text-muted">Upload a document to ground the tutor and curriculum in your material.</p>}
    {course.draft && <form className="learning-actions" onSubmit={generate}>
      <label>Course topic <input className="learning-input" value={topic} required maxLength={200} minLength={3} onChange={(e) => setTopic(e.target.value)} /></label>
      <button className="btn btn-primary btn-sm" disabled={!documents.some((document) => document.status === 'ready') || Boolean(busy || activeGeneration)}>Generate curriculum</button>
    </form>}
    {course.draft && job && <div aria-live="polite">
      <p>Generation {job.status}{job.error ? ` · ${job.error}` : ''}</p>
      {job.timeline?.length > 0 && <details open><summary>Agent timeline</summary>
        <ol>{job.timeline.map(({ agent, detail }, index) => <li key={index}><strong>{agent}</strong> · {detail}</li>)}</ol>
      </details>}
      {running(job.status) && <button className="btn btn-ghost btn-sm" onClick={() => run('Cancelling…', async () => {
        await cancelGeneration(id, job.id)
        setJob((current) => ({ ...current, status: 'cancelled' }))
      })}>Cancel generation</button>}
      {job.course && <div>
        <strong>{job.course.title}</strong><p>{job.course.description}</p>
        <SourceCitations citations={job.course.citations} />
        <button className="btn btn-primary btn-sm" disabled={Boolean(busy)} onClick={() => run('Saving…', async () => {
          const { data } = await applyGeneration(id, job.id)
          sessionStorage.removeItem(storageKey)
          onUpdated(data.course)
        })}>Use this curriculum</button>
      </div>}
    </div>}
    {busy && <p role="status">{busy}</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
