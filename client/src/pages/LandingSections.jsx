import { lazy, Suspense, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, ArrowRight, AudioLines, BrainCircuit, ChartNoAxesCombined, CheckCircle2, Database, FileText, MessageSquare, Sparkles } from 'lucide-react'

import AccordionGallery from '../components/react-bits/AccordionGallery/AccordionGallery'

const FlexCarousel = lazy(() => import('../components/react-bits/FlexCarousel/FlexCarousel'))

const featureGroups = [
  {
    src: '/features/course-planning.jpg',
    alt: 'A hand writing in a planner beside a checklist',
    title: 'Design your course',
    features: [
      { title: 'Multi-agent course design', description: 'Specialized agents research your topic, design lessons, and check the result.', Icon: BrainCircuit },
      { title: 'Personalized study', description: 'Get a next-lesson recommendation based on your progress and quiz results.', Icon: Sparkles },
    ],
  },
  {
    src: '/features/study-sources.jpg',
    alt: 'Open books, printed pages, and handwritten notes spread across a desk',
    title: 'Study from your sources',
    features: [
      { title: 'Document knowledge base', description: 'Build a private reference library from PDFs, Markdown, and text files.', Icon: FileText },
      { title: 'Source-grounded retrieval', description: 'Find supporting excerpts in your course material.', Icon: Database },
    ],
  },
  {
    src: '/features/tutoring.jpg',
    alt: 'A tutor and a student working together at a laptop',
    title: 'Learn with support',
    features: [
      { title: 'AI tutor', description: 'Ask a question about a lesson and inspect the citations behind each answer.', Icon: MessageSquare },
      { title: 'Hinglish narration', description: 'Listen to translated lesson text through your browser.', Icon: AudioLines },
    ],
  },
  {
    src: '/features/practice-review.jpg',
    alt: 'Students working through a workbook and taking notes on paper',
    title: 'Practice and review',
    features: [
      { title: 'Practice quizzes', description: 'Check your understanding with interactive questions and explanations.', Icon: CheckCircle2 },
      { title: 'Learning progress', description: 'Keep your place across lessons and see what you’ve finished.', Icon: ChartNoAxesCombined },
    ],
  },
]

const motionQuery = '(prefers-reduced-motion: reduce)'
const reduceMotion = () => matchMedia(motionQuery).matches

function subscribeMotion(callback) {
  const media = matchMedia(motionQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

const narrowWorkflowQuery = '(max-width: 700px)'
const narrowWorkflow = () => matchMedia(narrowWorkflowQuery).matches

function subscribeWorkflow(callback) {
  const media = matchMedia(narrowWorkflowQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

const steps = [
  { image: '/workflow/topic.jpg', label: 'Choose a starting point', detail: 'Enter a topic or upload material into a private course workspace.' },
  { image: '/workflow/curriculum.jpg', label: 'Build your curriculum', detail: 'The agents research your topic, organize lessons, and validate supporting citations.' },
  { image: '/workflow/lessons.jpg', label: 'Work through the lessons', detail: 'Read explanations, explore examples, and save your progress.' },
  { image: '/workflow/practice.jpg', label: 'Test what you learned', detail: 'Take a quiz or ask your course tutor for a grounded explanation.' },
]

function FeatureCarousel() {
  const [active, setActive] = useState(0)
  const [webGL, setWebGL] = useState(null)
  const navigation = useRef(null)
  const reducedMotion = useSyncExternalStore(subscribeMotion, reduceMotion, () => true)
  const current = featureGroups[active]
  const showCanvas = !reducedMotion && webGL !== false
  const showFallback = !showCanvas || webGL === null

  function move(delta) {
    if (showCanvas && navigation.current) navigation.current(delta)
    else setActive((index) => (index + delta + featureGroups.length) % featureGroups.length)
  }

  return <div className="feature-showcase">
    <div className="feature-stage">
      {showFallback && <figure className="feature-static">
        <img src={current.src} alt={current.alt} width="600" height="800" loading="lazy" />
        <figcaption>{current.title}</figcaption>
      </figure>}
      {showCanvas && <Suspense fallback={null}>
        <FlexCarousel items={featureGroups} ariaLabel="Study features" className="feature-carousel"
          preset="liquid" intro="rise" fit="portrait" cardHeight={0.57} gap={14} radius={13}
          bend={0.25} dispersion={0.16} captureWheel={false}
          navigationRef={navigation} onChange={setActive} onAvailabilityChange={setWebGL} />
      </Suspense>}
    </div>

    <div className="feature-detail">
      <div className="feature-detail-heading">
        <p aria-live={showFallback ? 'polite' : 'off'} aria-atomic="true">{current.title}</p>
        <div className="feature-controls">
          <button className="icon-button" type="button" aria-label="Previous study feature" onClick={() => move(-1)}><ArrowLeft size={18} aria-hidden="true" /></button>
          <button className="icon-button" type="button" aria-label="Next study feature" onClick={() => move(1)}><ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="feature-notes">
        {current.features.map(({ title, description, Icon }) => <article key={title}>
          <span className="panel-icon"><Icon size={21} strokeWidth={1.65} aria-hidden="true" /></span>
          <div><h3>{title}</h3><p>{description}</p></div>
        </article>)}
      </div>
    </div>
  </div>
}

export default function LandingSections() {
  const narrow = useSyncExternalStore(subscribeWorkflow, narrowWorkflow, () => false)

  return <>
    <section id="features" className="public-section" aria-labelledby="features-heading">
      <h2 id="features-heading">Everything you need to study a topic</h2>
      <FeatureCarousel />
    </section>

    <section id="workflow" className="public-section public-workflow" aria-labelledby="workflow-heading">
      <div className="workflow-heading">
        <h2 id="workflow-heading">From question to curriculum</h2>
        <a className="btn btn-secondary" href="#start">Start with a topic</a>
      </div>
      <AccordionGallery items={steps} defaultIndex={0} ariaLabel="Course workflow"
        className="workflow-gallery" accentColor="#c0deca" overlayColor="#16231d" textColor="#fffdf5"
        orientation={narrow ? 'vertical' : 'horizontal'} height={narrow ? 280 : 360}
        expandRatio={narrow ? 0.48 : 0.51} gap={narrow ? 8 : 11} radius={14} tilt={narrow ? 0 : 5}
        duration={0.48} parallax={0.3} showCollapsedLabels />
    </section>
  </>
}
