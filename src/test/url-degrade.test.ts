import { describe, it, expect } from 'vitest'
import {
  parseCompareUrl,
  parseEntryCompareUrl,
  degradeCompareState,
} from '@/utils/compareUtils'
import { mockLogs, mockLogA, mockLogB } from './fixtures'

describe('parseCompareUrl', () => {
  it('空参数时不是对比模式', () => {
    const p = new URLSearchParams('')
    expect(parseCompareUrl(p)).toEqual({
      log1Id: null,
      log2Id: null,
      isCompare: false,
    })
  })

  it('只有 log1 时不是对比模式', () => {
    const p = new URLSearchParams('log1=1')
    expect(parseCompareUrl(p)).toEqual({
      log1Id: 1,
      log2Id: null,
      isCompare: false,
    })
  })

  it('log1 和 log2 都有且有效时是对比模式', () => {
    const p = new URLSearchParams('log1=1&log2=2')
    expect(parseCompareUrl(p)).toEqual({
      log1Id: 1,
      log2Id: 2,
      isCompare: true,
    })
  })

  it('非法数字时忽略该 id', () => {
    const p = new URLSearchParams('log1=abc&log2=xyz')
    expect(parseCompareUrl(p)).toEqual({
      log1Id: null,
      log2Id: null,
      isCompare: false,
    })
  })

  it('允许 0 以外的数字（一般是正整数）', () => {
    const p = new URLSearchParams('log1=0&log2=999')
    expect(parseCompareUrl(p)).toEqual({
      log1Id: 0,
      log2Id: 999,
      isCompare: true,
    })
  })
})

describe('parseEntryCompareUrl', () => {
  it('无 compare1 返回 null', () => {
    expect(parseEntryCompareUrl(new URLSearchParams(''))).toBeNull()
  })

  it('有效 compare1 返回数字', () => {
    expect(parseEntryCompareUrl(new URLSearchParams('compare1=5'))).toBe(5)
  })

  it('非法 compare1 返回 null', () => {
    expect(parseEntryCompareUrl(new URLSearchParams('compare1=NaN'))).toBeNull()
  })
})

describe('degradeCompareState', () => {
  const fallback = mockLogs[0].id

  it('非对比模式下不降级', () => {
    const r = degradeCompareState(
      { log1Id: null, log2Id: null, isCompare: false },
      mockLogs,
      fallback
    )
    expect(r.degraded).toBe(false)
    expect(r.message).toBeNull()
    expect(r.forceSingleLogId).toBeNull()
  })

  it('log1 === log2 时降级为单根并保留 id', () => {
    const r = degradeCompareState(
      { log1Id: mockLogA.id, log2Id: mockLogA.id, isCompare: true },
      mockLogs,
      fallback
    )
    expect(r.degraded).toBe(true)
    expect(r.message).toContain('两根原木相同')
    expect(r.forceSingleLogId).toBe(mockLogA.id)
  })

  it('两根都不存在时降级并使用 fallback', () => {
    const r = degradeCompareState(
      { log1Id: 999, log2Id: 998, isCompare: true },
      mockLogs,
      fallback
    )
    expect(r.degraded).toBe(true)
    expect(r.message).toContain('两根原木均已删除')
    expect(r.forceSingleLogId).toBe(fallback)
  })

  it('第一根不存在时降级到第二根', () => {
    const r = degradeCompareState(
      { log1Id: 999, log2Id: mockLogB.id, isCompare: true },
      mockLogs,
      fallback
    )
    expect(r.degraded).toBe(true)
    expect(r.message).toContain('第一根原木已删除')
    expect(r.forceSingleLogId).toBe(mockLogB.id)
  })

  it('第二根不存在时降级到第一根', () => {
    const r = degradeCompareState(
      { log1Id: mockLogA.id, log2Id: 999, isCompare: true },
      mockLogs,
      fallback
    )
    expect(r.degraded).toBe(true)
    expect(r.message).toContain('第二根原木已删除')
    expect(r.forceSingleLogId).toBe(mockLogA.id)
  })

  it('两根都存在且不同时不降级', () => {
    const r = degradeCompareState(
      { log1Id: mockLogA.id, log2Id: mockLogB.id, isCompare: true },
      mockLogs,
      fallback
    )
    expect(r.degraded).toBe(false)
    expect(r.message).toBeNull()
    expect(r.log1Id).toBe(mockLogA.id)
    expect(r.log2Id).toBe(mockLogB.id)
    expect(r.forceSingleLogId).toBeNull()
  })
})
