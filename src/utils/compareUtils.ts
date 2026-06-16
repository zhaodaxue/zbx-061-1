import type { Log, LogMetrics, DestinationRatio } from '@/api/timber'

export interface ParsedCompareUrl {
  log1Id: number | null
  log2Id: number | null
  isCompare: boolean
}

export function parseCompareUrl(params: URLSearchParams): ParsedCompareUrl {
  const log1 = params.get('log1')
  const log2 = params.get('log2')
  const log1Id = log1 !== null ? Number(log1) : null
  const log2Id = log2 !== null ? Number(log2) : null
  return {
    log1Id: Number.isFinite(log1Id) ? log1Id : null,
    log2Id: Number.isFinite(log2Id) ? log2Id : null,
    isCompare: log1Id !== null && log2Id !== null && Number.isFinite(log1Id) && Number.isFinite(log2Id),
  }
}

export function parseEntryCompareUrl(params: URLSearchParams): number | null {
  const c1 = params.get('compare1')
  if (c1 === null) return null
  const n = Number(c1)
  return Number.isFinite(n) ? n : null
}

export interface DegradeResult {
  degraded: boolean
  message: string | null
  log1Id: number | null
  log2Id: number | null
  forceSingleLogId: number | null
}

export function degradeCompareState(
  parsed: ParsedCompareUrl,
  allLogs: Log[],
  fallbackFirstLogId: number | null
): DegradeResult {
  const { log1Id, log2Id, isCompare } = parsed
  const exists = (id: number | null) => id !== null && allLogs.some((l) => l.id === id)

  if (!isCompare) {
    return {
      degraded: false,
      message: null,
      log1Id: null,
      log2Id: null,
      forceSingleLogId: null,
    }
  }

  if (log1Id === log2Id) {
    return {
      degraded: true,
      message: '两根原木相同，已降级为单根查看',
      log1Id: null,
      log2Id: null,
      forceSingleLogId: log1Id,
    }
  }

  const l1Exists = exists(log1Id)
  const l2Exists = exists(log2Id)

  if (!l1Exists && !l2Exists) {
    return {
      degraded: true,
      message: '两根原木均已删除，已降级为普通查看',
      log1Id: null,
      log2Id: null,
      forceSingleLogId: fallbackFirstLogId,
    }
  }
  if (!l1Exists) {
    return {
      degraded: true,
      message: '第一根原木已删除，已降级为单根查看第二根',
      log1Id: null,
      log2Id: null,
      forceSingleLogId: log2Id,
    }
  }
  if (!l2Exists) {
    return {
      degraded: true,
      message: '第二根原木已删除，已降级为单根查看第一根',
      log1Id: null,
      log2Id: null,
      forceSingleLogId: log1Id,
    }
  }

  return {
    degraded: false,
    message: null,
    log1Id,
    log2Id,
    forceSingleLogId: null,
  }
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10
}

export interface DestDiff {
  type: string
  label: string
  pctDiff: number
  weightDiff: number
}

export interface CompareDiffResult {
  wasteRateDiff: number
  destDiffs: DestDiff[]
}

export function computeCompareDiff(a: LogMetrics, b: LogMetrics): CompareDiffResult {
  const wasteRateDiff = round1(b.wasteRate - a.wasteRate)

  const allTypes = new Map<string, string>()
  a.destinations.forEach((d) => allTypes.set(d.type, d.label))
  b.destinations.forEach((d) => {
    if (!allTypes.has(d.type)) allTypes.set(d.type, d.label)
  })

  const pctByType = (arr: DestinationRatio[]) => {
    const map = new Map<string, DestinationRatio>()
    arr.forEach((d) => map.set(d.type, d))
    return map
  }
  const aMap = pctByType(a.destinations)
  const bMap = pctByType(b.destinations)

  const destDiffs: DestDiff[] = []
  allTypes.forEach((label, type) => {
    const aD = aMap.get(type)
    const bD = bMap.get(type)
    destDiffs.push({
      type,
      label: aD?.label || bD?.label || label,
      pctDiff: round1((bD?.percentage || 0) - (aD?.percentage || 0)),
      weightDiff: round1((bD?.weight || 0) - (aD?.weight || 0)),
    })
  })

  return { wasteRateDiff, destDiffs }
}

export const HIGHLIGHTABLE_TYPES = ['锯材', '木片', '薪材', '弃料', '未分配']

export function isHighlightable(label: string): boolean {
  return HIGHLIGHTABLE_TYPES.includes(label)
}

export function computeRowOpacity(label: string, highlightType: string | null): number {
  if (highlightType === null) return 1
  if (!isHighlightable(label)) return 1
  return highlightType === label ? 1 : 0.35
}

export function shouldDimLink(target: string, highlightType: string | null, logNodeName: string): boolean {
  if (highlightType === null) return false
  if (target === logNodeName) return false
  return target !== highlightType
}

export function diffColor(diff: number): 'pos' | 'neg' | 'zero' {
  if (diff > 0) return 'pos'
  if (diff < 0) return 'neg'
  return 'zero'
}

export function formatDiff(n: number, suffix = ''): string {
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(1)}${suffix}`
}
