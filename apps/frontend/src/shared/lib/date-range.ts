export const formatRange = (startsOn: string | null, endsOn: string | null): string =>
  `${startsOn ?? '…'} → ${endsOn ?? '…'}`

export const emptyToNull = (value: string): string | null => (value === '' ? null : value)
