import { Link } from 'react-router-dom'
import { BookOpen, FolderOpen, Layers, Trash2 } from 'lucide-react'
import { useCourseProgress } from '../hooks/useProgress'
import { completion, coursePath, dateLabel, resumePath } from '../utils/courseDisplay'
import { CourseLink, EffectPanel, ProgressMeter } from './ui/WorkspaceUI'

export default function CourseCard({ course, onDelete }) {
  const progress = useCourseProgress(course._id)
  const { total, percent } = completion(course, progress)
  const path = coursePath(course._id)
  const date = dateLabel(course.createdAt)

  return <EffectPanel className="portfolio-card">
    <div className="portfolio-card-top"><span className="panel-icon">{course.draft ? <FolderOpen size={21} aria-hidden="true" /> : <BookOpen size={21} aria-hidden="true" />}</span>{course.draft && <span className="status-chip">Draft</span>}</div>
    <h3><Link to={path}>{course.title}</Link></h3>
    {course.description && <p>{course.description}</p>}
    {!!course.tags?.length && <div className="tag-list">{course.tags.slice(0, 3).map((tag, index) => <span key={index}>{tag}</span>)}</div>}
    <div className="portfolio-meta"><Layers size={15} aria-hidden="true" /><span>{course.modules?.length ?? 0} modules · {total} lessons</span>{date && <time dateTime={course.createdAt}>{date}</time>}</div>
    {!course.draft && <ProgressMeter value={percent} label={`Progress in ${course.title}`} />}
    <div className="portfolio-actions"><CourseLink to={resumePath(course, progress)}>{course.draft ? 'Open workspace' : progress.lastLesson ? 'Continue learning' : 'View course'}</CourseLink>
      {onDelete && <button type="button" className="icon-button" onClick={() => onDelete(course)} aria-label={`Delete ${course.title}`}><Trash2 size={16} aria-hidden="true" /></button>}</div>
  </EffectPanel>
}
