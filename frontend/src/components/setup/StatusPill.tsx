import { cn } from '@/lib/utils'

export type RowState = 'ready' | 'missing' | 'downloading'

export function StatusPill({ state }: { state: RowState }) {
  const map: Record<RowState, { classes: string; dot: string; label: string }> = {
    ready: { classes: 'text-success', dot: 'bg-success', label: 'Ready' },
    missing: { classes: 'text-muted-foreground', dot: 'bg-muted-foreground/40', label: 'Missing' },
    downloading: { classes: 'text-primary', dot: 'bg-primary', label: 'Downloading' },
  }
  const entry = map[state]
  return (
    <span className={cn('inline-flex items-center gap-2 text-[14px] font-medium', entry.classes)}>
      <span className={cn('h-2 w-2 rounded-full', entry.dot)} aria-hidden />
      {entry.label}
    </span>
  )
}
