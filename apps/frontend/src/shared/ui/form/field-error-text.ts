interface FieldMeta {
  isTouched: boolean
  errors: readonly unknown[]
}

const messageOf = (error: unknown): string | null => {
  if (typeof error === 'string') return error
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String(error.message)
  }
  return null
}

export const fieldErrorText = ({ isTouched, errors }: FieldMeta): string | null =>
  isTouched ? (errors.map(messageOf).find((message) => message !== null) ?? null) : null
