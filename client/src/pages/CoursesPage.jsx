import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import CourseCard from '../components/CourseCard'
import ErrorMessage from '../components/ErrorMessage'
import { EmptyPanel, PageHeading, SectionReveal, Skeleton } from '../components/ui/WorkspaceUI'
import { useCourseLibrary } from '../hooks/useCourseLibrary'
import { useAllProgress } from '../hooks/useProgress'
import { deleteCourse } from '../utils/library'
import { completion } from '../utils/courseDisplay'

export default function CoursesPage() {
  const { courses, loading, error, retry, remove } = useCourseLibrary()
  const progress = useAllProgress()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [pending, setPending] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState('')
  const dialog = useRef(null)
  useEffect(() => {
    if (pending && !dialog.current.open) dialog.current.showModal()
    if (!pending && dialog.current.open) dialog.current.close()
  }, [pending])

  const filtered = courses.filter((course) => {
    const pct = completion(course, progress[course._id]).percent
    const status = course.draft ? 'draft' : pct === 100 ? 'complete' : (pct > 0 || progress[course._id]?.lastLesson) ? 'active' : 'new'
    return (filter === 'all' || status === filter) && [course.title, course.description, ...(course.tags ?? [])].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  })

  async function confirm() {
    setDeleting(true)
    setActionError('')
    try { await deleteCourse(pending._id); remove(pending._id); setPending(null) }
    catch (failure) { setActionError(failure.message) }
    finally { setDeleting(false) }
  }

  return <main className="page-container">
    <PageHeading eyebrow="Library" title="My courses" description="Find saved courses, review your progress, and pick up where you left off."><Link className="btn btn-primary" to="/"><Plus size={18} aria-hidden="true" />Create course</Link></PageHeading>
    <div className="library-filters">
      <label className="search-control"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Search courses" placeholder="Search courses or tags" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <select aria-label="Filter by course status" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All statuses</option><option value="active">In progress</option><option value="new">Ready to start</option><option value="complete">Completed</option><option value="draft">Draft workspaces</option></select>
    </div>
    {loading ? <Skeleton label="Loading your courses" /> : error ? <ErrorMessage message={error} onRetry={retry} /> : filtered.length
      ? <SectionReveal><div className="portfolio-grid">{filtered.map((course) => <CourseCard key={course._id} course={course} onDelete={(item) => { setActionError(''); setPending(item) }} />)}</div></SectionReveal>
      : courses.length ? <EmptyPanel title="No matching courses">Try a different search term or status.</EmptyPanel> : <EmptyPanel title="Your library is empty" action="Create a course">A saved course will appear here.</EmptyPanel>}
    <dialog ref={dialog} className="workspace-dialog" onCancel={(event) => { event.preventDefault(); if (!deleting) setPending(null) }} aria-labelledby="delete-course-title">
      <h2 id="delete-course-title">Delete this course?</h2><p>{pending?.title} and its saved learning data will be removed.</p>
      {actionError && <p role="alert">{actionError}</p>}
      <div className="heading-actions"><button type="button" className="btn btn-secondary" onClick={() => setPending(null)} disabled={deleting}>Keep course</button><button type="button" className="btn btn-primary" onClick={confirm} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete course'}</button></div>
    </dialog>
  </main>
}
