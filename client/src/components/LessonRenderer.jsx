import { motion } from 'framer-motion'
import { fadeUp } from '../utils/motion'
import HeadingBlock from './blocks/HeadingBlock'
import ParagraphBlock from './blocks/ParagraphBlock'
import CodeBlock from './blocks/CodeBlock'
import VideoBlock from './blocks/VideoBlock'
import MCQBlock from './blocks/MCQBlock'

export default function LessonRenderer({ content = [], onQuizAnswer }) {
  if (!content.length) {
    return (
      <div className="lesson-empty">
        <p className="text-secondary">No content available for this lesson yet.</p>
      </div>
    )
  }

  const renderBlock = (block, i) => {
    switch (block.type) {
      case 'heading':
        return <HeadingBlock text={block.text} />
      case 'paragraph':
        return <ParagraphBlock text={block.text} />
      case 'code':
        return <CodeBlock language={block.language} code={block.text} />
      case 'video':
        return <VideoBlock query={block.query || block.url} />
      case 'mcq':
        return <MCQBlock question={block.question} options={block.options} answer={block.answer} explanation={block.explanation} onAnswer={(correct) => onQuizAnswer?.(i, correct)} />
      default:
        return null
    }
  }

  return (
    <div className="lesson-renderer">
      {content.map((block, i) => (
        <motion.div key={i} variants={fadeUp} initial="initial" whileInView="animate" viewport={{ once: true, amount: 0.15 }}>
          {renderBlock(block, i)}
        </motion.div>
      ))}

      <style>{`
        .lesson-renderer {
          display: flex;
          flex-direction: column;
          gap: var(--space-lg);
        }
        .lesson-empty {
          padding: var(--space-2xl);
          text-align: center;
        }
      `}</style>
    </div>
  )
}
