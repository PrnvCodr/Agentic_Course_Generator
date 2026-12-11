import { useId, useRef, useState } from 'react'
import { ArrowUp, Paperclip, Slash, Square } from 'lucide-react'

const sourceOption = { key: 'file', name: 'Choose source document', description: 'PDF, TXT, or Markdown' }

export default function PromptComposer({
  id, inputRef, label, placeholder, value, onValueChange, minLength = 1, maxLength,
  maxRows = 5, disabled = false, sendLabel, sendText, stopLabel, commands = [],
  busy = false, onSend, onStop, onAttach,
}) {
  const internalRef = useRef(null)
  const field = inputRef ?? internalRef
  const menuId = useId()
  const [menu, setMenu] = useState(null)
  const [active, setActive] = useState(0)

  const token = /(^|\s)([@/])([\w-]*)$/.exec(value)
  const prefix = token?.[2]
  const query = token?.[3].toLowerCase() ?? ''
  const options = menu === '/' ? commands.filter(({ name }) => prefix !== '/' || name.slice(1).toLowerCase().startsWith(query))
    : menu === '@' && onAttach && !disabled && !busy ? [sourceOption] : []
  const selected = Math.min(active, options.length - 1)
  const canSend = !disabled && !busy && value.trim().length >= minLength

  const openMenu = (mode) => {
    setMenu(mode)
    setActive(0)
  }

  const pick = (option) => {
    const head = prefix === menu && token ? value.slice(0, token.index + token[1].length) : value
    setMenu(null)
    field.current?.focus({ preventScroll: true })
    if (menu === '@') {
      onValueChange(head)
      onAttach()
    } else {
      onValueChange([head.trimEnd(), option.prompt].filter(Boolean).join(' ').slice(0, maxLength))
    }
  }

  const send = () => {
    if (!canSend) return
    setMenu(null)
    onSend(value.trim())
    field.current?.focus({ preventScroll: true })
  }

  const onKeyDown = (event) => {
    if (event.nativeEvent.isComposing) return
    if (menu && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setMenu(null)
    } else if (options.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      setActive((selected + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length)
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (options.length) pick(options[selected])
      else send()
    }
  }

  return <div className="prompt-composer" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null)
  }}>
    <textarea id={id} ref={field} aria-label={label} placeholder={placeholder}
      rows={2} style={{ '--composer-lines': maxRows }} value={value} maxLength={maxLength}
      disabled={disabled || busy} onKeyDown={onKeyDown}
      onChange={(event) => {
        const text = event.target.value
        onValueChange(text)
        if (commands.length && /(^|\s)\/[\w-]*$/.test(text)) openMenu('/')
        else if (onAttach && /(^|\s)@[\w-]*$/.test(text)) openMenu('@')
        else setMenu(null)
      }} />
    <div className="composer-toolbar">
      {onAttach && <button className="icon-button" type="button" aria-label="Choose source document" disabled={busy}
        onClick={() => { setMenu(null); onAttach() }}><Paperclip size={17} aria-hidden="true" /></button>}
      {!!commands.length && <button className="icon-button" type="button" aria-label="Prompt shortcuts"
        aria-expanded={menu === '/'} aria-controls={menu === '/' && options.length ? menuId : undefined}
        disabled={disabled || busy} onClick={() => openMenu(menu === '/' ? null : '/')}><Slash size={17} aria-hidden="true" /></button>}
      <button className="btn btn-primary composer-send" type="button" aria-label={busy ? stopLabel : sendLabel}
        disabled={busy ? !onStop : !canSend} onClick={busy ? onStop : send}>
        {busy ? (sendText ? stopLabel : <Square size={17} aria-hidden="true" />) : <>{sendText}<ArrowUp size={17} aria-hidden="true" /></>}
      </button>
    </div>
    {!!options.length && <ul id={menuId} className="composer-options" aria-label={menu === '/' ? 'Prompt shortcuts' : 'Source options'}>
      {options.map((option, index) => <li key={option.key}><button type="button"
        className={selected === index ? 'is-active' : undefined} onFocus={() => setActive(index)} onClick={() => pick(option)}>
        <strong>{option.name}</strong><small>{option.description}</small>
      </button></li>)}
    </ul>}
  </div>
}
