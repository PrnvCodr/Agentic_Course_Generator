import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, FileText, MessageSquare, Sparkles } from 'lucide-react'
import PromptForm from '../components/PromptForm'
import CourseCard from '../components/CourseCard'
import { EmptyPanel, PageHeading, SectionReveal } from '../components/ui/WorkspaceUI'
import SourceCitations from '../components/SourceCitations'
import ErrorMessage from '../components/ErrorMessage'
import { createWorkspace, generateCourse } from '../utils/api'
import { saveCourse, listCourses } from '../utils/library'
import { hasAuth, isDemo, leaveDemo } from '../utils/demo'

export default function HomePage() {
  const navigate = useNavigate()
  const operation = useRef(null)
  const [initialTopic] = useState(() => sessionStorage.getItem('ttl_topic_draft') || '')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [outline, setOutline] = useState(null)
  const [courses, setCourses] = useState([])
  const [libraryError, setLibraryError] = useState('')
  useEffect(() => {
    sessionStorage.removeItem('ttl_topic_draft')
    let active = true
    listCourses().then((items) => { if (active) setCourses(items) }).catch((failure) => { if (active) setLibraryError(failure.message) })
    return () => { active = false; operation.current?.abort() }
  }, [])

  async function run(topic, documents = false) {
    if (operation.current) return
    const controller = new AbortController()
    operation.current = controller
    setError('')
    setOutline(null)
    setBusy(true)
    try {
      if (documents) {
        const { data } = await createWorkspace(topic, controller.signal)
        if (!controller.signal.aborted) navigate(`/course/${data.course._id}`)
      } else {
        const { data } = await generateCourse(topic, controller.signal)
        if (!controller.signal.aborted) setOutline({ ...data.course, prompt: topic })
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (failure.code === 'pass_required') sessionStorage.setItem('ttl_topic_draft', topic)
        setError(failure)
      }
    } finally {
      operation.current = null
      setBusy(false)
    }
  }

  async function save() {
    setSaving(true)
    setError('')
    try { const course = await saveCourse(outline); navigate(`/course/${course._id}`) }
    catch (failure) { setError(failure) }
    finally { setSaving(false) }
  }

  return <main className="page-container generator-page">
    <PageHeading eyebrow={isDemo ? 'Demo mode' : 'Course studio'} title="What will you learn next?" description={isDemo ? 'Explore a sample course and save your progress in this browser.' : 'Start with a topic or create a course grounded in your learning material.'}>
      {isDemo && hasAuth && <button className="btn btn-secondary" onClick={leaveDemo}>Leave demo</button>}
      <Link className="btn btn-secondary" to="/courses"><BookOpen size={17} aria-hidden="true" />My courses</Link>
    </PageHeading>
    <div className="generator-layout">
      <div className="generator-main">
        <PromptForm initialTopic={initialTopic} onGenerate={run} onWorkspace={!isDemo ? (topic) => run(topic, true) : undefined} loading={busy} onCancel={() => operation.current?.abort()} />
        {error && <ErrorMessage message={error.message}>{error.code === 'pass_required' && <Link className="btn btn-secondary btn-sm" to="/pricing">View pricing</Link>}</ErrorMessage>}
        {outline && <SectionReveal><section className="pane outline-panel" aria-labelledby="outline-title">
          <p className="eyebrow">{isDemo ? 'Sample curriculum' : 'Course preview'}</p>
          <h2 id="outline-title">{outline.title}</h2><p>{outline.description}</p>
          <ol className="outline-modules">{outline.modules.map((module, index) => <li key={index}><strong>{module.title}</strong><span>{module.lessons.length} lessons</span></li>)}</ol>
          <SourceCitations citations={outline.citations} /><button type="button" className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save course'}</button>
        </section></SectionReveal>}
      </div>
      <aside className="pane studio-aside"><h2>Ways to start</h2>
        <div><Sparkles aria-hidden="true" size={20} /><p><strong>Start with a topic</strong>Preview the curriculum before saving it.</p></div>
        <div><FileText aria-hidden="true" size={20} /><p><strong>Build from documents</strong>{isDemo ? 'Sign in to upload your learning material.' : 'Create a workspace, then add a PDF, Markdown, or text file.'}</p></div>
        <div><MessageSquare aria-hidden="true" size={20} /><p><strong>Keep learning as you go</strong>Practice with quizzes and ask the course tutor.</p></div>
        {isDemo && <button type="button" className="btn btn-secondary" onClick={() => run('Active Recall')} disabled={busy}>Open sample course</button>}
      </aside>
    </div>
    <section className="workspace-section"><h2>Recently saved</h2>{libraryError && <ErrorMessage message={libraryError} />}{courses.length > 0 ? <div className="portfolio-grid">{courses.slice(0, 3).map((course) => <CourseCard key={course._id} course={course} />)}</div> : !libraryError && <EmptyPanel title="Your courses will appear here">Save a course to find it again on your next visit.</EmptyPanel>}</section>
  </main>
}
