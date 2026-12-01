export default function SourceCitations({ citations }) {
  if (!citations?.length) return null
  return <details className="source-citations">
    <summary>Sources ({citations.length})</summary>
    <ul>
      {citations.map(({ id, name, page, excerpt }) => (
        <li key={id}><strong>{name}{name.startsWith('Lesson: ') ? '' : ` · Page ${page}`}</strong><blockquote>{excerpt}</blockquote></li>
      ))}
    </ul>
  </details>
}
