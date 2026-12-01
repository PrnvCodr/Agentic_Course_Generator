import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, ChartNoAxesCombined, CircleHelp, Clock3, Plus } from 'lucide-react'
import { useAllProgress } from '../hooks/useProgress'
import { useCourseLibrary } from '../hooks/useCourseLibrary'
import { useMotionEffects } from '../hooks/useMotionEffects'
import { useAuth } from '../hooks/useAuth'
import { getNextLesson } from '../utils/api'
import { completion, coursePath, resumePath } from '../utils/courseDisplay'
import { CourseLink, EffectPanel, EmptyPanel, PageHeading, ProgressMeter, SectionReveal, Skeleton } from '../components/ui/WorkspaceUI'
import CourseCard from '../components/CourseCard'
import ErrorMessage from '../components/ErrorMessage'
import CountUp from '../components/react-bits/CountUp/CountUp'
import AnimatedList from '../components/react-bits/AnimatedList/AnimatedList'

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, isDemo } = useAuth()
  const { courses, loading, error, retry } = useCourseLibrary()
  const progress = useAllProgress()
  const effects = useMotionEffects()
  const [next, setNext] = useState(null)
  const recent = courses.filter((course) => progress[course._id]?.lastLesson)
    .sort((first, second) => (progress[second._id]?.lastAccessedAt || '').localeCompare(progress[first._id]?.lastAccessedAt || ''))
  const current = recent[0] ?? courses.find((course) => !course.draft)
  const currentId = current?._id

  useEffect(() => {
    if (!currentId || isDemo) return
    const abort = new AbortController()
    getNextLesson(currentId, abort.signal).then(({ data }) => setNext({ courseId: currentId, lesson: data.lesson })).catch(() => {})
    return () => abort.abort()
  }, [currentId, isDemo])

  const courseProgress = courses.map((course) => ({ course, ...completion(course, progress[course._id]) }))
  const lessons = courseProgress.reduce((total, row) => total + row.completed, 0)
  const scores = courses.flatMap((course) => Object.values(progress[course._id]?.quizScores ?? {}))
  const correct = scores.reduce((total, score) => total + score.correct, 0)
  const questions = scores.reduce((total, score) => total + score.total, 0)
  const stats = [[BookOpen, 'Saved courses', courses.length], [CheckCircle2, 'Completed lessons', lessons], [CircleHelp, 'Lessons with quiz results', scores.length], [ChartNoAxesCombined, 'Quiz accuracy', questions ? Math.round(correct * 100 / questions) : null, '%']]
  const recommendation = next?.courseId === currentId ? next?.lesson : null

  return <main className="page-container">
    <PageHeading eyebrow={isDemo ? 'Demo dashboard' : 'Your dashboard'} title={isDemo ? 'Welcome, learner' : `Welcome${user?.given_name ? `, ${user.given_name}` : ' back'}`} description="See your learning progress and find your next lesson.">
      <Link className="btn btn-primary" to="/"><Plus size={18} aria-hidden="true" />Create course</Link>
    </PageHeading>
    {loading ? <Skeleton label="Loading dashboard" rows={5} /> : error ? <ErrorMessage message={error} onRetry={retry} /> : <>
      <div className="stats-grid">{stats.map(([Icon, label, value, suffix]) => <EffectPanel className="metric-card" key={label}>
        <Icon size={20} aria-hidden="true" /><strong>{value === null ? '—' : effects ? <CountUp to={value} suffix={suffix ?? ''} duration={0.65} /> : `${value}${suffix ?? ''}`}</strong><span>{label}</span>
      </EffectPanel>)}</div>
      {courses.length ? <>
        <div className="dashboard-work">
          <section className="pane dash-next"><p className="eyebrow">Continue learning</p>
            {current ? <><h2>{current.title}</h2><p>{recommendation?.reason || current.description || 'Open your course to see available lessons.'}</p>
              <CourseLink to={resumePath(current, progress[currentId])} className="btn btn-primary">{progress[currentId]?.lastLesson ? 'Resume lesson' : 'Open course'}</CourseLink>
              {recommendation && <p className="recommendation">Recommended next <Link to={recommendation.path}>{recommendation.title}</Link></p>}</> : <><h2>Build a curriculum</h2><p>Open a draft and add learning material to start creating lessons.</p><CourseLink to={coursePath(courses[0]._id)}>Open draft</CourseLink></>}
          </section>
          <section className="pane dash-status"><h2>Course progress</h2><ul>{courseProgress.slice(0, 6).map(({ course, completed, total, percent }) => <li key={course._id}><Link to={coursePath(course._id)}>{course.title}</Link><p>{completed} of {total} lessons</p><ProgressMeter value={percent} label={`Progress in ${course.title}`} /></li>)}</ul></section>
        </div>
        <section className="workspace-section"><h2>Recent learning activity</h2>
          {recent.length ? effects ? <AnimatedList items={recent.map((course) => ({ title: course.title, path: resumePath(course, progress[course._id]), id: course._id, subtitle: 'Resume last lesson' }))} renderItem={(item) => <span className="activity-label"><Clock3 size={16} aria-hidden="true" />{item.title}<small>{item.subtitle}</small></span>} onItemSelect={(item) => navigate(item.path)} width="100%" maxHeight={260} frame={false} selectOnHover={false} animateOnce showGradients={false} />
            : <ul className="activity-static">{recent.map((course) => <li key={course._id}><Link to={resumePath(course, progress[course._id])}><Clock3 size={16} aria-hidden="true" />{course.title}</Link></li>)}</ul>
            : <EmptyPanel title="No lessons opened yet">Open a lesson to track where you left off.</EmptyPanel>}
        </section>
        <section className="workspace-section"><h2>Recently saved courses</h2><SectionReveal><div className="portfolio-grid">{courses.slice(0, 3).map((course) => <CourseCard course={course} key={course._id} />)}</div></SectionReveal></section>
      </> : <section className="workspace-section"><EmptyPanel title="Start your first course" action="Create a course">Lesson activity and quiz results will appear as you learn.</EmptyPanel></section>}
    </>}
  </main>
}
