import { useEffect, useState } from 'react'
import { IconWifi, IconUsb, IconPlugConnected } from '@tabler/icons-react'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import {
  connectWireless,
  disconnectWireless,
  enableWirelessTCPIP,
  getWirelessHistory,
  saveWirelessHistory,
} from '@/services/deviceService'
import { useDeviceStore } from '@/stores/useDeviceStore'
import type { WirelessHistoryEntry } from '@/lib/types'
import { toast } from '@/lib/toast'

export function ConnectionPanel() {
  const { devices } = useDeviceStore()
  const [ip, setIp] = useState('')
  const [port, setPort] = useState('5555')
  const [deviceName, setDeviceName] = useState('')
  const [history, setHistory] = useState<WirelessHistoryEntry[]>([])
  const [selectedAddress, setSelectedAddress] = useState('')
  const [enabling, setEnabling] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)

  const hasUsbDevice = devices.some((d) => d.mode === 'adb' && d.state === 'device')
  const busy = connecting || disconnecting

  useEffect(() => {
    let cancelled = false
    void getWirelessHistory()
      .then((entries) => {
        if (!cancelled) setHistory(entries)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const handleEnable = async () => {
    setEnabling(true)
    try {
      const message = await enableWirelessTCPIP(port)
      toast.success('Wireless mode enabled', { description: message })
    } catch (e) {
      toast.error('Could not enable wireless mode', {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setEnabling(false)
    }
  }

  const handleConnect = async () => {
    if (!ip) {
      toast.error('IP address is required')
      return
    }
    setConnecting(true)
    try {
      const address = `${ip.trim()}:${port.trim()}`
      const message = await connectWireless(address)
      toast.success('Device connected', { description: message })

      const entry = { address, name: deviceName.trim() || address }
      const next = [
        entry,
        ...history.filter((saved) => saved.address.toLowerCase() !== address.toLowerCase()),
      ]
      setHistory(next)
      setSelectedAddress(address)
      try {
        await saveWirelessHistory(next)
      } catch (e) {
        toast.error('Could not save device', {
          description: e instanceof Error ? e.message : String(e),
        })
      }
    } catch (e) {
      toast.error('Connection failed', {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    if (!ip) {
      toast.error('IP address is required')
      return
    }
    setDisconnecting(true)
    try {
      const address = `${ip.trim()}:${port.trim()}`
      const message = await disconnectWireless(address)
      toast.success('Device disconnected', { description: message })
    } catch (e) {
      toast.error('Disconnection failed', {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setDisconnecting(false)
    }
  }

  function loadSaved(address: string) {
    setSelectedAddress(address)
    const entry = history.find((saved) => saved.address === address)
    if (!entry) return
    const separator = address.lastIndexOf(':')
    if (separator > 0) {
      setIp(address.slice(0, separator))
      setPort(address.slice(separator + 1))
    }
    setDeviceName(entry.name)
  }

  return (
    <div className="m3-surface flex h-full flex-col justify-between p-5">
      <VStack gap={4}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <HStack gap={2} vAlign="center">
            <IconWifi size={18} stroke={1.75} className="text-[var(--color-text-secondary)]" />
            <Heading level={2} weight="semibold">Wireless connection</Heading>
          </HStack>

          {history.length > 0 && (
            // shortcut: native select, Astryx Selector uses popover positioning that is unreliable in WebKitGTK.
            <select
              aria-label="Saved wireless devices"
              value={selectedAddress}
              onChange={(event) => loadSaved(event.target.value)}
              disabled={busy}
              className="h-9 max-w-[220px] rounded-lg bg-[var(--color-surface-inset)] px-2.5 text-[14px] text-[var(--color-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
            >
              <option value="">Saved devices</option>
              {history.map((entry) => (
                <option key={entry.address} value={entry.address}>
                  {entry.name} ({entry.address})
                </option>
              ))}
            </select>
          )}
        </div>

        <VStack gap={3}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_110px]">
            <TextInput
              label="Device IP"
              placeholder="Device IP (e.g. 192.168.1.5)"
              value={ip}
              onChange={(value) => {
                setIp(value)
                setSelectedAddress('')
              }}
              isDisabled={busy}
              size="lg"
            />
            <TextInput
              label="Port"
              placeholder="5555"
              value={port}
              onChange={setPort}
              isDisabled={busy}
              size="lg"
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[180px] flex-1">
              <TextInput
                label="Name"
                placeholder="Device name (optional)"
                value={deviceName}
                onChange={setDeviceName}
                isDisabled={busy}
                size="lg"
              />
            </div>
            <HStack gap={2} className="shrink-0">
              <Button
                label="Connect IP"
                icon={<IconWifi size={16} stroke={1.75} />}
                variant="primary"
                isLoading={connecting}
                isDisabled={busy || !ip}
                onClick={handleConnect}
              />
              <Button
                label="Disconnect"
                icon={<IconPlugConnected size={16} stroke={1.75} />}
                variant="secondary"
                isLoading={disconnecting}
                isDisabled={busy || !ip}
                onClick={handleDisconnect}
              />
            </HStack>
          </div>
        </VStack>

        <div className="m3-inset flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <HStack gap={3} vAlign="center" className="min-w-0 flex-1">
            <IconUsb size={18} stroke={1.75} className="shrink-0 text-[var(--color-text-secondary)]" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <Text type="body" weight="semibold">USB setup</Text>
              <Text type="body" color="secondary">
                Enable wireless listener on port {port.trim() || '5555'} while connected by cable.
              </Text>
            </div>
          </HStack>
          <Button
            label="Activate TCP/IP"
            icon={<IconUsb size={16} stroke={1.75} />}
            variant="secondary"
            isLoading={enabling}
            isDisabled={!hasUsbDevice}
            onClick={handleEnable}
          />
        </div>
      </VStack>
    </div>
  )
}
