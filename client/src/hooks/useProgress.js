import { useSyncExternalStore } from 'react'
import { subscribe, getCourse, getAll } from '../utils/progressStore'

// Live progress for a single course.
export function useCourseProgress(courseId) {
  return useSyncExternalStore(subscribe, () => getCourse(courseId))
}

// Live progress across all courses (for the dashboard).
export function useAllProgress() {
  return useSyncExternalStore(subscribe, getAll)
}
