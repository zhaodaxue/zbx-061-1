import { useState, useEffect } from 'react'
import ReactECharts from 'echarts-for-react'
import { TrendingDown, Scale, Package } from 'lucide-react'
import { timberApi, type Log, type SankeyData, type LogMetrics } from '@/api/timber'

const DEST_COLORS: Record<string, string> = {
  锯材: '#d97706',
  木片: '#0891b2',
  薪材: '#16a34a',
  弃料: '#dc2626',
  未分配: '#9ca3af',
}

export default function ReviewPage() {
  const [logs, setLogs] = useState<Log[]>([])
  const [selectedLogId, setSelectedLogId] = useState<number | null>(null)
  const [sankeyData, setSankeyData] = useState<SankeyData | null>(null)
  const [metrics, setMetrics] = useState<LogMetrics | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadLogs()
  }, [])

  useEffect(() => {
    if (selectedLogId !== null) {
      loadReviewData(selectedLogId)
    }
  }, [selectedLogId])

  async function loadLogs() {
    try {
      const data = await timberApi.getLogs()
      setLogs(data)
      if (data.length > 0) {
        setSelectedLogId(data[0].id)
      }
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function loadReviewData(logId: number) {
    setLoading(true)
    setError('')
    try {
      const [sankey, m] = await Promise.all([
        timberApi.getSankey(logId),
        timberApi.getMetrics(logId),
      ])
      setSankeyData(sankey)
      setMetrics(m)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  function getSankeyOption(): echarts.EChartsOption {
    if (!sankeyData) {
      return {}
    }

    const nodeColors = sankeyData.nodes.map((node) => {
      const color = DEST_COLORS[node.name] || '#6b7280'
      return { name: node.name, itemStyle: { color } }
    })

    return {
      title: {
        text: '原木流向桑基图',
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: 18,
          fontWeight: 'bold',
          color: '#78350f',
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
          links: sankeyData.links.map((link) => ({
            ...link,
            lineStyle: {
              color: 'gradient',
              curveness: 0.5,
            },
          })),
          lineStyle: {
            color: 'gradient',
            curveness: 0.5,
            opacity: 0.6,
          },
          label: {
            fontSize: 14,
            fontWeight: 'bold',
          },
          left: '10%',
          right: '10%',
          top: 80,
          bottom: 20,
        },
      ],
    }
  }

  const selectedLog = logs.find((l) => l.id === selectedLogId)

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50">
      <div className="max-w-7xl mx-auto p-6">
        <h1 className="text-3xl font-bold text-amber-900 mb-2">
          开板流向复盘
        </h1>
        <p className="text-amber-700 mb-6">
          查看原木去向分布、占比与弃料率
        </p>

        {/* 原木选择器 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            选择原木
          </label>
          <div className="flex gap-3 flex-wrap">
            {logs.map((log) => (
              <button
                key={log.id}
                onClick={() => setSelectedLogId(log.id)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  selectedLogId === log.id
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-white text-gray-700 border border-gray-300 hover:border-amber-400 hover:bg-amber-50'
                }`}
              >
                {log.log_number}
              </button>
            ))}
            {logs.length === 0 && (
              <p className="text-gray-500">暂无原木数据，请先录入</p>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-800 rounded-lg">
            {error}
          </div>
        )}

        {loading && (
          <div className="text-center py-12 text-gray-500">加载中...</div>
        )}

        {selectedLogId && !loading && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* 桑基图 */}
            <div className="lg:col-span-3">
              <div className="bg-white rounded-xl shadow-md p-6">
                <ReactECharts
                  option={getSankeyOption()}
                  style={{ height: '500px', width: '100%' }}
                  notMerge={true}
                  lazyUpdate={true}
                />
              </div>
            </div>

            {/* 侧栏指标 */}
            <div className="lg:col-span-1 space-y-4">
              {/* 核心指标 */}
              {metrics && (
                <>
                  <div className="bg-white rounded-xl shadow-md p-5">
                    <h3 className="font-semibold text-amber-900 mb-4 flex items-center gap-2">
                      <TrendingDown className="w-5 h-5 text-red-600" />
                      弃料率
                    </h3>
                    <div className="text-4xl font-bold text-red-600 mb-1">
                      {metrics.wasteRate.toFixed(1)}%
                    </div>
                    <div className="text-sm text-gray-500">
                      弃料 {metrics.wasteWeight.toFixed(2)} kg / 毛重{' '}
                      {metrics.grossWeight.toFixed(2)} kg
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
                        <span className="font-semibold text-gray-900">
                          {metrics.grossWeight.toFixed(2)} kg
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">已分配</span>
                        <span className="font-semibold text-green-600">
                          {metrics.totalAllocated.toFixed(2)} kg
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">未分配</span>
                        <span className="font-semibold text-gray-400">
                          {metrics.remaining.toFixed(2)} kg
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500"
                          style={{
                            width: `${metrics.grossWeight > 0 
                              ? (metrics.totalAllocated / metrics.grossWeight) * 100 
                              : 0}%`,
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
                          return (
                            <div key={dest.type}>
                              <div className="flex justify-between items-center mb-1">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: color }}
                                  />
                                  <span className="text-sm text-gray-700">
                                    {dest.label}
                                  </span>
                                </div>
                                <span className="text-sm font-semibold text-gray-900">
                                  {dest.percentage.toFixed(1)}%
                                </span>
                              </div>
                              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${dest.percentage}%`,
                                    backgroundColor: color,
                                  }}
                                />
                              </div>
                              <div className="text-xs text-gray-400 mt-1 text-right">
                                {dest.weight.toFixed(2)} kg
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
