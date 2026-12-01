import type { ReactNode } from 'react'

interface Props {
  title: ReactNode
  children: ReactNode
}

export const DocumentToolbar = ({ title, children }: Props) => (
  <div className="mb-4 flex min-w-0 flex-wrap items-start justify-between gap-[0.85rem] border-b border-border pb-[0.85rem]">
    <div className="flex min-w-0 flex-[1_1_220px] items-start gap-[0.65rem]">{title}</div>
    <div className="flex shrink-0 items-center justify-end gap-[0.4rem]">{children}</div>
  </div>
)
