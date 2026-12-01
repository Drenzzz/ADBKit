import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  IconFileSearch as FileSearch,
  IconDownload as Download,
  IconCircleCheck as CheckCircle2,
  IconAlertTriangle as AlertTriangle,
  IconDeviceDesktop as Monitor,
} from '@tabler/icons-react'
import { Button } from '@astryxdesign/core/Button'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { Skeleton } from '@astryxdesign/core/Skeleton'
import { useSetupWizardStore } from '@/stores/useSetupWizardStore'
import { useBinaryDownload } from '@/hooks/useBinaryDownload'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { getSetupState, selectBinaryFile, setCustomBinary } from '@/services/binaryService'
import { StatusPill, type RowState } from './StatusPill'
import { CandidatePicker } from './CandidatePicker'
import { cn } from '@/lib/utils'

function cleanVersion(v?: string) {
  if (!v) return ''
  return v.replace(/<[^>]*>/g, '').replace(/.*\bversion\s+/i, '').replace(/^scrcpy\s+/i, '').trim()
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton height={80} width="100%" radius={4} />
    </div>
  )
}

export function ScrcpyStep({ embedded = false, autoScan = true }: { embedded?: boolean; autoScan?: boolean }) {
  const { setupState, loading, error, setSetupState, setLoading, setError } = useSetupWizardStore()
  const { getState, download } = useBinaryDownload()
  const [scanned, setScanned] = useState(false)
  const reduced = useReducedMotion()

  const handleScan = async () => {
    setLoading(true)
    setError(null)
    try {
      const state = await getSetupState()
      setSetupState(state)
      setScanned(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Scan failed')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!autoScan) {
      if (setupState) setScanned(true)
      return
    }
    if (!scanned && !loading && !setupState) void handleScan()
    else if (setupState) setScanned(true)
  }, [setupState, autoScan])

  const handleSelectFile = async () => {
    try {
      const path = await selectBinaryFile('scrcpy')
      if (path) {
        await setCustomBinary('scrcpy', path)
        setSetupState(await getSetupState())
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Selection failed')
    }
  }

  const handlePickCandidate = async (path: string) => {
    try {
      await setCustomBinary('scrcpy', path)
      setSetupState(await getSetupState())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Selection failed')
    }
  }

  const status = setupState?.status
  const ready = status?.scrcpy?.status === 'ready'
  const dl = getState('scrcpy')
  const rowState: RowState = dl.downloading ? 'downloading' : ready ? 'ready' : 'missing'
  const candidates = status?.scrcpyCandidates ?? []
  const selectedPath = status?.scrcpy?.path ?? ''

  return (
    <motion.section
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0 } : { duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
      className={cn('flex w-full flex-col gap-4 text-left', embedded && 'gap-3')}
    >
      <div className="flex items-center gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted/40 text-muted-foreground">
          <Monitor className="h-5 w-5" />
        </div>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[24px] font-semibold tracking-tight text-foreground">Scrcpy</h2>
          <p className="text-[16px] text-muted-foreground">Screen mirroring & clipboard</p>
        </div>
      </div>

      {loading && autoScan && <LoadingSkeleton />}

      <AnimatePresence initial={false}>
        {error && !scanned && !loading && autoScan && (
          <motion.div
            key="scan-error"
            initial={reduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={reduced ? { duration: 0 } : { duration: 0.2 }}
            className="flex items-center justify-between gap-3 rounded-lg border border-warning/35 bg-warning/10 px-3 py-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              <p className="text-[14px] text-warning">{error}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={handleScan} className="h-9 shrink-0 text-[14px]" label="Retry" />
          </motion.div>
        )}
      </AnimatePresence>

      {(scanned || !autoScan) && !loading && (
        <div className="flex flex-col gap-4 overflow-hidden rounded-xl border border-border/50 bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-[16px] font-semibold text-foreground">Scrcpy</span>
              <span className="text-[14px] text-muted-foreground">
                {ready ? `v${cleanVersion(status?.scrcpy?.version)}` : 'Screen mirroring tool'}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <StatusPill state={rowState} />
              {ready && status?.scrcpy?.version && (
                <span className="font-mono text-[13px] text-muted-foreground">
                  {cleanVersion(status.scrcpy.version)}
                </span>
              )}
            </div>
          </div>

          {dl.downloading && <ProgressBar label="Downloading scrcpy" isLabelHidden value={50} max={100} variant="accent" />}

          {!ready && candidates.length > 1 && !dl.downloading && (
            <CandidatePicker candidates={candidates} selected={selectedPath} onSelect={(p) => void handlePickCandidate(p)} />
          )}

          {!ready && !dl.downloading && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void download('scrcpy').then(async () => setSetupState(await getSetupState()))}
                className="h-9 text-[14px]"
                icon={<Download className="h-4 w-4" />}
                label="Download scrcpy"
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleSelectFile()}
                className="h-9 text-[14px] text-muted-foreground hover:text-foreground"
                icon={<FileSearch className="h-4 w-4" />}
                label="Link local file"
              />
            </div>
          )}

          {ready && (
            <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" /> Ready — screen mirroring enabled
            </div>
          )}
        </div>
      )}
    </motion.section>
  )
}
