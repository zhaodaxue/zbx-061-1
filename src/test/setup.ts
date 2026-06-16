import '@testing-library/jest-dom/vitest'

vi.mock('echarts-for-react', () => ({
  default: vi.fn(({ option, onEvents, _option: _unused }: any) => {
    const React = require('react')
    const title = option?.title?.text || 'SankeyMock'
    const subtext = option?.title?.subtext || ''
    const nodes = option?.series?.[0]?.data || []
    const links = option?.series?.[0]?.links || []

    const ref = React.useRef<HTMLDivElement>(null)

    React.useEffect(() => {
      if (onEvents?.click) {
        const fireClick = (e: MouseEvent) => {
          const target = e.target as HTMLElement
          if (target.dataset && target.dataset.nodeName) {
            onEvents.click({ name: target.dataset.nodeName, dataType: 'node' })
          }
        }
        const el = ref.current
        if (el) el.addEventListener('click', fireClick)
        return () => {
          const el = ref.current
          if (el) el.removeEventListener('click', fireClick)
        }
      }
    }, [onEvents])

    return React.createElement(
      'div',
      {
        ref,
        'data-testid': `sankey-${title}`,
        'data-subtext': subtext,
        className: 'sankey-mock',
        style: { padding: 8, border: '1px dashed #ccc' },
      },
      React.createElement('div', { 'data-testid': 'sankey-title', className: 'font-bold' }, `桑基图: ${title}`),
      subtext && React.createElement('div', { 'data-testid': 'sankey-subtext', className: 'text-sm' }, subtext),
      React.createElement(
        'div',
        { 'data-testid': 'sankey-nodes', style: { marginTop: 8, display: 'flex', gap: 4, flexWrap: 'wrap' } },
        nodes.map((n: any, i: number) =>
          React.createElement(
            'button',
            {
              key: i,
              'data-testid': `sankey-node-${i}`,
              'data-node-name': n.name || '',
              'data-node-opacity': n.itemStyle?.opacity ?? 1,
              style: {
                padding: '4px 8px',
                border: '1px solid #666',
                borderRadius: 4,
                background: n.itemStyle?.color || '#eee',
                opacity: n.itemStyle?.opacity ?? 1,
                cursor: 'pointer',
              },
            },
            String(n.name || '(unnamed)')
          )
        )
      ),
      React.createElement(
        'div',
        { 'data-testid': 'sankey-links', style: { marginTop: 8, fontSize: 12 } },
        links.map((l: any, i: number) =>
          React.createElement(
            'div',
            {
              key: i,
              'data-testid': `sankey-link-${i}`,
              'data-link-source': l.source,
              'data-link-target': l.target,
              'data-link-value': l.value,
              'data-link-opacity': l.lineStyle?.opacity ?? 0.6,
              style: { opacity: l.lineStyle?.opacity ?? 0.6 },
            },
            `${l.source} → ${l.target}: ${l.value}kg`
          )
        )
      )
    )
  }),
}))

beforeEach(() => {
  window.history.replaceState({}, '', '/')
})
