import { FileText } from 'lucide-react'

export default function SourceCitations({ citations }) {
  if (!citations?.length) return null
  return <details className="source-citations">
    <summary><FileText size={15} aria-hidden="true" /> Sources ({citations.length})</summary>
    <ul>{citations.map(({ id, name, page, excerpt }, index) => <li key={`${id}-${index}`}>
      <details><summary>{name}{name.startsWith('Lesson: ') ? '' : ` · Page ${page}`}</summary><blockquote>{excerpt}</blockquote></details>
    </li>)}</ul>
  </details>
}
