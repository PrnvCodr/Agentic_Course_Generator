import { useCallback, useEffect, useState } from 'react'
import { listCourses } from '../utils/library'

export function useCourseLibrary() {
  const [state, setState] = useState({ courses: [], loading: true, error: '' })
  const [version, reload] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      setState((current) => ({ ...current, loading: true, error: '' }))
      try {
        const courses = await listCourses()
        if (active) setState({ courses, loading: false, error: '' })
      } catch (error) {
        if (active) setState((current) => ({ ...current, loading: false, error: error.message }))
      }
    }
    void load()
    return () => { active = false }
  }, [version])

  return {
    ...state,
    retry: useCallback(() => reload((value) => value + 1), []),
    remove: useCallback((id) => setState((current) => ({ ...current, courses: current.courses.filter((course) => course._id !== id) })), []),
  }
}
