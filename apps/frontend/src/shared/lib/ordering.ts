interface Positioned {
  id: string
  position: number
}

export const byPosition = (a: Positioned, b: Positioned): number => a.position - b.position

export const positionAt = (list: readonly Positioned[], index: number): number => {
  const before = list[index - 1]
  const after = list[index]
  if (before && after) return (before.position + after.position) / 2
  if (before) return before.position + 1
  if (after) return after.position - 1
  return 0
}

export const isSamePosition = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9
