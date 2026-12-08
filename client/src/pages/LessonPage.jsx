import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { BookOpen, Check, FileDown, Headphones } from 'lucide-react'
import { Skeleton } from '../components/ui/WorkspaceUI'
import LessonRenderer from '../components/LessonRenderer'
import LessonPDFExporter from '../components/LessonPDFExporter'
import TTSPlayer from '../components/TTSPlayer'
import ErrorMessage from '../components/ErrorMessage'
import TutorChat from '../components/TutorChat'
import { generateLesson } from '../utils/api'
import { getCourse, saveLessonContent } from '../utils/library'
import { setComplete, setQuizScore, setLastLesson } from '../utils/progressStore'
import { useCourseProgress } from '../hooks/useProgress'
import { useToast } from '../context/ToastContext'

export default function LessonPage() {
  const { courseId, moduleIndex, lessonIndex } = useParams()
  const toast = useToast()

  const [course, setCourse] = useState(null)
  const [lesson, setLesson] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [quizResults, setQuizResults] = useState({})

  const mi = parseInt(moduleIndex)
  const li = parseInt(lessonIndex)
  const lessonKey = `${mi}-${li}`
  const progress = useCourseProgress(courseId)
  const completed = progress.completedLessons.includes(lessonKey)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const c = await getCourse(courseId)
        if (!active) return
        setCourse(c)
        const mod = c.modules?.[mi]
        const ls = mod?.lessons?.[li]
        if (!ls) throw new Error('Lesson not found')
        if (!ls.content || ls.content.length === 0) {
          await doGenerate(c, mod, ls)
        } else {
          setLesson(ls)
        }
      } catch (err) {
        if (active) setError(err)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when route params change
  }, [courseId, moduleIndex, lessonIndex])

  const doGenerate = async (c, mod, ls) => {
    setGenerating(true)
    setError(null)
    try {
      const res = await generateLesson(c.title, mod.title, ls.title, courseId, ls._id)
      const generated = res.data.lesson
      setLesson({ ...generated, _id: ls._id })
      await saveLessonContent(courseId, ls._id, { content: generated.content, objectives: generated.objectives })
    } catch (err) {
      setError(err)
    } finally {
      setGenerating(false)
    }
  }

  const regenerate = async () => {
    if (!course) return
    const mod = course.modules?.[mi]
    const ls = mod?.lessons?.[li]
    if (!mod || !ls) return
    await doGenerate(course, mod, ls)
  }

  const mod = course?.modules?.[mi]
  const totalLessons = mod?.lessons?.length || 0
  const prevLesson = li > 0 ? `/course/${courseId}/module/${mi}/lesson/${li - 1}` : null
  const nextLesson = li < totalLessons - 1 ? `/course/${courseId}/module/${mi}/lesson/${li + 1}` : null
  const nextModule = mi < (course?.modules?.length || 0) - 1 ? `/course/${courseId}/module/${mi + 1}/lesson/0` : null

  const content = lesson?.content || []
  const totalMcqs = content.filter((b) => b.type === 'mcq').length
  const answeredCount = Object.keys(quizResults).length
  const correctCount = Object.values(quizResults).filter(Boolean).length

  const handleQuizAnswer = (idx, correct) => setQuizResults((prev) => ({ ...prev, [idx]: correct }))

  const toggleComplete = () => {
    setComplete(courseId, lessonKey, !completed)
    if (completed) toast.info('Marked as not complete')
    else toast.success('Lesson completed!')
  }

  // Reset the quiz tally when navigating to another lesson
  useEffect(() => { setQuizResults({}) }, [courseId, mi, li])

  // Remember the last opened lesson (for "continue learning")
  useEffect(() => {
    if (lesson) setLastLesson(courseId, `/course/${courseId}/module/${mi}/lesson/${li}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson])

  // Persist quiz score as answers come in
  useEffect(() => {
    if (answeredCount > 0 && totalMcqs > 0) setQuizScore(courseId, lessonKey, correctCount, totalMcqs)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizResults])

  if (loading || generating) return <main className="page-container"><Skeleton label={generating ? 'Preparing lesson content' : 'Loading lesson'} rows={5} /></main>
  const passRequired = error?.code === 'pass_required'
  const errorNotice = error && <ErrorMessage message={error.message} onRetry={course && !passRequired ? regenerate : undefined}>
    {passRequired && <Link className="btn btn-secondary btn-sm" to="/pricing">View pricing</Link>}
  </ErrorMessage>
  if (error && !lesson) return <main className="page-container">{errorNotice}</main>
  if (!lesson) return null

  return (<div className="reader-layout">
    <aside className="reader-navigation" aria-label="Course outline">
      <Link className="reader-course-link" to={`/course/${courseId}`}><BookOpen size={17} aria-hidden="true" />{course.title}</Link>
      {course.modules.map((module, m) => <details key={module._id || m} open={m === mi}>
        <summary>{module.title}</summary>
        <ul>{module.lessons?.map((entry, l) => <li key={entry._id || l}>
          <Link className="reader-lesson-link" to={`/course/${courseId}/module/${m}/lesson/${l}`} aria-current={m === mi && l === li ? 'page' : undefined}>
            {progress.completedLessons.includes(`${m}-${l}`) && <Check size={14} aria-label="Completed" />}{entry.title}
          </Link>
        </li>)}</ul>
      </details>)}
    </aside>
    <main className="reader-main">
      {errorNotice}
      <nav className="crumbs" aria-label="Breadcrumb"><Link to={`/course/${courseId}`}>Course overview</Link><span aria-hidden="true">/</span><span>{mod?.title}</span></nav>
      <header className="reader-heading"><p className="eyebrow">Lesson {li + 1} of {totalLessons}</p><h1>{lesson.title}</h1>
        <div className="heading-actions">
          <button type="button" className={`btn ${completed ? 'btn-secondary' : 'btn-primary'}`} onClick={toggleComplete}><Check size={18} aria-hidden="true" />{completed ? 'Completed' : 'Mark complete'}</button>
          <TutorChat courseId={courseId} lessonId={lesson._id} />
          {answeredCount > 0 && totalMcqs > 0 && <span className="status-chip">Quiz {correctCount}/{totalMcqs}</span>}
        </div>
      </header>
      {lesson.objectives?.length > 0 && <section className="pane reader-objectives"><h2>Learning objectives</h2><ul>{lesson.objectives.map((objective, index) => <li key={index}><Check size={15} aria-hidden="true" />{objective}</li>)}</ul></section>}
      <div className="reader-content"><LessonRenderer content={content} onQuizAnswer={handleQuizAnswer} /></div>
      <nav className="reader-footer" aria-label="Lesson navigation">
        {prevLesson && <Link className="btn btn-secondary" to={prevLesson}>Previous lesson</Link>}
        {nextLesson || nextModule ? <Link className="btn btn-primary" to={nextLesson || nextModule}>{nextLesson ? 'Next lesson' : 'Next module'}</Link> : <Link className="btn btn-primary" to={`/course/${courseId}`}>Back to course</Link>}
      </nav>
    </main>
    <aside className="reader-controls" aria-label="Lesson tools">
      <h2>Lesson tools</h2>
      <div><Headphones size={17} aria-hidden="true" /><TTSPlayer content={content} /></div>
      <div><FileDown size={17} aria-hidden="true" /><LessonPDFExporter lesson={lesson} content={content} /></div>
      <button type="button" className="btn btn-ghost" onClick={regenerate}>Regenerate lesson</button>
    </aside>
  </div>
  )
}
