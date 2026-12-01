export const coursePath = (id) => `/course/${id}`
export const countLessons = (course) => course.modules?.reduce((sum, module) => sum + (module.lessons?.length ?? 0), 0) ?? 0

export function completion(course, progress) {
  const total = countLessons(course)
  const completed = progress?.completedLessons?.length ?? 0
  return { total, completed, percent: total ? Math.min(100, Math.round(completed / total * 100)) : 0 }
}

export function resumePath(course, progress) {
  const base = coursePath(course._id)
  const path = progress?.lastLesson
  return typeof path === 'string' && path.startsWith(`${base}/module/`) && /^\/module\/\d+\/lesson\/\d+$/.test(path.slice(base.length)) ? path : base
}

export const dateLabel = (date) => date && !Number.isNaN(Date.parse(date))
  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(date))
  : ''
