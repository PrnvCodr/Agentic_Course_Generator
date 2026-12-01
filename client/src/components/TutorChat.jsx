import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { deleteTutorMemory, getTutorMemory, streamTutor, updateTutorPreferences } from '../utils/api'
import { isDemo } from '../utils/demo'
import SourceCitations from './SourceCitations'

export default function TutorChat({ courseId, lessonId }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [timeline, setTimeline] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [preferences, setPreferences] = useState({ experience: 'beginner', style: 'examples' })
  const scrollRef = useRef(null)
  const request = useRef(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading, draft, timeline])

  useEffect(() => () => request.current?.abort(), [])

  const openChat = async () => {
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
    setOpen(false)
  }

  const send = async () => {
    const question = input.trim()
    if (!question || request.current) return
    const abort = new AbortController()
    request.current = abort
    setMessages((previous) => [...previous, { role: 'user', content: question }])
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

  return (
    <>
      <button className="tutor-trigger" onClick={openChat}>
        <span>✦</span> Ask Tutor
      </button>

      {createPortal(
        <AnimatePresence>
        {open && (
          <>
            <motion.div className="tutor-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
            <motion.aside
              className="tutor-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            >
              <div className="tutor-head">
                <div>
                  <span className="tutor-badge">{isDemo ? 'Sample Tutor' : 'AI Tutor'}</span>
                  <p className="tutor-sub">{lessonId ? 'Ask about this lesson' : 'Ask about your course documents'}</p>
                </div>
                <button className="tutor-close" aria-label="Close tutor" onClick={close}>✕</button>
              </div>

              <div className="tutor-msgs" ref={scrollRef}>
                {messages.length === 0 && (
                  <div className="tutor-empty">
                    Try: <em>"Explain this more simply"</em> or <em>"Give me a real example"</em>.
                  </div>
                )}
                {messages.map((message, index) => (
                  <div key={index} className={`tutor-msg ${message.role}`}>
                    {message.content}
                    {message.quiz && <details><summary>Quiz options and answer</summary>
                      <ol>{message.quiz.options.map((option, i) => <li key={i}>{option}</li>)}</ol>
                      <p>{message.quiz.options[message.quiz.answer]} · {message.quiz.explanation}</p>
                    </details>}
                    <SourceCitations citations={message.citations} />
                  </div>
                ))}
                {loading && <div className="tutor-msg assistant" aria-live="polite">{draft || 'Working on your answer…'}</div>}
                {timeline.length > 0 && <details className="tutor-msg assistant">
                  <summary>Agent timeline</summary>
                  <ol>{timeline.map(({ agent, detail }, i) => <li key={i}><strong>{agent}</strong> · {detail}</li>)}</ol>
                </details>}
                {error && <p role="alert" className="text-sm">{error}</p>}
              </div>

              {!isDemo && <details className="tutor-settings">
                <summary>Tutor preferences and history</summary>
                <form onSubmit={savePreferences} className="learning-actions">
                  <label>Level <select value={preferences.experience} onChange={(e) => setPreferences({ ...preferences, experience: e.target.value })}>
                    <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
                  </select></label>
                  <label>Style <select value={preferences.style} onChange={(e) => setPreferences({ ...preferences, style: e.target.value })}>
                    <option value="examples">Examples</option><option value="concise">Concise</option><option value="step_by_step">Step by step</option>
                  </select></label>
                  <button className="btn btn-sm btn-secondary" disabled={loading}>Save preferences</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={clear} disabled={loading}>Clear memory</button>
                </form>
              </details>}
              <div className="tutor-input-row">
                <input
                  className="tutor-input"
                  placeholder="Ask a question…"
                  aria-label="Question for tutor"
                  maxLength={2000}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') send() }}
                />
                {loading
                  ? <button className="btn btn-secondary btn-sm" onClick={() => request.current?.abort()}>Stop</button>
                  : <button className="btn btn-primary btn-sm" onClick={send} disabled={!input.trim()}>Send</button>}
              </div>
            </motion.aside>
          </>
        )}
        </AnimatePresence>,
        document.body
      )}

      <style>{`
        .tutor-trigger { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; background: rgba(255,107,0,0.1); border: 1px solid rgba(255,107,0,0.3); border-radius: var(--radius-full); color: var(--brand-start); font-size: 0.82rem; font-weight: 600; cursor: pointer; transition: all var(--transition-fast); font-family: 'Inter', sans-serif; }
        .tutor-trigger:hover { background: rgba(255,107,0,0.2); border-color: rgba(255,107,0,0.5); }
        .tutor-backdrop { position: fixed; inset: 0; z-index: 200; background: rgba(0,0,0,0.5); backdrop-filter: blur(3px); }
        .tutor-drawer { position: fixed; top: 0; right: 0; height: 100dvh; width: min(400px, 92vw); z-index: 201; background: var(--bg-surface); border-left: 1px solid var(--border-bright); box-shadow: var(--shadow-lg); display: flex; flex-direction: column; }
        .tutor-head { display: flex; align-items: flex-start; justify-content: space-between; padding: var(--space-lg); border-bottom: 1px solid var(--border-subtle); }
        .tutor-badge { display: inline-block; padding: 3px 10px; border-radius: var(--radius-full); background: rgba(255,107,0,0.12); border: 1px solid rgba(255,107,0,0.3); color: var(--brand-start); font-size: 0.72rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; }
        .tutor-sub { font-size: 0.8rem; color: var(--text-muted); margin-top: 6px; }
        .tutor-close { background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); color: var(--text-secondary); width: 30px; height: 30px; cursor: pointer; flex-shrink: 0; }
        .tutor-msgs { flex: 1; overflow-y: auto; padding: var(--space-lg); display: flex; flex-direction: column; gap: 10px; }
        .tutor-empty { color: var(--text-muted); font-size: 0.85rem; text-align: center; margin: auto 0; line-height: 1.7; }
        .tutor-msg { white-space: pre-wrap; overflow-wrap: anywhere; padding: 10px 14px; border-radius: var(--radius-md); font-size: 0.88rem; line-height: 1.55; max-width: 88%; }
        .tutor-msg.user { align-self: flex-end; background: var(--brand-start); color: #0A0A08; font-weight: 500; }
        .tutor-msg.assistant { align-self: flex-start; background: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-subtle); }
        .tutor-input-row { display: flex; gap: 8px; padding: var(--space-md); border-top: 1px solid var(--border-subtle); }
        .tutor-settings { padding: 0 var(--space-md) var(--space-sm); }
        .tutor-input { min-width: 0; flex: 1; background: var(--bg-elevated); border: 1px solid var(--border-normal); border-radius: var(--radius-md); color: var(--text-primary); padding: 10px 14px; outline: none; font-family: 'Inter', sans-serif; font-size: 0.9rem; }
        .tutor-input:focus { border-color: var(--border-accent); }
      `}</style>
    </>
  )
}
