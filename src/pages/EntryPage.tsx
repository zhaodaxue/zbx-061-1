import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Trash2, Save, AlertTriangle, CheckCircle, GitCompare, Info } from 'lucide-react'
import { timberApi, DEST_TYPES, type Log, type Destination, type ValidationResult } from '@/api/timber'

export default function EntryPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [logs, setLogs] = useState<Log[]>([])
  const [selectedLogId, setSelectedLogId] = useState<number | null>(null)
  const [destinations, setDestinations] = useState<Destination[]>([])
  const [validation, setValidation] = useState<ValidationResult | null>(null)

  const [newLogNumber, setNewLogNumber] = useState('')
  const [newGrossWeight, setNewGrossWeight] = useState('')

  const [newDestType, setNewDestType] = useState('lumber')
  const [newDestWeight, setNewDestWeight] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [compareTip, setCompareTip] = useState('')

  const firstCompareId = searchParams.get('compare1')
    ? Number(searchParams.get('compare1'))
    : null

  useEffect(() => {
    loadLogs()
  }, [])

  useEffect(() => {
    if (selectedLogId !== null) {
      loadDestinations(selectedLogId)
    } else {
      setDestinations([])
      setValidation(null)
    }
  }, [selectedLogId])

  async function loadLogs() {
    try {
      const data = await timberApi.getLogs()
      setLogs(data)
      if (data.length > 0 && selectedLogId === null) {
        setSelectedLogId(data[0].id)
      }
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function loadDestinations(logId: number) {
    try {
      const [dests, val] = await Promise.all([
        timberApi.getDestinations(logId),
        timberApi.validate(logId),
      ])
      setDestinations(dests)
      setValidation(val)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function handleCreateLog() {
    setError('')
    setSuccess('')
    const weight = parseFloat(newGrossWeight)
    if (!newLogNumber.trim()) {
      setError('请输入原木编号')
      return
    }
    if (isNaN(weight) || weight <= 0) {
      setError('毛重必须大于 0')
      return
    }

    setLoading(true)
    try {
      const log = await timberApi.createLog({
        log_number: newLogNumber.trim(),
        gross_weight: weight,
      })
      setNewLogNumber('')
      setNewGrossWeight('')
      setSuccess('原木创建成功')
      await loadLogs()
      setSelectedLogId(log.id)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function handleAddDestination() {
    if (selectedLogId === null) return
    setError('')
    setSuccess('')

    const weight = parseFloat(newDestWeight)
    if (isNaN(weight) || weight <= 0) {
      setError('重量必须大于 0')
      return
    }

    setLoading(true)
    try {
      await timberApi.createDestination(selectedLogId, {
      type: newDestType,
      weight,
    })
      setNewDestWeight('')
      setSuccess('去向添加成功')
      await loadDestinations(selectedLogId)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function handleDeleteDestination(destId: number) {
    if (selectedLogId === null) return
    if (!confirm('确定删除这条去向记录？')) return
    try {
      await timberApi.deleteDestination(destId)
      await loadDestinations(selectedLogId)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function handleDeleteLog() {
    if (selectedLogId === null) return
    if (!confirm('确定删除这根原木及其所有去向记录？')) return
    try {
      await timberApi.deleteLog(selectedLogId)
      setSelectedLogId(null)
      await loadLogs()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  function handleAddToCompare() {
    if (selectedLogId === null) return
    setError('')
    setSuccess('')
    setCompareTip('')

    if (firstCompareId === null) {
      const params = new URLSearchParams()
      params.set('compare1', String(selectedLogId))
      navigate({ pathname: '/', search: params.toString() }, { replace: true })
      setCompareTip(`已选第一根：${selectedLog?.log_number}，再选一根加入对比`)
      setTimeout(() => setCompareTip(''), 5000)
    } else {
      if (firstCompareId === selectedLogId) {
        setError('不能选择同一根原木进行对比')
        return
      }
      const log = logs.find((l) => l.id === firstCompareId)
      if (!log) {
        const params = new URLSearchParams()
        params.set('compare1', String(selectedLogId))
        navigate({ pathname: '/', search: params.toString() }, { replace: true })
        setCompareTip('第一根已被删除，已将当前原木设为第一根')
        setTimeout(() => setCompareTip(''), 5000)
        return
      }
      const params = new URLSearchParams()
      params.set('log1', String(firstCompareId))
      params.set('log2', String(selectedLogId))
      navigate({ pathname: '/review', search: params.toString() })
    }
  }

  const selectedLog = logs.find((l) => l.id === selectedLogId)
  const firstCompareLog = logs.find((l) => l.id === firstCompareId)

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50">
      <div className="max-w-5xl mx-auto p-6">
        <h1 className="text-3xl font-bold text-amber-900 mb-2">
          开板流向录入
        </h1>
        <p className="text-amber-700 mb-6">
          录入原木去向，重量之和不得超过毛重
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-800 rounded-lg flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 bg-green-100 border border-green-300 text-green-800 rounded-lg flex items-center gap-2">
            <CheckCircle className="w-5 h-5" />
            {success}
          </div>
        )}
        {compareTip && (
          <div className="mb-4 p-3 bg-blue-100 border border-blue-300 text-blue-800 rounded-lg flex items-center gap-2">
            <Info className="w-5 h-5" />
            {compareTip}
          </div>
        )}
        {firstCompareLog && !compareTip && (
          <div className="mb-4 p-3 bg-indigo-100 border border-indigo-300 text-indigo-800 rounded-lg flex items-center gap-2">
            <GitCompare className="w-5 h-5" />
            对比模式：第一根已选 <strong>{firstCompareLog.log_number}</strong>，请选择另一根原木后点击「加入对比」
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 左侧：原木列表 + 新建 */}
          <div className="lg:col-span-1 space-y-6">
            {/* 新建原木 */}
            <div className="bg-white rounded-xl shadow-md p-5">
              <h2 className="text-lg font-semibold text-amber-900 mb-4">
                新建原木
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    原木编号
                  </label>
                  <input
                    type="text"
                    value={newLogNumber}
                    onChange={(e) => setNewLogNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    placeholder="如 LOG-001"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    毛重 (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newGrossWeight}
                    onChange={(e) => setNewGrossWeight(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    placeholder="如 1200"
                  />
                </div>
                <button
                  onClick={handleCreateLog}
                  disabled={loading}
                  className="w-full py-2 px-4 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Plus className="w-5 h-5" />
                  创建原木
                </button>
              </div>
            </div>

            {/* 原木列表 */}
            <div className="bg-white rounded-xl shadow-md p-5">
              <h2 className="text-lg font-semibold text-amber-900 mb-4">
                原木列表
              </h2>
              {logs.length === 0 ? (
                <p className="text-gray-500 text-center py-4">暂无原木</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      onClick={() => setSelectedLogId(log.id)}
                      className={`p-3 rounded-lg cursor-pointer transition-colors border-2 ${
                        selectedLogId === log.id
                          ? 'border-amber-500 bg-amber-50'
                          : 'border-transparent bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      <div className="font-medium text-gray-900">
                        {log.log_number}
                      </div>
                      <div className="text-sm text-gray-500">
                        毛重: {log.gross_weight.toFixed(2)} kg
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 右侧：去向录入 */}
          <div className="lg:col-span-2">
            {selectedLog ? (
              <div className="bg-white rounded-xl shadow-md p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-amber-900">
                      原木 {selectedLog.log_number} - 去向明细
                    </h2>
                    <p className="text-sm text-gray-500">
                      毛重: {selectedLog.gross_weight.toFixed(2)} kg
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleAddToCompare}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
                    >
                      <GitCompare className="w-4 h-4" />
                      {firstCompareId === null ? '加入对比' : '作为第二根对比'}
                    </button>
                    <button
                      onClick={handleDeleteLog}
                      className="text-red-600 hover:text-red-800 text-sm flex items-center gap-1"
                    >
                      <Trash2 className="w-4 h-4" />
                      删除原木
                    </button>
                  </div>
                </div>

                {/* 重量校验条 */}
                {validation && (
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-600">已分配</span>
                      <span
                        className={`font-medium ${
                          validation.exceeded ? 'text-red-600' : 'text-gray-900'
                        }`}
                      >
                        {validation.totalWeight.toFixed(2)} /{' '}
                        {validation.grossWeight.toFixed(2)} kg
                      </span>
                    </div>
                    <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          validation.exceeded ? 'bg-red-500' : 'bg-amber-500'
                        }`}
                        style={{
                          width: `${Math.min(
                            (validation.totalWeight / validation.grossWeight) * 100,
                            100,
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="mt-2 text-sm">
                      {validation.exceeded ? (
                        <span className="text-red-600 flex items-center gap-1">
                          <AlertTriangle className="w-4 h-4" />
                          超出毛重 {Math.abs(validation.remaining).toFixed(2)} kg
                        </span>
                      ) : (
                        <span className="text-green-600 flex items-center gap-1">
                          <CheckCircle className="w-4 h-4" />
                          剩余可分配 {validation.remaining.toFixed(2)} kg
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* 添加去向 */}
                <div className="mb-6 p-4 bg-amber-50 rounded-lg border border-amber-200">
                  <h3 className="font-medium text-amber-900 mb-3">添加去向</h3>
                  <div className="flex gap-3">
                    <select
                      value={newDestType}
                      onChange={(e) => setNewDestType(e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-white"
                    >
                      {DEST_TYPES.map((dt) => (
                        <option key={dt.value} value={dt.value}>
                          {dt.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex-1">
                      <input
                        type="number"
                        step="0.01"
                        value={newDestWeight}
                        onChange={(e) => setNewDestWeight(e.target.value)}
                        placeholder="重量 (kg)"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                    <button
                      onClick={handleAddDestination}
                      disabled={loading}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                      <Plus className="w-5 h-5" />
                      添加
                    </button>
                  </div>
                </div>

                {/* 去向列表 */}
                <div>
                  <h3 className="font-medium text-gray-900 mb-3">
                    去向记录 ({destinations.length})
                  </h3>
                  {destinations.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">
                      暂无去向记录
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {destinations.map((dest) => {
                        const typeInfo = DEST_TYPES.find(
                          (d) => d.value === dest.type,
                        )
                        return (
                          <div
                            key={dest.id}
                            className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className="px-2 py-1 rounded text-sm font-medium bg-amber-100 text-amber-800"
                              >
                                {typeInfo?.label || dest.type}
                              </span>
                              <span className="text-gray-900 font-medium">
                                {dest.weight.toFixed(2)} kg
                              </span>
                            </div>
                            <button
                              onClick={() => handleDeleteDestination(dest.id)}
                              className="text-gray-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-md p-12 text-center">
              <p className="text-gray-500">请选择或创建一根原木</p>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
