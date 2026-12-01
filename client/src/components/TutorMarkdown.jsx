import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function TutorMarkdown({ children }) {
  return <div className="assistant-markdown"><ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} disallowedElements={['img']} unwrapDisallowed>{children}</ReactMarkdown></div>
}
