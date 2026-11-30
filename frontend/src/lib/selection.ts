export function toggleVisibleSelection<T extends { localPath: string }>(
  current: string[],
  visible: T[],
): string[] {
  const visibleSet = new Set(visible.map((f) => f.localPath))
  const currentSet = new Set(current)
  const allVisibleSelected = visible.every((f) => currentSet.has(f.localPath))
  if (allVisibleSelected) {
    return current.filter((p) => !visibleSet.has(p))
  }
  const merged = new Set(current)
  visible.forEach((f) => merged.add(f.localPath))
  return Array.from(merged)
}

export function selectedCountSet(current: string[]): number {
  return current.length
}

export function selectedCountSetFromSet(currentSet: Set<string>): number {
  return currentSet.size
}
