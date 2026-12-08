import axios from 'axios'
import { demoCourse, demoLesson, isDemo } from './demo'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60000, // 60s for AI generation
})

// Auth token interceptor — attach Bearer token if available
let getAccessTokenSilently = null

export const setTokenGetter = (fn) => {
  getAccessTokenSilently = fn
}

api.interceptors.request.use(async (config) => {
  if (isDemo) {
    config.headers['X-Demo-Mode'] = '1'
  } else if (getAccessTokenSilently) {
    try {
      const token = await getAccessTokenSilently()
      if (token) config.headers.Authorization = `Bearer ${token}`
    } catch {
      // Not logged in, continue without token
    }
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message = err.response?.data?.error || err.message || 'Something went wrong'
    return Promise.reject(Object.assign(new Error(message), { code: err.response?.data?.code }))
  }
)

// ── API Helpers ──

export const generateCourse = (topic, signal) =>
  isDemo ? Promise.resolve({ data: { course: demoCourse(topic) } }) : api.post('/api/generate-course', { topic }, { signal })

export const generateLesson = (courseTitle, moduleTitle, lessonTitle, courseId, lessonId) =>
  isDemo ? Promise.resolve({ data: { lesson: demoLesson(lessonTitle) } }) : api.post('/api/generate-lesson', { courseTitle, moduleTitle, lessonTitle, courseId, lessonId })

export const saveCourse = (courseData) =>
  api.post('/api/courses', courseData)

export const getCourses = () =>
  api.get('/api/courses')

export const getCourseById = (id) =>
  api.get(`/api/courses/${id}`)

export const deleteCourse = (id) =>
  api.delete(`/api/courses/${id}`)

export const updateLesson = (id, data) =>
  api.put(`/api/lessons/${id}`, data)

export const getYouTubeVideo = (query, signal) =>
  api.get('/api/youtube', { params: { query }, signal })

export const getBillingPlan = (signal) => api.get('/api/billing/plan', { signal })
export const getBillingStatus = (signal) => api.get('/api/billing/status', { signal })
export const refreshBillingStatus = (signal) => api.post('/api/billing/refresh', undefined, { signal })
export const startBillingCheckout = () => api.post('/api/billing/checkout')

export const translateToHinglish = (text) =>
  isDemo ? Promise.resolve({ data: { hinglishText: text } }) : api.post('/api/tts', { text: text.slice(0, 2000) })

export const getProgressAll = () =>
  api.get('/api/progress')

export const getCourseProgressApi = (courseId) =>
  api.get(`/api/progress/${courseId}`)

export const updateCourseProgressApi = (courseId, data) =>
  api.put(`/api/progress/${courseId}`, data)


const getStreamHeaders = async () => {
  const token = await getAccessTokenSilently?.()
  if (!token) throw new Error('Sign in again to use the live tutor.')
  return { Authorization: `Bearer ${token}` }
}

export async function streamTutor(input, signal, event) {
  if (isDemo) {
    const reply = 'Sample tutor: try explaining the main idea in your own words, then check the example against your explanation.'
    event('delta', { text: reply })
    return { reply, citations: [] }
  }
  const response = await fetch(`${API_BASE}/api/tutor`, {
    method: 'POST',
    headers: { ...(await getStreamHeaders()), Accept: 'text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.error || 'The tutor is unavailable. Try again shortly.')
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let result
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += value
      let split
      while ((split = buffer.indexOf('\n\n')) >= 0) {
        const lines = buffer.slice(0, split).split('\n')
        buffer = buffer.slice(split + 2)
        const type = lines.find((line) => line.startsWith('event: '))?.slice(7)
        const raw = lines.find((line) => line.startsWith('data: '))?.slice(6)
        if (!type || !raw) continue
        const data = JSON.parse(raw)
        if (type === 'error') throw new Error(data.error)
        if (type === 'result') result = data
        event(type, data)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  if (!result) throw new Error('The tutor stream ended before the answer was complete.')
  return result
}

export const createWorkspace = (topic, signal) => api.post('/api/courses/workspaces', { topic }, { signal })
const docsPath = (courseId) => `/api/courses/${courseId}/documents`
export const getDocuments = (courseId, signal) => api.get(docsPath(courseId), { signal })
export const uploadDocument = (courseId, file, signal, onUploadProgress) => {
  const data = new FormData()
  data.append('file', file)
  return api.post(docsPath(courseId), data, { signal, onUploadProgress, headers: { 'Content-Type': undefined }, timeout: 120000 })
}
export const reindexDocument = (courseId, id) => api.post(`${docsPath(courseId)}/${id}/reindex`, undefined, { timeout: 120000 })
export const deleteDocument = (courseId, id) => api.delete(`${docsPath(courseId)}/${id}`)
const jobsPath = (courseId) => `/api/courses/${courseId}/generation`
export const startGeneration = (courseId, topic, signal) => api.post(jobsPath(courseId), { topic }, { signal, timeout: 120000 })
export const getGeneration = (courseId, id, signal) => api.get(`${jobsPath(courseId)}/${id}`, { signal })
export const cancelGeneration = (courseId, id) => api.delete(`${jobsPath(courseId)}/${id}`)
export const applyGeneration = (courseId, jobId) => api.put(`/api/courses/${courseId}/curriculum`, { jobId })
export const getTutorMemory = (courseId, signal) => api.get(`/api/courses/${courseId}/memory`, { signal })
export const updateTutorPreferences = (courseId, preferences) => api.put(`/api/courses/${courseId}/memory`, preferences)
export const deleteTutorMemory = (courseId) => api.delete(`/api/courses/${courseId}/memory`)
export const getNextLesson = (courseId, signal) => api.get(`/api/courses/${courseId}/next-lesson`, { signal })

export default api
