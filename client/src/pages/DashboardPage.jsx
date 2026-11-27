import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { listCourses } from '../utils/library'
import { useAllProgress } from '../hooks/useProgress'
import { pageVariants, fadeUp, staggerContainer } from '../utils/motion'
import LoadingSpinner from '../components/LoadingSpinner'

const lessonCount = (course) =>
  (course.modules || []).reduce((a, m) => a + (m.lessons?.length || 0), 0)

export default function DashboardPage() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState(null)
  const progress = useAllProgress()

  useEffect(() => {
    listCourses().then(setCourses).catch(() => setCourses([]))
  }, [])

  const stats = useMemo(() => {
    const list = courses || []
    const perCourse = list.map((c) => {
      const total = lessonCount(c)
      const p = progress[c._id] || { completedLessons: [], quizScores: {} }
      const done = (p.completedLessons || []).length
      const scores = Object.values(p.quizScores || {})
      const correct = scores.reduce((a, s) => a + (s.correct || 0), 0)
      const totalQ = scores.reduce((a, s) => a + (s.total || 0), 0)
      return { id: c._id, title: c.title, total, done, quizzes: scores.length, correct, totalQ, pct: total ? Math.round((done / total) * 100) : 0 }
    })
    const completed = perCourse.reduce((a, c) => a + c.done, 0)
    const quizzes = perCourse.reduce((a, c) => a + c.quizzes, 0)
    const correctSum = perCourse.reduce((a, c) => a + c.correct, 0)
    const totalQSum = perCourse.reduce((a, c) => a + c.totalQ, 0)
    const accuracy = totalQSum ? Math.round((correctSum / totalQSum) * 100) : 0
    return { courses: list.length, completed, accuracy, quizzes, perCourse }
  }, [courses, progress])

  if (courses === null) {
    return <div className="page-container"><LoadingSpinner message="Loading your dashboard..." /></div>
  }

  const cards = [
    { label: 'Courses', value: stats.courses, icon: '◫' },
    { label: 'Lessons Completed', value: stats.completed, icon: '✓' },
    { label: 'Quizzes Taken', value: stats.quizzes, icon: '◎' },
    { label: 'Quiz Accuracy', value: `${stats.accuracy}%`, icon: '◆' },
  ]

  const C = 2 * Math.PI * 52
  const dash = C * (stats.accuracy / 100)

  return (
    <motion.div className="page-container" variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <header className="dash-header">
        <div>
          <h1 className="gradient-text">Dashboard</h1>
          <p className="text-secondary" style={{ marginTop: 6 }}>Your learning at a glance.</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/')}>Generate New Course</button>
      </header>

      {stats.courses === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">✦</div>
          <h3 className="empty-state-title">No data yet</h3>
          <p className="empty-state-text">Generate and study a course to see your stats appear here.</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('/')}>Get started</button>
        </div>
      ) : (
        <>
          <motion.div className="dash-cards" variants={staggerContainer} initial="initial" animate="animate">
            {cards.map((c) => (
              <motion.div key={c.label} className="dash-card glass-card" variants={fadeUp}>
                <span className="dash-card-icon">{c.icon}</span>
                <div>
                  <div className="dash-card-value">{c.value}</div>
                  <div className="dash-card-label">{c.label}</div>
                </div>
              </motion.div>
            ))}
          </motion.div>

          <div className="dash-grid">
            <motion.div className="dash-panel glass-card" variants={fadeUp} initial="initial" animate="animate">
              <h3 className="dash-panel-title">Quiz Accuracy</h3>
              <div className="ring-wrap">
                <svg width="140" height="140" viewBox="0 0 140 140">
                  <circle cx="70" cy="70" r="52" fill="none" stroke="var(--border-normal)" strokeWidth="12" />
                  <motion.circle
                    cx="70" cy="70" r="52" fill="none" stroke="var(--brand-start)" strokeWidth="12" strokeLinecap="round"
                    strokeDasharray={C}
                    initial={{ strokeDashoffset: C }}
                    animate={{ strokeDashoffset: C - dash }}
                    transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                    transform="rotate(-90 70 70)"
                  />
                </svg>
                <div className="ring-center">
                  <span className="ring-value">{stats.accuracy}%</span>
                  <span className="ring-sub">{stats.quizzes} quizzes</span>
                </div>
              </div>
            </motion.div>

            <motion.div className="dash-panel glass-card" variants={fadeUp} initial="initial" animate="animate">
              <h3 className="dash-panel-title">Course Completion</h3>
              <div className="bars">
                {stats.perCourse.map((c) => (
                  <button key={c.id} className="bar-row" onClick={() => navigate(`/course/${c.id}`)}>
                    <span className="bar-title truncate">{c.title}</span>
                    <div className="bar-track">
                      <motion.div
                        className="bar-fill"
                        initial={{ width: 0 }}
                        animate={{ width: `${c.pct}%` }}
                        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                    <span className="bar-pct">{c.pct}%</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        </>
      )}

      <style>{`
        .dash-header { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--space-lg); flex-wrap: wrap; margin-bottom: var(--space-xl); }
        .dash-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--space-md); margin-bottom: var(--space-lg); }
        .dash-card { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-lg); }
        .dash-card-icon { width: 42px; height: 42px; border-radius: var(--radius-md); background: var(--bg-elevated); display: flex; align-items: center; justify-content: center; font-size: 1.1rem; color: var(--brand-start); flex-shrink: 0; }
        .dash-card-value { font-size: 1.6rem; font-weight: 800; color: var(--text-primary); line-height: 1; }
        .dash-card-label { font-size: 0.78rem; color: var(--text-muted); margin-top: 4px; }
        .dash-grid { display: grid; grid-template-columns: 260px 1fr; gap: var(--space-lg); }
        .dash-panel { padding: var(--space-lg); }
        .dash-panel-title { font-size: 1rem; margin-bottom: var(--space-lg); }
        .ring-wrap { position: relative; display: flex; align-items: center; justify-content: center; }
        .ring-center { position: absolute; display: flex; flex-direction: column; align-items: center; }
        .ring-value { font-size: 1.6rem; font-weight: 800; color: var(--text-primary); }
        .ring-sub { font-size: 0.72rem; color: var(--text-muted); }
        .bars { display: flex; flex-direction: column; gap: var(--space-md); }
        .bar-row { display: grid; grid-template-columns: 150px 1fr 44px; align-items: center; gap: var(--space-md); background: transparent; border: none; cursor: pointer; padding: 0; }
        .bar-title { font-size: 0.85rem; color: var(--text-secondary); text-align: left; }
        .bar-track { height: 8px; border-radius: var(--radius-full); background: var(--bg-elevated); overflow: hidden; }
        .bar-fill { height: 100%; border-radius: var(--radius-full); background: var(--brand-gradient); }
        .bar-pct { font-size: 0.78rem; color: var(--text-muted); text-align: right; font-weight: 600; }
        @media (max-width: 720px) { .dash-grid { grid-template-columns: 1fr; } .bar-row { grid-template-columns: 110px 1fr 40px; } }
      `}</style>
    </motion.div>
  )
}
