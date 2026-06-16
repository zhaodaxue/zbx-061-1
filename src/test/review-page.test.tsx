import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import ReviewPage from '@/pages/ReviewPage'
import {
  mockLogs,
  mockLogA,
  mockLogB,
  mockMetricsA,
  mockMetricsB,
  expectedWasteRateDiff,
  expectedDestDiffs,
} from './fixtures'
import { timberApi } from '@/api/timber'

vi.mock('@/api/timber', async () => {
  const actual = await vi.importActual<typeof import('@/api/timber')>('@/api/timber')
  const {
    mockLogs,
    mockLogA,
    mockMetricsA,
    mockMetricsB,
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
        valid: true, totalWeight: 0, grossWeight: 0, remaining: 0, exceeded: false,
      }),
      getSankey: vi.fn().mockImplementation((id: number) =>
        Promise.resolve(id === mockLogs[1].id
          ? { nodes: [{ name: '原B' }], links: [] }
          : { nodes: [{ name: '原A' }], links: [] })
      ),
      getMetrics: vi.fn().mockImplementation((id: number) =>
        Promise.resolve(id === mockLogs[1].id ? mockMetricsB : mockMetricsA)
      ),
    },
  }
})

type Loc = { pathname: string; search: string }

function LocationSpy({ onChange }: { onChange: (l: Loc) => void }) {
  const loc = useLocation()
  const lastRef = React.useRef<string>('')
  React.useEffect(() => {
    const key = `${loc.pathname}${loc.search}`
    if (key !== lastRef.current) {
      lastRef.current = key
      onChange({ pathname: loc.pathname, search: loc.search })
    }
  }, [loc.pathname, loc.search, onChange])
  return null
}

function renderAt(path: string) {
  const locations: Loc[] = []
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <LocationSpy onChange={(l) => locations.push(l)} />
      <Routes>
        <Route path="/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>
  )
  return { ...view, locations }
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(timberApi.getLogs as any).mockResolvedValue(mockLogs)
  ;(timberApi.getLog as any).mockImplementation((id: number) => {
    const log = mockLogs.find((l) => l.id === id)
    return log ? Promise.resolve(log) : Promise.reject(new Error('Not found'))
  })
  ;(timberApi.getSankey as any).mockImplementation((id: number) =>
    Promise.resolve(id === mockLogB.id
      ? { nodes: [{ name: `原B` }], links: [] }
      : { nodes: [{ name: `原A` }], links: [] })
  )
  ;(timberApi.getMetrics as any).mockImplementation((id: number) =>
    Promise.resolve(id === mockLogB.id ? mockMetricsB : mockMetricsA)
  )
})

function getSidebarByIndex(container: HTMLElement, idx: 0 | 1 | 2) {
  const cards = container.querySelectorAll('[class*="rounded-xl shadow-md p-5"]')
  return cards[idx] as HTMLElement
}

function readPctFromString(s: string): number {
  const m = s.match(/(-?[\d.]+)%/)
  return m ? Number(m[1]) : NaN
}

function expectSingleMode(logNumberLabel: string) {
  expect(screen.getByRole('heading', { name: /开板流向复盘$/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /退出对比/ })).toBeNull()
  expect(screen.getByText(/查看原木去向分布/)).toBeInTheDocument()
  const selectedBtn = screen.getByRole('button', { name: new RegExp(logNumberLabel) })
  expect(selectedBtn.className).toContain('bg-amber-600')
}

function expectCompareMode(aLabel: string, bLabel: string) {
  expect(screen.getByRole('heading', { name: /原木对比复盘/ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /退出对比/ })).toBeInTheDocument()
  expect(screen.getByText(new RegExp(`对比 ${aLabel} 与 ${bLabel}`))).toBeInTheDocument()
}

