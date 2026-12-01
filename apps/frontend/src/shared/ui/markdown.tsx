import { cn } from 'cn'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { withToken } from '@/shared/api'

interface Props {
  children: string
  className?: string
}

const normalizeTaskLists = (markdown: string): string =>
  markdown.replaceAll(
    /^(\s*)(?:[-*+]\s+)?\[([ xX])\](\s+)(.*)$/gm,
    (_match, indent: string, mark: string, space: string, text: string) =>
      `${indent}- [${mark.toLowerCase()}]${space}${text}`,
  )

const PLUGINS = [remarkGfm]

const COMPONENTS: Components = {
  img: ({ src, alt }) => (
    <img src={typeof src === 'string' ? withToken(src) : undefined} alt={alt ?? ''} />
  ),
  a: ({ href, children }) => (
    <a href={href === undefined ? undefined : withToken(href)} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  input: ({ checked }) => (
    <input
      type="checkbox"
      checked={checked ?? false}
      disabled
      readOnly
      aria-label={checked ? 'Completed todo' : 'Open todo'}
    />
  ),
}

export const Markdown = ({ children, className }: Props) => (
  <div className={cn('markdown', className)}>
    <ReactMarkdown remarkPlugins={PLUGINS} components={COMPONENTS}>
      {normalizeTaskLists(children)}
    </ReactMarkdown>
  </div>
)
