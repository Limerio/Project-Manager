import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
}

export const PageMessage = ({ children }: Props) => (
  <div className="flex min-h-screen flex-col">
    <div className="px-6 py-12 text-center text-muted-foreground">{children}</div>
  </div>
)