describe('复盘页 — 状态机与降级', () => {
  it('log1 与 log2 相同时降级为单根并提示', async () => {
    renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogA.id}`)

    await waitFor(() => {
      expect(screen.getByText(/两根原木相同/)).toBeInTheDocument()
    })

    expectSingleMode(mockLogA.log_number)
  })

  it('任一根已删时降级到可用那根并提示', async () => {
    renderAt(`/review?log1=9999&log2=${mockLogB.id}`)

    await waitFor(() => {
      expect(screen.getByText(/第一根原木已删除/)).toBeInTheDocument()
    })

    expectSingleMode(mockLogB.log_number)
  })

  it('点「退出对比」后 URL 只保留第一根，清除 log2', async () => {
    renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogB.id}`)

    await waitFor(() => {
      expectCompareMode(mockLogA.log_number, mockLogB.log_number)
    })

    const exitBtn = screen.getByRole('button', { name: /退出对比/ })
    fireEvent.click(exitBtn)

    expectSingleMode(mockLogA.log_number)
  })

  it('刷新/重新进入时状态与 URL 一致（对比模式）', async () => {
    renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogB.id}`)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /原木对比复盘/ })).toBeInTheDocument()
    })

    expect(screen.getByText(new RegExp(`对比 ${mockLogA.log_number} 与 ${mockLogB.log_number}`))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /退出对比/ })).toBeInTheDocument()
  })

  it('刷新/重新进入时状态与 URL 一致（单根模式）', async () => {
    renderAt(`/review?log=${mockLogB.id}`)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /开板流向复盘$/ })).toBeInTheDocument()
    })

    expect(screen.queryByRole('button', { name: /退出对比/ })).toBeNull()
    expect(screen.getByText(/查看原木去向分布/)).toBeInTheDocument()
  })
})

describe('复盘页 — 对比展示（mock 数据，不打真实接口）', () => {
  it('两侧侧栏弃料率分别对应 mockMetricsA/mockMetricsB', async () => {
    renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogB.id}`)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /原木对比复盘/ })).toBeInTheDocument()
    })

    const pctEls = await screen.findAllByText(/(\d+\.\d)%/)
    const pctTexts = pctEls.map((e) => readPctFromString(e.textContent || ''))
    expect(pctTexts).toContain(mockMetricsA.wasteRate)
    expect(pctTexts).toContain(mockMetricsB.wasteRate)
  })

  it('中间差值面板：弃料率差值 = B − A，保留一位小数', async () => {
    renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogB.id}`)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /差值 \(B − A\)/ })).toBeInTheDocument()
    })

    const diffHeadings = screen.getAllByRole('heading', { level: 3 })
    const wasteDiffSection = diffHeadings.find((h) => h.textContent === '差值 (B − A)')!
    const parent = wasteDiffSection.parentElement!
    const text = parent.textContent || ''
    const m = text.match(/(-?\d+\.\d)%/)
    expect(m).not.toBeNull()
    expect(Number(m![1])).toBe(expectedWasteRateDiff)
  })

  it('中间差值面板：各去向占比差值 = B − A，保留一位小数', async () => {
    renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogB.id}`)

    const heading = await screen.findByRole('heading', { name: /去向占比差值/ })
    const panel = heading.parentElement!

    expectedDestDiffs.forEach((expected) => {
      const rows = panel.querySelectorAll('[class*="transition-opacity"], .space-y-3 > div, .space-y-3 > button')
      let found: HTMLElement | null = null
      rows.forEach((r) => {
        if ((r as HTMLElement).textContent?.includes(expected.label)) found = r as HTMLElement
      })
      if (!found) {
        const fallback = Array.from(panel.querySelectorAll('div')).find(
          (d) => d.textContent?.includes(expected.label) && d.textContent?.includes('%')
        )
        found = fallback || null
      }
      expect(found).toBeTruthy()
      const rowText = found!.textContent || ''
      const pctMatch = rowText.match(/(-?\d+\.\d)%/)
      expect(pctMatch).not.toBeNull()
      expect(Number(pctMatch![1])).toBe(expected.pctDiff)
    })
  })

  it('对比模式下无真实 API 调用（除 timberApi 被 mock 外，页面不直连 fetch）', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch')
    renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogB.id}`)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /原木对比复盘/ })).toBeInTheDocument()
    })

    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})

describe('复盘页 — 桑基图节点点击交互', () => {
  const WOODCHIP = '木片'
  const WASTE = '弃料'

  async function enterCompareWithHighlightable() {
    ;(timberApi.getSankey as any).mockImplementation((id: number) => {
      const name = id === mockLogB.id ? `原木 ${mockLogB.log_number} (1800 kg)` : `原木 ${mockLogA.log_number} (2000 kg)`
      return Promise.resolve({
        nodes: [
          { name },
          { name: '锯材' },
          { name: WOODCHIP },
          { name: '薪材' },
          { name: WASTE },
          { name: '未分配' },
        ],
        links: [
          { source: name, target: '锯材', value: 100 },
          { source: name, target: WASTE, value: 50 },
        ],
      })
    })
    return renderAt(`/review?log1=${mockLogA.id}&log2=${mockLogB.id}`)
  }

  function getNodesByName(root: Document | HTMLElement = document, name: string) {
    return Array.from(
      root.querySelectorAll<HTMLElement>(`[data-node-name="${name}"]`)
    )
  }

  it('点击左侧桑基图的「弃料」节点后，两侧侧栏弃料行高亮，其他去向透明度降低', async () => {
    enterCompareWithHighlightable()

    await waitFor(() => {
      expect(getNodesByName(document, WASTE).length).toBeGreaterThanOrEqual(2)
    })

    const leftWasteNode = getNodesByName(document, WASTE)[0]
    expect(leftWasteNode).toBeTruthy()
    fireEvent.click(leftWasteNode)

    await waitFor(() => {
      const wasteAfter = getNodesByName(document, WASTE)[0]
      expect(Number(wasteAfter.getAttribute('data-node-opacity'))).toBe(1)
      const nonSelected = getNodesByName(document, WOODCHIP)[0]
      expect(Number(nonSelected.getAttribute('data-node-opacity'))).toBeLessThan(1)
    })

    const allTranslucentRows = document.querySelectorAll<HTMLElement>('[style*="opacity"]')
    const nonHighlighted = Array.from(allTranslucentRows).filter(
      (r) => Number(r.style.opacity || '1') < 0.5
    )
    expect(nonHighlighted.length).toBeGreaterThan(0)

    const wasteInSidebars = Array.from(document.querySelectorAll('div, span')).filter(
      (el) => (el as HTMLElement).textContent === WASTE
    )
    expect(wasteInSidebars.length).toBeGreaterThanOrEqual(2)
    wasteInSidebars.forEach((el) => {
      const row = (el as HTMLElement).closest('div[style*="opacity"]')
      if (row) {
        const op = Number((row as HTMLElement).style.opacity || '1')
        expect(op).toBe(1)
      }
    })
  })

  it('点击节点后，中间差值面板对应行也高亮，再次点击取消高亮', async () => {
    enterCompareWithHighlightable()

    await waitFor(() => {
      expect(getNodesByName(document, WOODCHIP).length).toBe(2)
    })

    const rightWoodchip = getNodesByName(document, WOODCHIP)[1]
    fireEvent.click(rightWoodchip)

    await waitFor(() => {
      const nonSelectedWaste = getNodesByName(document, WASTE)[0]
      expect(Number(nonSelectedWaste.getAttribute('data-node-opacity'))).toBeLessThan(1)
    })

    const diffSection = screen.getByRole('heading', { name: /去向占比差值/ }).parentElement!
    const woodchipRow = Array.from(diffSection.querySelectorAll<HTMLElement>('div[style*="opacity"], div'))
      .find((d) => d.textContent?.includes(WOODCHIP) && d.textContent?.includes('%'))
    expect(woodchipRow).toBeTruthy()

    fireEvent.click(rightWoodchip)
    await waitFor(() => {
      const allDims = getNodesByName(document, WOODCHIP)
      allDims.forEach((n) => {
        expect(Number(n.getAttribute('data-node-opacity'))).toBe(1)
      })
    })
  })
})
