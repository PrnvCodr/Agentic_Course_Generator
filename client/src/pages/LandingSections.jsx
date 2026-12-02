import { useEffect, useState, useSyncExternalStore } from 'react'
import { AudioLines, BookOpen, BrainCircuit, CheckCircle2, ChartNoAxesCombined, Database, FileText, Layers, MessageSquare, Sparkles, Code2, Network, Leaf, Box, Workflow } from 'lucide-react'
import CircularCarousel from '../components/react-bits/CircularCarousel/CircularCarousel'
import AccordionGallery from '../components/react-bits/AccordionGallery/AccordionGallery'
import LogoLoop from '../components/react-bits/LogoLoop/LogoLoop'
import AnimatedContent from '../components/react-bits/AnimatedContent/AnimatedContent'
import BlurText from '../components/react-bits/BlurText/BlurText'
import GlareHover from '../components/react-bits/GlareHover/GlareHover'
import Magnet from '../components/react-bits/Magnet/Magnet'
import { useMotionEffects } from '../hooks/useMotionEffects'

const features = [
  { title: 'Multi-agent course design', subtitle: 'Specialized agents research your topic, design lessons and check the result.', Icon: BrainCircuit },
  { title: 'Source-grounded retrieval', subtitle: 'Hybrid search finds supporting excerpts in your course material.', Icon: Database },
  { title: 'AI tutor', subtitle: 'Ask questions in context and inspect the citations behind each answer.', Icon: MessageSquare },
  { title: 'Document knowledge base', subtitle: 'Upload PDFs, Markdown and text files to build your own reference library.', Icon: FileText },
  { title: 'Personalized study', subtitle: 'Get a next-lesson recommendation from your course progress and quiz results.', Icon: Sparkles },
  { title: 'Practice quizzes', subtitle: 'Check comprehension with interactive questions and explanations.', Icon: CheckCircle2 },
  { title: 'Learning progress', subtitle: 'Keep your place and track which lessons you finish.', Icon: ChartNoAxesCombined },
  { title: 'Hinglish narration', subtitle: 'Listen to translated lesson text through your browser.', Icon: AudioLines },
]
const renderFeature = ({ Icon, title }) => (
  <div className="feature-carousel-card">
    <Icon size={72} strokeWidth={1.35} />
    <span>{title}</span>
  </div>
)
const steps = [
  { image: '/workflow/topic.jpg', label: 'Choose a starting point', detail: 'Enter a topic or upload learning material into a private course workspace.' },
  { image: '/workflow/curriculum.jpg', label: 'Build your curriculum', detail: 'The agents research, organize lessons and validate supporting citations.' },
  { image: '/workflow/lessons.jpg', label: 'Work through the lessons', detail: 'Read explanations, explore examples and save your progress.' },
  { image: '/workflow/practice.jpg', label: 'Test what you learned', detail: 'Take a quiz or ask your course tutor for a grounded explanation.' },
]
const workflowQuery = '(max-width: 560px)'
const isNarrowWorkflow = () => matchMedia(workflowQuery).matches
function subscribeWorkflow(callback) {
  const media = matchMedia(workflowQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}
const tech = [[Code2,'React'],[Box,'Node.js'],[Workflow,'LangGraph'],[Network,'LangChain'],[Leaf,'MongoDB'],[Database,'Qdrant'],[Layers,'Redis'],[BookOpen,'MCP']]
const logos = tech.map(([Icon, name]) => ({ title: name, node: <span className="stack-logo"><Icon size={19} aria-hidden="true" />{name}</span> }))

export default function LandingSections({ onBegin }) {
  const effects = useMotionEffects()
  const narrowWorkflow = useSyncExternalStore(subscribeWorkflow, isNarrowWorkflow)
  const [activeStep, setActiveStep] = useState(0)

  useEffect(() => {
    const hash = window.location.hash
    if (hash === '#features' || hash === '#workflow') {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
    }
  }, [])

  return <div className="public-lower">
    <section id="features" className="public-section">
      <p className="eyebrow">The platform</p>
      <h2>Everything you need to learn deeply.</h2>
      <div className="feature-carousel">
        <CircularCarousel
          items={features}
          renderCard={renderFeature}
          ariaLabel="Platform features"
          preset="cylinder"
          intro={effects ? 'rise' : 'none'}
          autoplay="off"
          cardWidth={260}
          aspectRatio={1.06}
          gap={30}
          curve={0}
          tilt={-12}
          depthFade={0.38}
          fadeColor="var(--bg-base)"
          cornerRadius={22}
          captions
          captionSpace={158}
          navigation
        />
      </div>
    </section>
    <section className="public-section public-workflow" id="workflow">
      <div>
        <p className="eyebrow">How it works</p>
        <h2>Start with a question. Finish with a plan.</h2>
        <p>Choose a step to see how a topic becomes a course.</p>
        <a className="btn btn-secondary workflow-start" href="#start">Start with a topic</a>
      </div>
      <div className="workflow-gallery">
        <AccordionGallery
          items={steps}
          defaultIndex={0}
          ariaLabel="Course workflow"
          accentColor="#C5F500"
          overlayColor="#0A0A08"
          expandRatio={0.56}
          gap={8}
          height={narrowWorkflow ? 232 : 348}
          orientation={narrowWorkflow ? 'vertical' : 'horizontal'}
          showCollapsedLabels={narrowWorkflow}
          tilt={narrowWorkflow ? 0 : 5}
          parallax={0.3}
          onChange={setActiveStep}
        />
        <p className="workflow-gallery-detail" aria-live="polite">{steps[activeStep].detail}</p>
      </div>
    </section>
    <section className="public-section tech-section">
      <h2>Built with</h2>
      {effects ? <LogoLoop logos={logos} speed={38} logoHeight={25} gap={48} intro={false} fadeOut pauseOnHover draggable={false} ariaLabel="Technologies used in Text-to-Learn" /> : <div className="static-stack">{logos.map(({ title, node }) => <span key={title}>{node}</span>)}</div>}
    </section>
    <section className="public-section public-outro">
      {effects ? <AnimatedContent distance={14} duration={0.45} initialOpacity={0.74}>
        <GlareHover glareColor="#FF6B00" glareOpacity={0.13} borderRadius="28px" className="outro-panel">
          <div><h2 aria-label="What will you learn next?"><span aria-hidden="true"><BlurText text="What will you learn next?" delay={65} distance={8} /></span></h2><Magnet padding={20} magnetStrength={10}><button className="btn btn-primary" onClick={onBegin}>Build a course</button></Magnet></div>
        </GlareHover>
      </AnimatedContent> : <div className="outro-panel"><div><h2>What will you learn next?</h2><button className="btn btn-primary" onClick={onBegin}>Build a course</button></div></div>}
    </section>
  </div>
}
