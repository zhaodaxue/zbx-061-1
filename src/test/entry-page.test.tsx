import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import EntryPage from '@/pages/EntryPage'
import { mockLogs, mockLogA, mockLogB, mockLogC } from './fixtures'
import { timberApi } from '@/api/timber'

vi.mock('@/api/timber', async () => {
  const actual = await vi.importActual<typeof import('@/api/timber')>('@/api/timber')
  const {
    mockLogs,
    mockLogA,
    mockMetricsA,
    mockMetricsB,
    mockSankeyA,
    mockSankeyB,
  } = await import('./fixtures')
  return {
    ...actual,
    timberApi: {
      getLogs: vi.fn().mockResolvedValue(mockLogs),
      getLog: vi.fn().mockImplementation((id: number) => {
        const log = mockLogs.find((l: any) => l.id === id)
        return log ? Promise.resolve(log) : Promise.reject(new Error('Not found'))
      }),
      createLog: vi.fn().mockResolvedValue(mockLogA),
      updateLog: vi.fn().mockResolvedValue(mockLogA),
      deleteLog: vi.fn().mockResolvedValue(undefined),
      getDestinations: vi.fn().mockResolvedValue([]),
      createDestination: vi.fn().mockResolvedValue({}),
      updateDestination: vi.fn().mockResolvedValue({}),
      deleteDestination: vi.fn().mockResolvedValue(undefined),
      validate: vi.fn().mockResolvedValue({
        valid: true,
        totalWeight: 0,
        grossWeight: mockLogA.gross_weight,
        remaining: mockLogA.gross_weight,
        exceeded: false,
      }),
      getSankey: vi.fn().mockImplementation((id: number) =>
        Promise.resolve(id === 2 ? mockSankeyB : mockSankeyA)
      ),
      getMetrics: vi.fn().mockImplementation((id: number) =>
        Promise.resolve(id === 2 ? mockMetricsB : mockMetricsA)
      ),
    },
  }
})

function LocationSpy({ onChange }: { onChange: (l: any) => void }) {
  const loc = useLocation()
  const lastRef = React.useRef<string>('')
  React.useEffect(() => {
    const key = `${loc.pathname}${loc.search}`
    if (key !== lastRef.current) {
      lastRef.current = key
      onChange(loc)
    }
  }, [loc.pathname, loc.search, onChange])
  return null
}

function renderAt(initialEntries: string[] = ['/']) {
  const locations: any[] = []
  const view = render(
    <MemoryRouter initialEntries={initialEntries}>
      <LocationSpy onChange={(l) => locations.push(l)} />
      <Routes>
        <Route path="/" element={<EntryPage />} />
        <Route path="/review" element={<div data-testid="review-placeholder">复盘页占位</div>} />
      </Routes>
    </MemoryRouter>
  )
  return { ...view, locations }
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(timberApi.getLogs as any).mockResolvedValue(mockLogs)
  ;(timberApi.getDestinations as any).mockResolvedValue([])
  ;(timberApi.validate as any).mockResolvedValue({
    valid: true,
    totalWeight: 0,
    grossWeight: mockLogA.gross_weight,
    remaining: mockLogA.gross_weight,
    exceeded: false,
  })
})

function clickLogByNumber(logNumber: string) {
  const all = screen.getAllByText(new RegExp(logNumber))
  const el = all.find((e) => {
    const p = (e as HTMLElement).closest('.cursor-pointer')
    return !!p
  })
  if (!el) throw new Error(`Cannot find clickable log item for ${logNumber}`)
  const item = el.closest('.cursor-pointer') as HTMLElement
  fireEvent.click(item)
}

describe('录入页 — 加入对比按钮', () => {
  it('初始状态下，选中第一根后「加入对比」出现', async () => {
    renderAt(['/'])
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /原木列表/i })).toBeInTheDocument()
    })

    clickLogByNumber(mockLogA.log_number)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /去向明细/i })).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /加入对比/ })).toBeInTheDocument()
  })

  it('尚无第一根：选中原木点击「加入对比」应写入 URL compare1、停留录入页并提示', async () => {
    const { locations } = renderAt(['/'])
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /原木列表/i })).toBeInTheDocument()
    })

    clickLogByNumber(mockLogA.log_number)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /去向明细/i })).toBeInTheDocument()
    })

    const addBtn = screen.getByRole('button', { name: /加入对比/ })
    fireEvent.click(addBtn)

    await waitFor(() => {
      const last = locations[locations.length - 1]
      expect(last.search).toContain('compare1=' + mockLogA.id)
    })

    expect(screen.getByText(/已选第一根/)).toBeInTheDocument()
    expect(screen.getAllByText(new RegExp(mockLogA.log_number)).length).toBeGreaterThan(0)

    expect(screen.getByRole('button', { name: /作为第二根对比/ })).toBeInTheDocument()
  })

  it('已有第一根：选不同原木点「作为第二根对比」应校验非同根后跳转复盘页 log1 + log2', async () => {
    const { locations } = renderAt([`/?compare1=${mockLogA.id}`])
    await waitFor(() => {
      expect(screen.getByText(/对比模式/)).toBeInTheDocument()
    })

    clickLogByNumber(mockLogB.log_number)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /去向明细/i })).toBeInTheDocument()
    })

    const asSecondBtn = screen.getByRole('button', { name: /作为第二根对比/ })
    fireEvent.click(asSecondBtn)

    await waitFor(() => {
      const last = locations[locations.length - 1]
      expect(last.pathname).toBe('/review')
      expect(last.search).toContain(`log1=${mockLogA.id}`)
      expect(last.search).toContain(`log2=${mockLogB.id}`)
    })
  })

  it('已有第一根但选的是同一根时应报错不跳转', async () => {
    const { locations } = renderAt([`/?compare1=${mockLogA.id}`])
    await waitFor(() => {
      expect(screen.getByText(/对比模式/)).toBeInTheDocument()
    })

    clickLogByNumber(mockLogA.log_number)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /去向明细/i })).toBeInTheDocument()
    })

    const asSecondBtn = screen.getByRole('button', { name: /作为第二根对比/ })
    fireEvent.click(asSecondBtn)

    await waitFor(() => {
      expect(screen.getByText(/不能选择同一根原木进行对比/)).toBeInTheDocument()
    })

    const last = locations[locations.length - 1]
    expect(last.pathname).toBe('/')
  })

  it('第一根指向已删除原木时，点「加入对比」自动以当前原木替换并提示', async () => {
    const deletedId = 99999
    const { locations } = renderAt([`/?compare1=${deletedId}`])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /原木列表/i })).toBeInTheDocument()
    })

    clickLogByNumber(mockLogC.log_number)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /去向明细/i })).toBeInTheDocument()
    })

    const asSecondBtn = screen.getByRole('button', { name: /作为第二根对比/ })
    fireEvent.click(asSecondBtn)

    await waitFor(() => {
      const last = locations[locations.length - 1]
      expect(last.search).toContain('compare1=' + mockLogC.id)
    })

    expect(screen.getByText(/第一根已被删除/)).toBeInTheDocument()
  })
})
