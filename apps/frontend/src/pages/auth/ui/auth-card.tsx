import type { ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
}

export const AuthCard = ({ title, children }: Props) => (
  <div className="grid min-h-screen place-items-center p-6">
    <div className="grid w-[min(400px,100%)] gap-[0.85rem] rounded-xl border border-border bg-card p-6 shadow-panel">
      <h1 className="text-[1.55rem] tracking-[-0.03em]">{title}</h1>
      {children}
    </div>
  </div>
)
