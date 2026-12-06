import { useState, useRef, useEffect } from 'react'
import { lazy, Suspense } from 'react'
import { Copy, MessageSquare, X } from 'lucide-react'
import BorderGlow from './react-bits/BorderGlow/BorderGlow'
import PromptBar from './react-bits/PromptBar/PromptBar'
import ShinyText from './react-bits/ShinyText/ShinyText'
import AgentTimeline from './ui/AgentTimeline'
import { useMotionEffects } from '../hooks/useMotionEffects'
import { deleteTutorMemory, getTutorMemory, streamTutor, updateTutorPreferences } from '../utils/api'
import { isDemo } from '../utils/demo'
import SourceCitations from './SourceCitations'

const TutorMarkdown = lazy(() => import('./TutorMarkdown'))
const tutorCommands = [
  { key: 'explain', name: '/explain', description: 'Walk through the main idea', prompt: 'Explain the main idea' },
  { key: 'example', name: '/example', description: 'See a practical example', prompt: 'Give me a practical example' },
  { key: 'quiz', name: '/quiz', description: 'Practice with a question', prompt: 'Quiz me on this topic' },
]

export default function TutorChat({ courseId, lessonId }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [timeline, setTimeline] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [preferences, setPreferences] = useState({ experience: 'beginner', style: 'examples' })
  const [retryQuestion, setRetryQuestion] = useState('')
  const [copied, setCopied] = useState(false)
  const effects = useMotionEffects()
  const dialog = useRef(null)
  const field = useRef(null)
  const scrollRef = useRef(null)
  const request = useRef(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading, draft, timeline])

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => { if (open) field.current?.focus() }, [open])

  const openChat = async () => {
    dialog.current.showModal()
    setOpen(true)
    if (isDemo || messages.length || loading) return
    try {
      const { data } = await getTutorMemory(courseId)
      setMessages((current) => current.length ? current : data.turns.flatMap((turn) => [
        { role: 'user', content: turn.question },
        { role: 'assistant', content: turn.reply, citations: turn.citations },
      ]))
      if (data.preferences) setPreferences(data.preferences)
    } catch (failure) { setError(failure.message) }
  }

  const close = () => {
    request.current?.abort()
    dialog.current?.close()
    setOpen(false)
  }

  const send = async (value, retry = false) => {
    const question = value.trim()
    if (!question || request.current) return
    const abort = new AbortController()
    request.current = abort
    if (!retry) setMessages((previous) => [...previous, { role: 'user', content: question }])
    setRetryQuestion(question)
    setCopied(false)
    setInput('')
    setLoading(true)
    setTimeline([])
    setDraft('')
    setError('')
    try {
      const result = await streamTutor({ question, courseId, lessonId }, abort.signal, (type, payload) => {
        if (type === 'status') setTimeline((previous) => [...previous, payload])
        if (type === 'delta') setDraft((previous) => previous + payload.text)
      })
      setRetryQuestion('')
      setMessages((previous) => [...previous, {
        role: 'assistant', content: result.reply, citations: result.citations, quiz: result.quiz,
      }])
    } catch (failure) {
      if (!abort.signal.aborted) setError(failure.message)
    } finally {
      if (request.current === abort) request.current = null
      setDraft('')
      setLoading(false)
    }
  }

  const clear = async () => {
    try {
      await deleteTutorMemory(courseId)
      setMessages([])
      setTimeline([])
      setPreferences({ experience: 'beginner', style: 'examples' })
    } catch (failure) { setError(failure.message) }
  }

  const savePreferences = async (event) => {
    event.preventDefault()
    try {
      await updateTutorPreferences(courseId, preferences)
      setError('')
    } catch (failure) { setError(failure.message) }
  }

  const copy = async (content) => {
    try { await navigator.clipboard.writeText(content); setCopied(true) }
    catch { setError('Copy is unavailable in this browser.') }
  }

  return <>
    <button className="btn btn-secondary tutor-trigger-redesign" type="button" onClick={openChat}><MessageSquare size={17} aria-hidden="true" />Ask tutor</button>
    <dialog className="tutor-dialog" ref={dialog} aria-labelledby={`tutor-title-${lessonId || courseId}`} onCancel={(event) => { event.preventDefault(); close() }} onClick={(event) => { if (event.target === dialog.current) close() }}>
      {open && <div className="tutor-panel">
        <header className="tutor-panel-header"><span className="panel-icon"><MessageSquare size={19} aria-hidden="true" /></span><div><h2 id={`tutor-title-${lessonId || courseId}`}>{isDemo ? 'Sample tutor' : 'Course tutor'}</h2><p>{lessonId ? 'Ask about this lesson' : 'Ask about your course material'}</p></div><button type="button" className="icon-button" aria-label="Close tutor" onClick={close}><X size={19} aria-hidden="true" /></button></header>
        <div ref={scrollRef} className="tutor-transcript" role="log" aria-label="Tutor conversation">
          {!messages.length && <div className="tutor-intro"><h3>What would you like to understand?</h3><div className="heading-actions">{tutorCommands.map(({ key, prompt }) => <button className="btn btn-secondary" type="button" key={key} onClick={() => { setInput(prompt); field.current?.focus() }}>{prompt}</button>)}</div></div>}
          {messages.map((message, index) => <article key={index} className={`chat-bubble ${message.role}`}>
            <strong className="chat-role">{message.role === 'user' ? 'You' : 'Tutor'}</strong>
            {message.role === 'user' ? <p>{message.content}</p> : <Suspense fallback={<p>{message.content}</p>}><TutorMarkdown>{message.content}</TutorMarkdown></Suspense>}
            {message.quiz && <details><summary>Practice question and answer</summary><ol>{message.quiz.options.map((choice, index) => <li key={index}>{choice}</li>)}</ol><p>{message.quiz.options[message.quiz.answer]} · {message.quiz.explanation}</p></details>}
            <SourceCitations citations={message.citations} />
            {message.role === 'assistant' && <button type="button" className="btn btn-ghost copy-response" aria-label="Copy response" onClick={() => copy(message.content)}><Copy size={15} aria-hidden="true" />Copy</button>}
          </article>)}
          {loading && <div className="chat-bubble assistant">{draft || (effects ? <ShinyText text="Working on your answer…" color="#E8DCC8" shineColor="#C5F500" /> : 'Working on your answer…')}</div>}
          <AgentTimeline timeline={timeline} />
        </div>
        {copied && <span className="sr-only" role="status">Response copied</span>}
        {error && <p className="tutor-feedback" role="alert">{error}</p>}
        {!loading && retryQuestion && <button type="button" className="btn btn-ghost" onClick={() => send(retryQuestion, true)}>Retry last question</button>}
        {!isDemo && <details className="tutor-settings">
          <summary>Preferences and history</summary><form className="learning-actions" onSubmit={savePreferences}>
            <label>Level<select value={preferences.experience} onChange={(event) => setPreferences({ ...preferences, experience: event.target.value })}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
            <label>Style<select value={preferences.style} onChange={(event) => setPreferences({ ...preferences, style: event.target.value })}><option value="examples">Examples</option><option value="concise">Concise</option><option value="step_by_step">Step by step</option></select></label>
            <button type="submit" className="btn btn-secondary" disabled={loading}>Save preferences</button><button type="button" className="btn btn-ghost" onClick={clear} disabled={loading}>Clear memory</button>
          </form>
        </details>}
        <BorderGlow className="tutor-input-shell" backgroundColor="var(--bg-card)" borderRadius={14} colors={['#FF6B00','#C5F500','#D94F00']} glowColor="25 100 65" glowIntensity={0.35} fillOpacity={0.1}>
          <div className="tutor-composer">
            <PromptBar inputRef={field} label="Question for tutor" value={input} onValueChange={setInput}
              placeholder="Ask a question…" width="100%" maxLength={2000} commands={tutorCommands}
              busy={loading} sendLabel="Send question" stopLabel="Stop response"
              onSend={(question) => send(question)} onStop={() => request.current?.abort()} />
          </div>
        </BorderGlow>
      </div>}
    </dialog>
  </>
}
