import { useState, useEffect, useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { TrendingDown, Scale, Package, GitCompare, X, AlertTriangle, ArrowLeftRight } from 'lucide-react'
import { timberApi, type Log, type SankeyData, type LogMetrics, type DestinationRatio } from '@/api/timber'

const DEST_COLORS: Record<string, string> = {
  锯材: '#d97706',
  木片: '#0891b2',
  薪材: '#16a34a',
  弃料: '#dc2626',
  未分配: '#9ca3af',
}

interface LogReviewData {
  log: Log
  sankey: SankeyData
  metrics: LogMetrics
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

export default function ReviewPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [degradeMsg, setDegradeMsg] = useState('')

  const [data1, setData1] = useState<LogReviewData | null>(null)
  const [data2, setData2] = useState<LogReviewData | null>(null)
  const [highlightType, setHighlightType] = useState<string | null>(null)

  const log1Id = searchParams.get('log1') ? Number(searchParams.get('log1')) : null
  const log2Id = searchParams.get('log2') ? Number(searchParams.get('log2')) : null
  const isCompare = log1Id !== null && log2Id !== null

  useEffect(() => {
    loadLogs()
  }, [])

  useEffect(() => {
    if (logs.length === 0) return

    if (isCompare) {
      if (log1Id === log2Id) {
        setDegradeMsg('两根原木相同，已降级为单根查看')
        const params = new URLSearchParams()
        params.set('log', String(log1Id))
        setSearchParams(params, { replace: true })
        return
      }
      const l1 = logs.find((l) => l.id === log1Id)
      const l2 = logs.find((l) => l.id === log2Id)
      if (!l1 && !l2) {
        setDegradeMsg('两根原木均已删除，已降级为普通查看')
        setSearchParams(new URLSearchParams(), { replace: true })
        return
      }
      if (!l1) {
        setDegradeMsg('第一根原木已删除，已降级为单根查看第二根')
        const params = new URLSearchParams()
        params.set('log', String(log2Id))
        setSearchParams(params, { replace: true })
        return
      }
      if (!l2) {
        setDegradeMsg('第二根原木已删除，已降级为单根查看第一根')
        const params = new URLSearchParams()
        params.set('log', String(log1Id))
        setSearchParams(params, { replace: true })
        return
      }
      loadCompareData(log1Id, log2Id)
    } else {
      const singleLogId = searchParams.get('log')
        ? Number(searchParams.get('log'))
        : logs[0]?.id ?? null
      if (singleLogId !== null) {
        const exists = logs.find((l) => l.id === singleLogId)
        if (exists) {
          loadSingleData(singleLogId)
        } else if (logs.length > 0) {
          setDegradeMsg('指定原木已删除，已切换到第一根')
          const params = new URLSearchParams()
          params.set('log', String(logs[0].id))
          setSearchParams(params, { replace: true })
        }
      }
    }
  }, [logs, log1Id, log2Id, isCompare])

  async function loadLogs() {
    try {
      const data = await timberApi.getLogs()
      setLogs(data)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function loadSingleData(logId: number) {
    setLoading(true)
    setError('')
    try {
      const [log, sankey, metrics] = await Promise.all([
        timberApi.getLog(logId),
        timberApi.getSankey(logId),
        timberApi.getMetrics(logId),
      ])
      setData1({ log, sankey, metrics })
      setData2(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function loadCompareData(id1: number, id2: number) {
    setLoading(true)
    setError('')
    setHighlightType(null)
    try {
      const [[log1, sankey1, metrics1], [log2, sankey2, metrics2]] = await Promise.all([
        Promise.all([timberApi.getLog(id1), timberApi.getSankey(id1), timberApi.getMetrics(id1)]),
        Promise.all([timberApi.getLog(id2), timberApi.getSankey(id2), timberApi.getMetrics(id2)]),
      ])
      setData1({ log: log1, sankey: sankey1, metrics: metrics1 })
      setData2({ log: log2, sankey: sankey2, metrics: metrics2 })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  function handleSelectSingle(logId: number) {
    const params = new URLSearchParams()
    params.set('log', String(logId))
    setSearchParams(params)
  }

  function handleExitCompare() {
    if (data1) {
      const params = new URLSearchParams()
      params.set('log', String(data1.log.id))
      setSearchParams(params)
    } else {
      navigate('/review')
    }
  }

  function handleSankeyClick(side: 'left' | 'right', nodeName: string) {
    const destTypes = ['锯材', '木片', '薪材', '弃料', '未分配']
    if (destTypes.includes(nodeName)) {
      setHighlightType((prev) => (prev === nodeName ? null : nodeName))
    }
  }

  function getSankeyOption(data: SankeyData, side: 'left' | 'right'): echarts.EChartsOption {
    const nodeColors = data.nodes.map((node) => {
      const baseColor = DEST_COLORS[node.name] || '#6b7280'
      const isDimmed = highlightType !== null && highlightType !== node.name && ['锯材', '木片', '薪材', '弃料', '未分配'].includes(node.name)
      return {
        name: node.name,
        itemStyle: {
          color: baseColor,
          opacity: isDimmed ? 0.3 : 1,
        },
      }
    })

    const logNodeName = data.nodes[0]?.name || ''

    const links = data.links.map((link) => {
      const isTargetHighlighted = highlightType !== null && link.target === highlightType
      const isDimmed = highlightType !== null && !isTargetHighlighted && link.target !== logNodeName
      return {
        ...link,
        lineStyle: {
          color: 'gradient',
          curveness: 0.5,
          opacity: isDimmed ? 0.15 : isTargetHighlighted ? 0.9 : 0.6,
        },
      }
    })

    return {
      title: {
        text: side === 'left' ? '原木 A' : '原木 B',
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: 16,
          fontWeight: 'bold',
          color: '#78350f',
        },
        subtext: side === 'left' ? (data1?.log.log_number || '') : (data2?.log.log_number || ''),
        subtextStyle: {
          fontSize: 12,
          color: '#92400e',
        },
      },
      tooltip: {
        trigger: 'item',
        triggerOn: 'mousemove',
        formatter: (params: unknown) => {
          const p = params as { name: string; value?: number; data?: { value?: number } }
          const value = p.value ?? p.data?.value ?? 0
          return `<strong>${p.name}</strong><br/>重量: ${value.toFixed(2)} kg`
        },
      },
      series: [
        {
          type: 'sankey',
          emphasis: { focus: 'adjacency' },
          data: nodeColors,
          links,
          lineStyle: {
            color: 'gradient',
            curveness: 0.5,
            opacity: 0.6,
          },
          label: {
            fontSize: 13,
            fontWeight: 'bold',
          },
          left: '8%',
          right: '8%',
          top: 70,
          bottom: 20,
        },
      ],
    }
  }

  function onEvents(side: 'left' | 'right') {
    return {
      click: (params: unknown) => {
        const p = params as { name?: string; dataType?: string }
        if (p.name && (p.dataType === 'node' || p.dataType === undefined)) {
          handleSankeyClick(side, p.name)
        }
      },
    }
  }

  const diffData = useMemo(() => {
    if (!data1 || !data2) return null
    const m1 = data1.metrics
    const m2 = data2.metrics
    const wasteRateDiff = round1(m2.wasteRate - m1.wasteRate)

    const allTypes = new Set<string>()
    m1.destinations.forEach((d) => allTypes.add(d.type))
    m2.destinations.forEach((d) => allTypes.add(d.type))

    const destDiffs: Array<{
      type: string
      label: string
      pctDiff: number
      weightDiff: number
    }> = []

    allTypes.forEach((type) => {
      const d1 = m1.destinations.find((d) => d.type === type)
      const d2 = m2.destinations.find((d) => d.type === type)
      const label = d1?.label || d2?.label || type
      destDiffs.push({
        type,
        label,
        pctDiff: round1((d2?.percentage || 0) - (d1?.percentage || 0)),
        weightDiff: round1((d2?.weight || 0) - (d1?.weight || 0)),
      })
    })

    return { wasteRateDiff, destDiffs }
  }, [data1, data2])

  function renderSidebar(metrics: LogMetrics, side: 'left' | 'right') {
    const isHighlighted = (label: string) => highlightType === null || highlightType === label
    const rowOpacity = (label: string) => (isHighlighted(label) ? 1 : 0.35)

    return (
      <div className="space-y-4">
        <div className="bg-white rounded-xl shadow-md p-5">
          <h3 className="font-semibold text-amber-900 mb-4 flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-red-600" />
            弃料率
          </h3>
          <div
            className="text-4xl font-bold mb-1 transition-opacity"
            style={{
              color: '#dc2626',
              opacity: highlightType === null || highlightType === '弃料' ? 1 : 0.35,
            }}
          >
            {metrics.wasteRate.toFixed(1)}%
          </div>
          <div className="text-sm text-gray-500">
            弃料 {metrics.wasteWeight.toFixed(2)} kg / 毛重 {metrics.grossWeight.toFixed(2)} kg
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-5">
          <h3 className="font-semibold text-amber-900 mb-4 flex items-center gap-2">
            <Scale className="w-5 h-5 text-amber-600" />
            重量概览
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">毛重</span>
              <span className="font-semibold text-gray-900">{metrics.grossWeight.toFixed(2)} kg</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">已分配</span>
              <span className="font-semibold text-green-600">{metrics.totalAllocated.toFixed(2)} kg</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">未分配</span>
              <span className="font-semibold text-gray-400">{metrics.remaining.toFixed(2)} kg</span>
            </div>
            <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500"
                style={{
                  width: `${metrics.grossWeight > 0 ? (metrics.totalAllocated / metrics.grossWeight) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-5">
          <h3 className="font-semibold text-amber-900 mb-4 flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-600" />
            去向占比
          </h3>
          {metrics.destinations.length === 0 ? (
            <p className="text-gray-400 text-sm">暂无去向数据</p>
          ) : (
            <div className="space-y-3">
              {metrics.destinations.map((dest) => {
                const color = DEST_COLORS[dest.label] || '#6b7280'
                const opacity = rowOpacity(dest.label)
                return (
                  <div
                    key={dest.type}
                    className="transition-opacity cursor-pointer"
                    style={{ opacity }}
                    onClick={() => setHighlightType((prev) => (prev === dest.label ? null : dest.label))}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                        <span className="text-sm text-gray-700">{dest.label}</span>
                      </div>
                      <span className="text-sm font-semibold text-gray-900">
                        {dest.percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${dest.percentage}%`, backgroundColor: color }}
                      />
                    </div>
                    <div className="text-xs text-gray-400 mt-1 text-right">
                      {dest.weight.toFixed(2)} kg
                    </div>
                  </div>
                )
              })}
              {metrics.remaining > 0.001 && (
                <div
                  className="transition-opacity cursor-pointer"
                  style={{ opacity: rowOpacity('未分配') }}
                  onClick={() => setHighlightType((prev) => (prev === '未分配' ? null : '未分配'))}
                >
                  <div className="flex justify-between items-center mb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: DEST_COLORS['未分配'] }} />
                      <span className="text-sm text-gray-700">未分配</span>
                    </div>
                    <span className="text-sm font-semibold text-gray-900">
                      {metrics.grossWeight > 0 ? ((metrics.remaining / metrics.grossWeight) * 100).toFixed(1) : '0.0'}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  function renderDiffPanel() {
    if (!diffData) return null

    const fmtDiff = (n: number, suffix = '') => {
      const sign = n > 0 ? '+' : ''
      return `${sign}${n.toFixed(1)}${suffix}`
    }
    const diffColor = (n: number) => {
      if (n > 0) return 'text-red-600'
      if (n < 0) return 'text-green-600'
      return 'text-gray-500'
    }

    return (
      <div className="space-y-4">
        <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl shadow-md p-5 border border-indigo-200">
          <h3 className="font-semibold text-indigo-900 mb-4 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-indigo-600" />
            差值 (B − A)
          </h3>
          <div className="space-y-4">
            <div>
              <div className="text-xs text-indigo-600 font-medium mb-1">弃料率差值</div>
              <div className={`text-3xl font-bold ${diffColor(diffData.wasteRateDiff)}`}>
                {fmtDiff(diffData.wasteRateDiff, '%')}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {diffData.wasteRateDiff > 0
                  ? 'B 的弃料率更高'
                  : diffData.wasteRateDiff < 0
                  ? 'A 的弃料率更高'
                  : '两者弃料率相同'}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-5">
          <h3 className="font-semibold text-indigo-900 mb-4 flex items-center gap-2">
            <Package className="w-5 h-5 text-indigo-600" />
            去向占比差值
          </h3>
          <div className="space-y-3">
            {diffData.destDiffs.map((d) => {
              const color = DEST_COLORS[d.label] || '#6b7280'
              const opacity = highlightType === null || highlightType === d.label ? 1 : 0.35
              return (
                <div
                  key={d.type}
                  className="transition-opacity cursor-pointer"
                  style={{ opacity }}
                  onClick={() => setHighlightType((prev) => (prev === d.label ? null : d.label))}
                >
                  <div className="flex justify-between items-center mb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                      <span className="text-sm text-gray-700">{d.label}</span>
                    </div>
                    <span className={`text-sm font-bold ${diffColor(d.pctDiff)}`}>
                      {fmtDiff(d.pctDiff, '%')}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 text-right">
                    {fmtDiff(d.weightDiff, ' kg')}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {highlightType && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-sm text-amber-800 flex items-center justify-between gap-2">
            <span>当前高亮：<strong>{highlightType}</strong></span>
            <button
              onClick={() => setHighlightType(null)}
              className="text-amber-600 hover:text-amber-800 text-xs underline"
            >
              清除
            </button>
          </div>
        )}
      </div>
    )
  }

  const selectedSingleId = isCompare
    ? null
    : searchParams.get('log')
    ? Number(searchParams.get('log'))
    : logs[0]?.id ?? null

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50">
      <div className="max-w-[1600px] mx-auto p-6">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-3xl font-bold text-amber-900">
            {isCompare ? '原木对比复盘' : '开板流向复盘'}
          </h1>
          {isCompare && (
            <button
              onClick={handleExitCompare}
              className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              退出对比
            </button>
          )}
        </div>
        <p className="text-amber-700 mb-6">
          {isCompare
            ? `对比 ${data1?.log.log_number || ''} 与 ${data2?.log.log_number || ''}`
            : '查看原木去向分布、占比与弃料率'}
        </p>

        {degradeMsg && (
          <div className="mb-4 p-3 bg-yellow-100 border border-yellow-400 text-yellow-800 rounded-lg flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            {degradeMsg}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-800 rounded-lg">
            {error}
          </div>
        )}

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {isCompare ? '对比模式已启用（通过录入页选择）' : '选择原木'}
          </label>
          {!isCompare && (
            <div className="flex gap-3 flex-wrap">
              {logs.map((log) => (
                <button
                  key={log.id}
                  onClick={() => handleSelectSingle(log.id)}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    selectedSingleId === log.id
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'bg-white text-gray-700 border border-gray-300 hover:border-amber-400 hover:bg-amber-50'
                  }`}
                >
                  {log.log_number}
                </button>
              ))}
              {logs.length === 0 && <p className="text-gray-500">暂无原木数据，请先录入</p>}
            </div>
          )}
        </div>

        {loading && <div className="text-center py-12 text-gray-500">加载中...</div>}

        {!loading && isCompare && data1 && data2 && (
          <div className="grid grid-cols-1 xl:grid-cols-11 gap-4">
            <div className="xl:col-span-4">
              <div className="grid grid-cols-1 gap-4">
                <div className="bg-white rounded-xl shadow-md p-4">
                  <ReactECharts
                    option={getSankeyOption(data1.sankey, 'left')}
                    style={{ height: '480px', width: '100%' }}
                    notMerge={true}
                    lazyUpdate={true}
                    onEvents={onEvents('left')}
                  />
                </div>
                {renderSidebar(data1.metrics, 'left')}
              </div>
            </div>

            <div className="xl:col-span-3">{renderDiffPanel()}</div>

            <div className="xl:col-span-4">
              <div className="grid grid-cols-1 gap-4">
                <div className="bg-white rounded-xl shadow-md p-4">
                  <ReactECharts
                    option={getSankeyOption(data2.sankey, 'right')}
                    style={{ height: '480px', width: '100%' }}
                    notMerge={true}
                    lazyUpdate={true}
                    onEvents={onEvents('right')}
                  />
                </div>
                {renderSidebar(data2.metrics, 'right')}
              </div>
            </div>
          </div>
        )}

        {!loading && !isCompare && data1 && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-3">
              <div className="bg-white rounded-xl shadow-md p-6">
                <ReactECharts
                  option={getSankeyOption(data1.sankey, 'left')}
                  style={{ height: '500px', width: '100%' }}
                  notMerge={true}
                  lazyUpdate={true}
                />
              </div>
            </div>
            <div className="lg:col-span-1">{renderSidebar(data1.metrics, 'left')}</div>
          </div>
        )}
      </div>
    </div>
  )
}
