import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LiveTelemetry } from '../LiveTelemetry'
import { useDeviceStore } from '@/stores/useDeviceStore'
import { useMetricsHistoryStore } from '@/stores/metricsHistoryStore'

vi.mock('@/hooks/useMonitor', () => ({
  useMonitor: () => ({
    snapshot: {
      serial: 'ABC123',
      cpuUsage: 56.8,
      ramUsage: 53.8,
      ramUsedBytes: 5920000000,
      ramTotalBytes: 11010000000,
      networkRxSec: 2048,
      networkTxSec: 1024,
      uptimeSeconds: 3600,
    },
    polling: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

describe('LiveTelemetry CPU chart', () => {
  beforeEach(() => {
    useDeviceStore.setState({
      activeSerial: 'ABC123',
      deviceInfo: {
        serial: 'ABC123',
        state: 'device',
        mode: 'adb',
      },
    })
    useMetricsHistoryStore.getState().reset()
  })

  it('shows collecting state when fewer than 2 samples exist', () => {
    useMetricsHistoryStore.setState({ cpuHistory: [42] })
    render(<LiveTelemetry />)
    expect(screen.getByText('Collecting samples...')).toBeInTheDocument()
  })

  it('renders full polyline to right edge with a single circular endpoint dot', () => {
    useMetricsHistoryStore.setState({ cpuHistory: [40, 50, 60, 56.8] })
    const { container } = render(<LiveTelemetry />)

    const polyline = container.querySelector('polyline')
    expect(polyline).toBeTruthy()
    expect(polyline?.getAttribute('points')).toContain('320.0,')
    expect(container.querySelectorAll('circle')).toHaveLength(0)

    const dots = screen.getAllByTestId('cpu-chart-dot')
    expect(dots).toHaveLength(1)
  })
})
