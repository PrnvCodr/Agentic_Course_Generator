import { lazy, Suspense } from 'react'
import HeadingBlock from './blocks/HeadingBlock'
import ParagraphBlock from './blocks/ParagraphBlock'
const CodeBlock = lazy(() => import('./blocks/CodeBlock'))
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
        return <Suspense fallback={<pre><code>{block.text}</code></pre>}><CodeBlock language={block.language} code={block.text} /></Suspense>
      case 'video':
        return <VideoBlock query={block.query} url={block.url} />
      case 'mcq':
        return <MCQBlock question={block.question} options={block.options} answer={block.answer} explanation={block.explanation} onAnswer={(correct) => onQuizAnswer?.(i, correct)} />
      default:
        return null
    }
  }

  return (
    <div className="lesson-renderer">
      {content.map((block, i) => (
        <div key={i}>
          {renderBlock(block, i)}
        </div>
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
