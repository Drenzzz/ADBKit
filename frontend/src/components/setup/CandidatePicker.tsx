import { IconCircleCheck as CheckCircle2 } from '@tabler/icons-react'
import type { BinaryInfo } from '@/lib/types'
import { cn } from '@/lib/utils'

export function CandidatePicker({
  candidates,
  selected,
  onSelect,
}: {
  candidates: BinaryInfo[]
  selected: string
  onSelect: (path: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {candidates.map((candidate) => {
        const isSelected = selected === candidate.path
        return (
          <button
            key={candidate.path}
            type="button"
            onClick={() => onSelect(candidate.path)}
            className={cn(
              'flex items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-left transition-colors duration-150',
              isSelected
                ? 'border-foreground/40 bg-foreground/[0.04] text-foreground'
                : 'border-border/30 text-muted-foreground hover:border-border/60 hover:text-foreground',
            )}
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[14px] text-foreground">{candidate.source}</span>
              <span className="truncate text-[14px] text-muted-foreground">{candidate.path}</span>
            </div>
            {isSelected && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-foreground" />}
          </button>
        )
      })}
    </div>
  )
}
