import * as Accordion from '@radix-ui/react-accordion'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookOpen, Check, ChevronDown, Layers, Play } from 'lucide-react'
import ErrorMessage from '../components/ErrorMessage'
import CourseKnowledge from '../components/CourseKnowledge'
import SourceCitations from '../components/SourceCitations'
import { CourseLink, EmptyPanel, PageHeading, ProgressMeter, Skeleton } from '../components/ui/WorkspaceUI'
import { isDemo } from '../utils/demo'
import { getCourse } from '../utils/library'
import { completion, resumePath } from '../utils/courseDisplay'
import { useCourseProgress } from '../hooks/useProgress'

export default function CoursePage() {
  const { id } = useParams()
  const [course, setCourse] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const progress = useCourseProgress(id)
  useEffect(() => {
    let active = true
    getCourse(id).then((value) => { if (active) { setCourse(value); setError('') } })
      .catch((failure) => { if (active) setError(failure.message) })
    return () => { active = false }
  }, [id, retry])

  if (error) return <main className="page-container"><ErrorMessage message={error} onRetry={() => { setError(''); setRetry(retry + 1) }} /></main>
  if (!course) return <main className="page-container"><Skeleton label="Loading course" /></main>
  const { total, completed, percent } = completion(course, progress)
  const resume = resumePath(course, progress)
  const firstLesson = course.modules.findIndex((module) => module.lessons?.length)

  return <main className="page-container course-view">
    <nav className="crumbs" aria-label="Breadcrumb"><Link to="/courses">My courses</Link><span aria-hidden="true">/</span><span>{course.title}</span></nav>
    <section className="course-overview pane">
      <PageHeading eyebrow={course.draft ? 'Draft workspace' : isDemo ? 'Sample course' : 'Course overview'} title={course.title} description={course.description || (course.draft ? 'Add learning material and generate a curriculum from your sources.' : '')}>
        {firstLesson >= 0 && <CourseLink to={resume.endsWith(id) ? `/course/${id}/module/${firstLesson}/lesson/0` : resume} className="btn btn-primary">{progress.lastLesson ? 'Continue learning' : 'Start learning'}</CourseLink>}
      </PageHeading>
      <div className="course-overview-meta"><span><Layers size={18} aria-hidden="true" />{course.modules.length} modules</span><span><BookOpen size={18} aria-hidden="true" />{total} lessons</span>{course.tags?.map((tag, index) => <span className="status-chip" key={index}>{tag}</span>)}</div>
      {total > 0 && <div className="course-overview-progress"><ProgressMeter value={percent} label="Course completion" /><p>{completed} of {total} lessons completed</p></div>}
      <SourceCitations citations={course.citations} />
    </section>
    <div className="course-columns">
      <section className="course-curriculum" aria-labelledby="curriculum-heading"><h2 id="curriculum-heading">Curriculum</h2>
        {course.modules.length === 0 && <EmptyPanel title="No lessons yet">Generate a curriculum from the files in your knowledge base.</EmptyPanel>}
        <Accordion.Root type="multiple" defaultValue={['module-0']}>
        {course.modules.map((module, mi) => <Accordion.Item className="pane module-card" key={module._id || mi} value={`module-${mi}`}>
          <Accordion.Header><Accordion.Trigger className="module-trigger"><span className="panel-icon"><Layers size={19} aria-hidden="true" /></span><span><strong>{module.title}</strong><small>{module.lessons?.length ?? 0} {module.lessons?.length === 1 ? 'lesson' : 'lessons'}</small></span><ChevronDown size={18} aria-hidden="true" /></Accordion.Trigger></Accordion.Header>
          <Accordion.Content><ul>{module.lessons?.map((lesson, li) => {
            const done = progress.completedLessons.includes(`${mi}-${li}`)
            return <li key={lesson._id || li}><Link to={`/course/${id}/module/${mi}/lesson/${li}`}>{done ? <Check size={16} aria-label="Completed" /> : <Play size={14} aria-hidden="true" />}<span>{lesson.title}{lesson.objectives?.length ? <small>{lesson.objectives[0]}</small> : null}</span></Link></li>
          })}</ul></Accordion.Content>
        </Accordion.Item>)}
        </Accordion.Root>
      </section>
      {!isDemo && <CourseKnowledge key={id} course={course} onUpdated={setCourse} />}
    </div>
  </main>
}
