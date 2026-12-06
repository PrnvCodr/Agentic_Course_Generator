import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, FolderOpen, UploadCloud } from 'lucide-react'
import { Attachment01Icon } from '@hugeicons/core-free-icons'
import PromptBar from './react-bits/PromptBar/PromptBar'
import AgentTimeline, { JobState } from './ui/AgentTimeline'
import { SectionReveal } from './ui/WorkspaceUI'
import {
  applyGeneration, cancelGeneration, deleteDocument, getDocuments,
  getGeneration, getNextLesson, reindexDocument, startGeneration, uploadDocument,
} from '../utils/api'
import SourceCitations from './SourceCitations'
import TutorChat from './TutorChat'

const sources = [
  { key: 'file', name: 'Choose source document', description: 'PDF, TXT, or Markdown', icon: Attachment01Icon, attach: true },
]

const running = (state) => state === 'queued' || state === 'running'
const indexing = (state) => state === 'queued' || state === 'indexing'

export default function CourseKnowledge({ course, onUpdated }) {
  const id = course._id
  const topicId = useId()
  const storageKey = `ttl_generation:${id}`
  const [jobId, setJobId] = useState(() => sessionStorage.getItem(storageKey))
  const [documents, setDocuments] = useState([])
  const [job, setJob] = useState(null)
  const [next, setNext] = useState(null)
  const [topic, setTopic] = useState(course.prompt || course.title)
  const [file, setFile] = useState(null)
  const [query, setQuery] = useState('')
  const [dragging, setDragging] = useState(false)
  const [sent, setSent] = useState(null)
  const uploadField = useRef(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const operation = useRef(null)
  useEffect(() => () => operation.current?.abort(), [])

  const activeIndexing = documents.some((document) => indexing(document.status))
  const activeGeneration = Boolean(jobId && (!job || running(job.status)))
  const hasReadyDocument = documents.some((document) => document.status === 'ready')
  useEffect(() => {
    const abort = new AbortController()
    const refresh = () => getDocuments(id, abort.signal).then(({ data }) => setDocuments(data.documents))
      .catch((failure) => { if (!abort.signal.aborted) setError(failure.message) })
    refresh()
    const interval = activeIndexing || sent === 100 ? setInterval(refresh, 2500) : undefined
    return () => { abort.abort(); clearInterval(interval) }
  }, [id, activeIndexing, sent])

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
  const selectFile = (candidate) => {
    if (!candidate) return
    if (!/\.(pdf|txt|md|markdown)$/i.test(candidate.name) || candidate.size > 2 * 1024 * 1024) {
      setError('Choose a PDF, TXT, or Markdown file up to 2 MiB.')
      return
    }
    setError('')
    setFile(candidate)
  }
  const upload = (event) => {
    event.preventDefault()
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return setError('Choose a file up to 2 MiB.')
    const form = event.currentTarget
    void run('Uploading…', async (signal) => {
      setSent(0)
      try {
        await uploadDocument(id, file, signal, ({ progress }) => { if (Number.isFinite(progress)) setSent(Math.round(progress * 100)) })
        setFile(null)
        form.reset()
        await refresh()
      } finally { setSent(null) }
    })
  }
  const generate = (value) => {
    if (!hasReadyDocument || activeGeneration) return
    void run('Starting generation…', async (signal) => {
      const { data } = await startGeneration(id, value, signal)
      setJob(data.job)
      setJobId(data.job.id)
      sessionStorage.setItem(storageKey, data.job.id)
    })
  }

  const cancel = () => run('Cancelling…', async () => {
    await cancelGeneration(id, jobId)
    setJob((current) => ({ ...current, status: 'cancelled' }))
    sessionStorage.removeItem(storageKey)
    setJobId(null)
  })

  const filtered = documents.filter((document) => document.name.toLowerCase().includes(query.trim().toLowerCase()))

  return <section className="pane knowledge-panel" aria-labelledby="knowledge-heading">
    <header className="knowledge-header"><span className="panel-icon"><FolderOpen size={21} aria-hidden="true" /></span><div><h2 id="knowledge-heading">Course knowledge base</h2><p>Sources for your course and tutor</p></div></header>
    <TutorChat courseId={id} />
    {next && <p><Link to={next.path}>{next.title}</Link> · {next.reason}</p>}
    <form className="knowledge-upload" onSubmit={upload}>
      <button type="button" className={`upload-drop ${dragging ? 'is-dragging' : ''}`} onClick={() => uploadField.current.click()} disabled={Boolean(busy)}
        onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true) }} onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); if (!busy) selectFile(event.dataTransfer.files[0]) }}>
        <UploadCloud size={26} aria-hidden="true" /><strong>{file?.name || 'Drop a document or browse'}</strong><span>PDF, TXT, or Markdown · up to 2 MiB</span>
      </button>
      <input ref={uploadField} type="file" accept=".pdf,.txt,.md,.markdown" aria-label="Choose course document" hidden onChange={(event) => selectFile(event.target.files[0])} />
      <button className="btn btn-secondary" disabled={!file || Boolean(busy)}>Upload and index</button>
      {sent !== null && <p role="status">{sent < 100 ? `Uploading · ${sent}%` : 'Upload sent. Waiting for indexing…'}</p>}
    </form>
    {documents.length > 0 && <input type="search" aria-label="Search course documents" placeholder="Find a document" value={query} onChange={(event) => setQuery(event.target.value)} />}
    {filtered.length ? <ul className="document-list">{filtered.map((document) => (
      <li key={document.id}>
        <div className="document-title"><FileText size={18} aria-hidden="true" /><div><strong>{document.name}</strong><p>{document.status}{document.status === 'indexing' && document.progress > 0 ? ` · ${document.progress}%` : ''}{document.mode && document.status === 'ready' ? ` · ${document.mode} · ${document.chunkCount} chunks` : ''}{document.size ? ` · ${(document.size / 1024).toFixed(1)} KB` : ''}{document.failure ? ` · ${document.failure}` : ''}</p></div></div>
        <div className="heading-actions"><button type="button" className="btn btn-ghost" disabled={Boolean(busy) || indexing(document.status)} onClick={() => run('Re-indexing…', async () => { await reindexDocument(id, document.id); await refresh() })}>Re-index</button>
        <button type="button" className="btn btn-ghost" disabled={Boolean(busy) || indexing(document.status)} onClick={() => run('Deleting…', async () => { await deleteDocument(id, document.id); await refresh() })}>Delete</button></div>
      </li>
    ))}</ul> : <p>{documents.length ? 'No matching documents.' : 'Uploaded documents will appear here.'}</p>}
    {course.draft && <div className="knowledge-generation">
      <label htmlFor={topicId}>Course topic</label>
      <PromptBar id={topicId} value={topic} onValueChange={setTopic} placeholder="What should this course cover?"
        width="100%" minLength={3} maxLength={200} maxRows={3} sources={sources}
        onAttach={() => { if (!busy) uploadField.current?.click() }}
        disabled={!hasReadyDocument || Boolean(busy)} busy={activeGeneration}
        sendLabel="Generate curriculum" sendText="Generate curriculum" onSend={generate}
        stopLabel="Cancel generation" onStop={busy ? undefined : cancel} />
    </div>}
    {course.draft && job && <SectionReveal><div className="job-panel" aria-live="polite">
      <p><JobState>{`Generation ${job.status}`}</JobState>{job.error ? ` · ${job.error}` : ''}</p>
      <AgentTimeline timeline={job.timeline} open />
      {job.course && <div><strong>{job.course.title}</strong><p>{job.course.description}</p><SourceCitations citations={job.course.citations} />
        <button className="btn btn-primary" disabled={Boolean(busy)} onClick={() => run('Saving…', async () => {
          const { data } = await applyGeneration(id, job.id)
          sessionStorage.removeItem(storageKey)
          onUpdated(data.course)
        })}>Use this curriculum</button></div>}
    </div></SectionReveal>}
    {busy && sent === null && <p role="status">{busy}</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
