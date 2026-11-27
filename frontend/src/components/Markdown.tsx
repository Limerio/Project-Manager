import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { getToken } from '../api/client'

type Props = {
  children: string
  className?: string
  withAuthMedia?: boolean
}

const authComponents: Components = {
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
        components={withAuthMedia ? authComponents : undefined}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
