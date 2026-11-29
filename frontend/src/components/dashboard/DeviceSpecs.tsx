import { motion, useReducedMotion } from 'motion/react'
import {
  IconBrandAndroid,
  IconBuildingFactory2,
  IconCpu,
  IconInfoCircle,
  IconShieldCheck,
} from '@tabler/icons-react'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { useDevices } from '@/hooks/useDevices'

interface SpecItem {
  label: string
  value?: string
  icon: typeof IconBrandAndroid
}

function SpecValue({ value, index }: { value: string; index: number }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.15 : 0.35, delay: reduced ? 0 : 0.25 + index * 0.04, ease: [0.16, 1, 0.3, 1] }}
    >
      <Text type="body" weight="semibold" hasTabularNumbers maxLines={1}>
        {value}
      </Text>
    </motion.div>
  )
}

export function DeviceSpecs() {
  const { deviceInfo } = useDevices()

  if (!deviceInfo) {
    return (
      <div className="m3-surface h-full p-5">
        <VStack gap={3}>
          <HStack gap={2} vAlign="center">
            <IconInfoCircle size={18} stroke={1.75} className="text-[var(--color-text-secondary)]" />
            <Heading level={2} weight="semibold">Specifications</Heading>
          </HStack>
          <Text type="body" color="secondary">No device details available.</Text>
        </VStack>
      </div>
    )
  }

  const specs: SpecItem[] = [
    { label: 'Android', value: deviceInfo.androidVersion, icon: IconBrandAndroid },
    { label: 'Security patch', value: deviceInfo.securityPatch, icon: IconShieldCheck },
    { label: 'Manufacturer', value: deviceInfo.manufacturer, icon: IconBuildingFactory2 },
    { label: 'Architecture', value: deviceInfo.abis, icon: IconCpu },
  ]

  return (
    <div className="m3-surface flex h-full flex-col justify-between p-5">
      <VStack gap={4} className="flex-1">
        <HStack gap={2} vAlign="center">
          <IconInfoCircle size={18} stroke={1.75} className="text-[var(--color-text-secondary)]" />
          <Heading level={2} weight="semibold">Specifications</Heading>
        </HStack>

        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          {specs.map((spec, index) => {
            const Icon = spec.icon
            return (
              <div key={spec.label} className="m3-inset flex min-w-0 flex-col justify-center gap-1.5 p-4">
                <HStack gap={1.5} vAlign="center">
                  <Icon size={16} stroke={1.75} className="shrink-0 text-[var(--color-text-secondary)]" />
                  <Text type="body" color="secondary" maxLines={1}>{spec.label}</Text>
                </HStack>
                <SpecValue value={spec.value || 'Unknown'} index={index} />
              </div>
            )
          })}
        </div>
      </VStack>
    </div>
  )
}
