import { useId, useState } from 'react'
import { FileUp } from 'lucide-react'
import PromptComposer from './ui/PromptComposer'

const examples = ['React hooks', 'System design fundamentals', 'SQL for data analysis']

export default function PromptForm({ onGenerate, onWorkspace, onCancel, loading, initialTopic = '' }) {
  const id = useId()
  const [topic, setTopic] = useState(initialTopic)
  const valid = topic.trim().length >= 3

  return <div className="pane generator-frame">
    <div className="generator-form">
      <label htmlFor={id}>Course topic</label>
      <PromptComposer id={id} value={topic} onValueChange={setTopic} placeholder="What would you like to understand?"
        minLength={3} maxLength={200} sendLabel="Generate course" sendText="Generate course"
        busy={loading} stopLabel="Cancel request" onSend={(value) => onGenerate(value)} onStop={onCancel} />
      <div className="field-meta"><span>Use a focused topic for a clearer curriculum.</span><span>{topic.length}/200</span></div>
      {onWorkspace && <div className="heading-actions"><button type="button" className="btn btn-secondary" disabled={loading || !valid} onClick={() => onWorkspace(topic.trim())}><FileUp size={17} aria-hidden="true" />Build from documents</button></div>}
      {loading && <p role="status">Preparing your course…</p>}
      <div className="prompt-suggestions"><span>Try a topic</span>{examples.map((example) => <button type="button" key={example} disabled={loading} onClick={() => setTopic(example)}>{example}</button>)}</div>
    </div>
  </div>
}
