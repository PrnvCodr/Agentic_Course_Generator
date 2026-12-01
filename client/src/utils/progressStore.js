// Progress + quiz-score store. localStorage-first (instant, offline, demo-safe)
// with best-effort backend sync when a database is available.
import { getProgressAll, updateCourseProgressApi } from './api'

import { isDemo } from './demo'

let scope = isDemo ? 'demo' : undefined
const key = () => scope && `ttl_progress_v2:${encodeURIComponent(scope)}`
const listeners = new Set()

let cache = load()

export function setProgressScope(next) {
  if (next === scope) return
  scope = next
  cache = load()
  listeners.forEach((fn) => fn(cache))
}

function load() {
  try { return JSON.parse(key() && localStorage.getItem(key())) || {} } catch { return {} }
}
function persist() {
  try { if (key()) localStorage.setItem(key(), JSON.stringify(cache)) } catch { /* ignore */ }
  listeners.forEach((fn) => fn(cache))
}
const EMPTY = { completedLessons: [], quizScores: {}, lastLesson: '' }
function sync(courseId) {
  if (!isDemo && scope) updateCourseProgressApi(courseId, cache[courseId]).catch(() => {})
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function getAll() { return cache }
export function getCourse(courseId) { return cache[courseId] || EMPTY }
export function isComplete(courseId, key) {
  return getCourse(courseId).completedLessons.includes(key)
}

export function setComplete(courseId, key, done = true) {
  const c = { ...getCourse(courseId) }
  const set = new Set(c.completedLessons)
  if (done) set.add(key); else set.delete(key)
  c.completedLessons = [...set]
  cache = { ...cache, [courseId]: c }
  persist(); sync(courseId)
}

export function setQuizScore(courseId, key, correct, total) {
  const c = { ...getCourse(courseId) }
  c.quizScores = { ...c.quizScores, [key]: { correct, total } }
  cache = { ...cache, [courseId]: c }
  persist(); sync(courseId)
}

export function setLastLesson(courseId, path) {
  const c = { ...getCourse(courseId) }
  c.lastLesson = path
  c.lastAccessedAt = new Date().toISOString()
  cache = { ...cache, [courseId]: c }
  persist(); sync(courseId)
}

export async function hydrate() {
  try {
    const current = scope
    const res = await getProgressAll()
    if (scope !== current) return
    const rows = res.data.progress || []
    if (!rows.length) return
    const next = { ...cache }
    for (const p of rows) {
      next[p.course] = {
        lastAccessedAt: next[p.course]?.lastAccessedAt,
        completedLessons: p.completedLessons || [],
        quizScores: p.quizScores || {},
        lastLesson: p.lastLesson || '',
      }
    }
    cache = next
    persist()
  } catch { /* ignore */ }
}
