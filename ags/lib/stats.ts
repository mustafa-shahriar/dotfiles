import { createPoll } from "ags/time"
import { readFile } from "ags/file"

type CpuSample = { idle: number; total: number }
type CpuReading = { sample: CpuSample | null; percent: number | null }

function readCpuSample(): CpuSample {
  const first = readFile("/proc/stat").split("\n")[0]
  const values = first.trim().split(/\s+/).slice(1, 9).map(Number)
  const idle = (values[3] ?? 0) + (values[4] ?? 0)
  return { idle, total: values.reduce((sum, value) => sum + value, 0) }
}

function readMemoryPercent(): number {
  const values = new Map<string, number>()
  for (const line of readFile("/proc/meminfo").split("\n")) {
    const match = line.match(/^([^:]+):\s+(\d+)/)
    if (match) values.set(match[1], Number(match[2]))
  }
  const total = values.get("MemTotal") ?? 0
  const available = values.get("MemAvailable") ?? 0
  if (!total) return 0
  return ((total - available) / total) * 100
}

function levelClass(percent: number | null): string {
  if (percent === null) return ""
  if (percent >= 90) return "stat-critical"
  if (percent >= 70) return "stat-high"
  return ""
}

function formatPercent(percent: number | null): string {
  return percent === null ? "--%" : `${Math.round(percent)}%`
}

export const cpu = createPoll<CpuReading>(
  { sample: null, percent: null },
  2000,
  (previous) => {
    const current = readCpuSample()
    if (!previous.sample) return { sample: current, percent: null }
    const idleDelta = current.idle - previous.sample.idle
    const totalDelta = current.total - previous.sample.total
    const percent = totalDelta > 0
      ? Math.max(0, Math.min(100, 100 * (1 - idleDelta / totalDelta)))
      : 0
    return { sample: current, percent }
  },
)

export const memory = createPoll<number | null>(null, 2000, readMemoryPercent)

export const cpuValue = cpu((reading) => formatPercent(reading.percent))
export const memoryValue = memory((percent) => formatPercent(percent))

export const cpuText = cpu((reading) => `CPU ${formatPercent(reading.percent)}`)
export const memoryText = memory((percent) => `MEM ${formatPercent(percent)}`)

export const cpuLevelClass = cpu((reading) =>
  ["stat-item", "stat-cpu", levelClass(reading.percent)]
    .filter(Boolean)
    .join(" "),
)

export const memoryLevelClass = memory((percent) =>
  ["stat-item", "stat-memory", levelClass(percent)]
    .filter(Boolean)
    .join(" "),
)
