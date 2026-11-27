import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { askTutor } from '../utils/api'

// Slide-in AI tutor chat. `context` is the lesson text used to ground answers.
export default function TutorChat({ context }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  const send = async () => {
    const q = input.trim()
    if (!q || loading) return
    const history = messages
    setMessages((m) => [...m, { role: 'user', content: q }])
    setInput('')
    setLoading(true)
    try {
      const res = await askTutor(q, context, history)
      setMessages((m) => [...m, { role: 'assistant', content: res.data.reply }])
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: err.response?.data?.error || 'Sorry, I could not answer right now.' }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button className="tutor-trigger" onClick={() => setOpen(true)}>
        <span>✦</span> Ask Tutor
      </button>

      {createPortal(
        <AnimatePresence>
        {open && (
          <>
            <motion.div className="tutor-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              className="tutor-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            >
              <div className="tutor-head">
                <div>
                  <span className="tutor-badge">AI Tutor</span>
                  <p className="tutor-sub">Ask anything about this lesson</p>
                </div>
                <button className="tutor-close" onClick={() => setOpen(false)}>✕</button>
              </div>

              <div className="tutor-msgs" ref={scrollRef}>
                {messages.length === 0 && (
                  <div className="tutor-empty">
                    Try: <em>"Explain this more simply"</em> or <em>"Give me a real example"</em>.
                  </div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`tutor-msg ${m.role}`}>{m.content}</div>
                ))}
                {loading && <div className="tutor-msg assistant"><span className="spinner-inline" /> Thinking...</div>}
              </div>

              <div className="tutor-input-row">
                <input
                  className="tutor-input"
                  placeholder="Ask a question..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') send() }}
                />
                <button className="btn btn-primary btn-sm" onClick={send} disabled={loading || !input.trim()}>Send</button>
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
        .tutor-drawer { position: fixed; top: 0; right: 0; height: 100vh; width: min(400px, 92vw); z-index: 201; background: var(--bg-surface); border-left: 1px solid var(--border-bright); box-shadow: var(--shadow-lg); display: flex; flex-direction: column; }
        .tutor-head { display: flex; align-items: flex-start; justify-content: space-between; padding: var(--space-lg); border-bottom: 1px solid var(--border-subtle); }
        .tutor-badge { display: inline-block; padding: 3px 10px; border-radius: var(--radius-full); background: rgba(255,107,0,0.12); border: 1px solid rgba(255,107,0,0.3); color: var(--brand-start); font-size: 0.72rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; }
        .tutor-sub { font-size: 0.8rem; color: var(--text-muted); margin-top: 6px; }
        .tutor-close { background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); color: var(--text-secondary); width: 30px; height: 30px; cursor: pointer; flex-shrink: 0; }
        .tutor-msgs { flex: 1; overflow-y: auto; padding: var(--space-lg); display: flex; flex-direction: column; gap: 10px; }
        .tutor-empty { color: var(--text-muted); font-size: 0.85rem; text-align: center; margin: auto 0; line-height: 1.7; }
        .tutor-msg { padding: 10px 14px; border-radius: var(--radius-md); font-size: 0.88rem; line-height: 1.55; max-width: 88%; }
        .tutor-msg.user { align-self: flex-end; background: var(--brand-start); color: #0A0A08; font-weight: 500; }
        .tutor-msg.assistant { align-self: flex-start; background: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-subtle); }
        .tutor-input-row { display: flex; gap: 8px; padding: var(--space-md); border-top: 1px solid var(--border-subtle); }
        .tutor-input { flex: 1; background: var(--bg-elevated); border: 1px solid var(--border-normal); border-radius: var(--radius-md); color: var(--text-primary); padding: 10px 14px; outline: none; font-family: 'Inter', sans-serif; font-size: 0.9rem; }
        .tutor-input:focus { border-color: var(--border-accent); }
      `}</style>
    </>
  )
}
