import { createContext, use } from 'react'

export interface ConfirmOptions {
  title: string
  description?: string
  action: string
}

export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm | null>(null)

export const useConfirm = (): Confirm => {
  const confirm = use(ConfirmContext)
  if (confirm === null) throw new Error('useConfirm must be used inside ConfirmProvider')
  return confirm
}
