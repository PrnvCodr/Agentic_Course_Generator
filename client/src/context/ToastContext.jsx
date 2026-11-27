/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useCallback, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const ToastContext = createContext(null)

export const useToast = () => useContext(ToastContext) || { show: () => {}, success: () => {}, error: () => {}, info: () => {} }

let counter = 0

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const remove = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const show = useCallback((message, type = 'info', duration = 3800) => {
    const id = ++counter
    setToasts((t) => [...t, { id, message, type }])
    if (duration) setTimeout(() => remove(id), duration)
    return id
  }, [remove])

  const api = {
    show,
    success: (m, d) => show(m, 'success', d),
    error: (m, d) => show(m, 'error', d),
    info: (m, d) => show(m, 'info', d),
  }

  const icon = (type) => (type === 'success' ? '✓' : type === 'error' ? '!' : 'i')

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-viewport">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              className={`toast toast-${t.type}`}
              initial={{ opacity: 0, y: 24, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 48, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              onClick={() => remove(t.id)}
              layout
            >
              <span className="toast-icon">{icon(t.type)}</span>
              <span className="toast-msg">{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <style>{`
        .toast-viewport { position: fixed; bottom: 20px; right: 20px; z-index: 9999; display: flex; flex-direction: column; gap: 10px; max-width: 360px; }
        .toast { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); border: 1px solid var(--border-normal); box-shadow: var(--shadow-lg); color: var(--text-primary); font-size: 0.88rem; cursor: pointer; backdrop-filter: blur(12px); }
        .toast-icon { width: 22px; height: 22px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.8rem; flex-shrink: 0; }
        .toast-success { border-color: rgba(141,255,58,0.4); }
        .toast-success .toast-icon { background: var(--success); color: #0A0A08; }
        .toast-error { border-color: rgba(255,45,0,0.4); }
        .toast-error .toast-icon { background: var(--error); color: #fff; }
        .toast-info .toast-icon { background: var(--brand-start); color: #0A0A08; }
      `}</style>
    </ToastContext.Provider>
  )
}
