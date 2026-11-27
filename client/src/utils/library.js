// Course persistence with a localStorage fallback so the app works end-to-end
// even with no database (demo mode). Backend ids and local ids never collide
// because local courses are prefixed with "local-".
import {
  saveCourse as apiSaveCourse,
  getCourses as apiGetCourses,
  getCourseById as apiGetCourseById,
  deleteCourse as apiDeleteCourse,
  updateLesson as apiUpdateLesson,
} from './api'

const LKEY = 'ttl_local_courses_v1'

const load = () => {
  try { return JSON.parse(localStorage.getItem(LKEY)) || [] } catch { return [] }
}
const persist = (list) => {
  try { localStorage.setItem(LKEY, JSON.stringify(list)) } catch { /* ignore */ }
}

export const isLocal = (id) => typeof id === 'string' && id.startsWith('local-')

function buildLocalCourse(course) {
  const id = 'local-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  return {
    _id: id,
    local: true,
    title: course.title,
    description: course.description || '',
    tags: course.tags || [],
    prompt: course.prompt || '',
    createdAt: new Date().toISOString(),
    modules: (course.modules || []).map((m, i) => ({
      _id: `lm-${i}`,
      title: m.title,
      order: i,
      lessons: (m.lessons || []).map((ls, j) => ({
        _id: `ll-${i}-${j}`,
        title: typeof ls === 'string' ? ls : ls.title,
        order: j,
        content: [],
        objectives: [],
      })),
    })),
  }
}

export async function saveCourse(course) {
  try {
    const res = await apiSaveCourse(course)
    return res.data.course
  } catch {
    // No database available — persist locally so the flow still works.
    const local = buildLocalCourse(course)
    const list = load()
    list.unshift(local)
    persist(list)
    return local
  }
}

export async function listCourses() {
  let backend = []
  try {
    const res = await apiGetCourses()
    backend = res.data.courses || []
  } catch { /* ignore */ }
  return [...backend, ...load()]
}

export async function getCourse(id) {
  if (isLocal(id)) {
    const course = load().find((c) => c._id === id)
    if (!course) throw new Error('Course not found')
    return course
  }
  const res = await apiGetCourseById(id)
  return res.data.course
}

export async function deleteCourse(id) {
  if (isLocal(id)) {
    persist(load().filter((c) => c._id !== id))
    return
  }
  await apiDeleteCourse(id)
}

export async function saveLessonContent(courseId, lessonId, { content, objectives }) {
  if (isLocal(courseId)) {
    const list = load()
    const course = list.find((c) => c._id === courseId)
    if (course) {
      for (const m of course.modules) {
        const lesson = m.lessons.find((l) => l._id === lessonId)
        if (lesson) { lesson.content = content; lesson.objectives = objectives; break }
      }
      persist(list)
    }
    return
  }
  if (lessonId) await apiUpdateLesson(lessonId, { content, objectives })
}
