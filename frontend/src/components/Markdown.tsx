import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { getToken } from '../api/client'

type Props = {
  children: string
  className?: string
  /** When true, prefix /api image/link URLs with the auth token. */
  withAuthMedia?: boolean
}

/** Turn bare `[ ]` / `[x]` lines into GFM task-list items. */
function normalizeTaskLists(markdown: string): string {
  return markdown.replace(
    /^(\s*)(?:[-*+]\s+)?\[([ xX])\](\s+)(.*)$/gm,
    (_, indent: string, mark: string, space: string, text: string) => {
      const checked = mark === 'x' || mark === 'X' ? 'x' : ' '
      return `${indent}- [${checked}]${space}${text}`
    },
  )
}

const baseComponents: Components = {
  li: ({ className, children, ...props }) => {
    const isTask = typeof className === 'string' && className.includes('task-list-item')
    return (
      <li
        className={isTask ? `${className} md-todo` : className}
        {...props}
      >
        {children}
      </li>
    )
  },
  input: ({ checked, ...props }) => {
    if (props.type === 'checkbox' || checked !== undefined) {
      return (
        <input
          type="checkbox"
          className="md-todo-check"
          checked={!!checked}
          disabled
          readOnly
          aria-label={checked ? 'Completed todo' : 'Open todo'}
        />
      )
    }
    return <input {...props} checked={checked} />
  },
}

const authComponents: Components = {
  ...baseComponents,
  img: ({ src = '', alt = '' }) => {
    const withTok = src.includes('token=')
      ? src
      : `${src}${src.includes('?') ? '&' : '?'}token=${encodeURIComponent(getToken() || '')}`
    return <img src={withTok} alt={alt} className="doc-inline-img" />
  },
  a: ({ href = '', children }) => {
    const withTok =
      href.startsWith('/api/') && !href.includes('token=')
        ? `${href}${href.includes('?') ? '&' : '?'}token=${encodeURIComponent(getToken() || '')}`
        : href
    return (
      <a href={withTok} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  },
}

export function Markdown({ children, className, withAuthMedia = false }: Props) {
  return (
    <div className={className ? `md-preview ${className}` : 'md-preview'}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={withAuthMedia ? authComponents : baseComponents}
      >
        {normalizeTaskLists(children)}
      </ReactMarkdown>
    </div>
  )
}
