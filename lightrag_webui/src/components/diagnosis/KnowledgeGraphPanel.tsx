import { useEffect, useMemo, useRef, useState } from 'react'

type Node = {
  id: string
  label: string
  x: number
  y: number
  type: 'center' | 'symptom' | 'pathogenesis' | 'method' | 'herb'
}

type Link = { source: string; target: string }

type Literature = {
  id: string
  title: string
  source: string
  year: string
  tags: string[] // related node ids
}

export default function KnowledgeGraphPanel({ animate = true }: { animate?: boolean }) {
  // Sample data for 风热感冒
  const nodes: Node[] = [
    // center
    { id: 'wind-heat-cold', label: '风热感冒', x: 200, y: 80, type: 'center' },
    // symptoms cluster top
    { id: 'fever', label: '发热', x: 70, y: 20, type: 'symptom' },
    { id: 'sore-throat', label: '咽痛', x: 200, y: 18, type: 'symptom' },
    { id: 'cough-phlegm', label: '咳嗽痰黄', x: 330, y: 24, type: 'symptom' },
    { id: 'headache', label: '头痛', x: 40, y: 78, type: 'symptom' },
    { id: 'thirst', label: '口渴', x: 360, y: 82, type: 'symptom' },
    { id: 'sweat-slight', label: '微汗', x: 95, y: 112, type: 'symptom' },
    { id: 'tongue-red-tip', label: '舌尖微红', x: 305, y: 112, type: 'symptom' },
    // pathogenesis (mechanisms) middle-right / left
    { id: 'patho', label: '风热犯表', x: 70, y: 170, type: 'pathogenesis' },
    { id: 'lung-heat', label: '肺失宣降', x: 200, y: 168, type: 'pathogenesis' },
    { id: 'heat-injury-fluid', label: '热伤津液', x: 330, y: 168, type: 'pathogenesis' },
    // methods (therapeutic principles)
    { id: 'method', label: '辛凉解表', x: 120, y: 225, type: 'method' },
    { id: 'method-clear-lung', label: '宣肺清热', x: 230, y: 228, type: 'method' },
    { id: 'method-protect-fluid', label: '养阴生津', x: 340, y: 225, type: 'method' },
    // herbs cluster bottom extra
    { id: 'jin-yin-hua', label: '银花', x: 25, y: 260, type: 'herb' },
    { id: 'lian-qiao', label: '连翘', x: 85, y: 270, type: 'herb' },
    { id: 'bo-he', label: '薄荷', x: 145, y: 262, type: 'herb' },
    { id: 'niu-bang-zi', label: '牛蒡子', x: 205, y: 270, type: 'herb' },
    { id: 'jing-jie', label: '荆芥', x: 265, y: 262, type: 'herb' },
    { id: 'ju-hua', label: '菊花', x: 325, y: 270, type: 'herb' },
    { id: 'lu-gen', label: '芦根', x: 385, y: 262, type: 'herb' },
  ]

  const links: Link[] = [
    // disease -> symptoms
    { source: 'wind-heat-cold', target: 'fever' },
    { source: 'wind-heat-cold', target: 'sore-throat' },
    { source: 'wind-heat-cold', target: 'cough-phlegm' },
    { source: 'wind-heat-cold', target: 'headache' },
    { source: 'wind-heat-cold', target: 'thirst' },
    { source: 'wind-heat-cold', target: 'sweat-slight' },
    { source: 'wind-heat-cold', target: 'tongue-red-tip' },
    // disease -> pathogenesis
    { source: 'wind-heat-cold', target: 'patho' },
    { source: 'wind-heat-cold', target: 'lung-heat' },
    { source: 'wind-heat-cold', target: 'heat-injury-fluid' },
    // pathogenesis -> methods
    { source: 'patho', target: 'method' },
    { source: 'lung-heat', target: 'method-clear-lung' },
    { source: 'heat-injury-fluid', target: 'method-protect-fluid' },
    // method synergy
    { source: 'method', target: 'method-clear-lung' },
    { source: 'method-clear-lung', target: 'method-protect-fluid' },
    // methods -> herbs core pairs
    { source: 'method', target: 'jin-yin-hua' },
    { source: 'method', target: 'lian-qiao' },
    { source: 'method', target: 'bo-he' },
    { source: 'method', target: 'niu-bang-zi' },
    { source: 'method-clear-lung', target: 'jing-jie' },
    { source: 'method-clear-lung', target: 'ju-hua' },
    { source: 'method-protect-fluid', target: 'lu-gen' },
    // cross-links herbs to symptoms (represent targeting)
    { source: 'bo-he', target: 'sore-throat' },
    { source: 'niu-bang-zi', target: 'sore-throat' },
    { source: 'ju-hua', target: 'fever' },
    { source: 'lu-gen', target: 'thirst' },
  ]

  const literature: Literature[] = [
    { id: 'lit1', title: '银翘配伍银花连翘的清热解毒作用机制研究', source: '中医杂志', year: '2019', tags: ['wind-heat-cold','jin-yin-hua','lian-qiao','sore-throat'] },
    { id: 'lit2', title: '辛凉解表法在外感热病初期应用的循证评价', source: '中医药导报', year: '2021', tags: ['method','patho','fever'] },
    { id: 'lit3', title: '薄荷挥发油对上呼吸道炎症介质的调节', source: '中国实验方剂学杂志', year: '2020', tags: ['bo-he','sore-throat','cough-phlegm'] },
    { id: 'lit4', title: '牛蒡子清利咽喉作用与抗炎通路探讨', source: '时珍国医国药', year: '2022', tags: ['niu-bang-zi','sore-throat','lung-heat'] },
    { id: 'lit5', title: '荆芥疏散风邪与免疫调节研究进展', source: '中华中医药杂志', year: '2023', tags: ['jing-jie','patho','headache'] },
    { id: 'lit6', title: '菊花在退热与抗氧化中的多途径作用', source: '现代中药研究与实践', year: '2021', tags: ['ju-hua','fever','thirst'] },
    { id: 'lit7', title: '芦根对发热模型动物水代谢与津液保护影响', source: '中国中药杂志', year: '2020', tags: ['lu-gen','thirst','heat-injury-fluid'] },
    { id: 'lit8', title: '风热感冒病机现代转化：肺失宣降与黏膜屏障', source: '国际中医中药杂志', year: '2024', tags: ['lung-heat','cough-phlegm','fever'] },
    { id: 'lit9', title: '养阴生津法配伍在外感热病后期口渴中的应用', source: '上海中医药杂志', year: '2022', tags: ['method-protect-fluid','thirst','heat-injury-fluid'] },
    { id: 'lit10', title: '风热与风寒感冒临床症状差异的回顾分析', source: '中国民族民间医药', year: '2018', tags: ['wind-heat-cold','fever','sore-throat'] },
    { id: 'lit11', title: '宣肺清热组合对气道炎症细胞因子影响', source: '中国呼吸与危重监护杂志', year: '2023', tags: ['method-clear-lung','lung-heat','cough-phlegm'] },
  ]

  const [hoverNode, setHoverNode] = useState<string | null>(null)
  const [hoverLit, setHoverLit] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({})
  const [tooltip, setTooltip] = useState<{ x: number; y: number; content: string } | null>(null)

  // Reveal sequence: center node -> other nodes -> links -> literature items
  const nodesOrder = useMemo(() => {
    const center = nodes.find((n) => n.type === 'center')
    const others = nodes.filter((n) => n.type !== 'center')
    return center ? [center, ...others] : nodes
  }, [nodes])

  const totalSteps = nodesOrder.length + links.length + literature.length
  const [progress, setProgress] = useState(animate ? 0 : totalSteps)
  const nodeCount = Math.min(progress, nodesOrder.length)
  const linkCount = Math.min(Math.max(progress - nodesOrder.length, 0), links.length)
  const litCount = Math.min(
    Math.max(progress - nodesOrder.length - links.length, 0),
    literature.length,
  )
  useEffect(() => {
    if (!animate) return
    if (progress >= totalSteps) return
    const timer = setTimeout(
      () => setProgress((p) => Math.min(p + 1, totalSteps)),
      progress === 0 ? 220 : 140,
    )
    return () => clearTimeout(timer)
  }, [animate, progress, totalSteps])

  const litByTag = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const l of literature) {
      for (const t of l.tags) {
        const arr = map.get(t) ?? []
        arr.push(l.id)
        map.set(t, arr)
      }
    }
    return map
  }, [literature])

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n] as const)), [nodes])

  const highlightedLit = useMemo(() => {
    if (!hoverNode) return new Set<string>()
    return new Set(litByTag.get(hoverNode) ?? [])
  }, [hoverNode, litByTag])

  const highlightedNodes = useMemo(() => {
    if (!hoverLit) return new Set<string>()
    const lit = literature.find((l) => l.id === hoverLit)
    return new Set(lit?.tags ?? [])
  }, [hoverLit, literature])

  // Build curved path for links (slight perpendicular offset for aesthetics)
  const buildCurve = (a: Node, b: Node, idx: number) => {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const len = Math.sqrt(dx * dx + dy * dy) || 1
    const px = (-dy / len) * 18
    const py = (dx / len) * 18
    const dir = idx % 2 === 0 ? 1 : -1
    const cx = mx + px * 0.6 * dir
    const cy = my + py * 0.6 * dir
    return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`
  }

  return (
    <div className="h-full w-full overflow-hidden rounded-md border p-2 text-[11px] dark:border-neutral-700">
      <style>{`
        @keyframes slow-blink { 0%,100%{opacity:1} 50%{opacity:.45} }
        .blink-slow { animation: slow-blink 1.2s ease-in-out infinite; }
        @keyframes blink-strong { 0%{opacity:1; transform:scale(1)} 50%{opacity:.3; transform:scale(1.08)} 100%{opacity:1; transform:scale(1)} }
        .blink-strong { animation: blink-strong 1.2s ease-in-out infinite; transform-origin:center; }
        @keyframes bg-blink { 0%,100%{background-color:transparent} 50%{background-color: rgba(250,204,21,0.25)} }
        .list-blink { animation: bg-blink 1.2s ease-in-out infinite; }
        @keyframes fade-in { from { opacity: 0 } to { opacity: 1 } }
        .fade-in { animation: fade-in .3s ease-out both; }
        @keyframes fade-in-up { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: translateY(0) } }
        .fade-in-up { animation: fade-in-up .28s ease-out both; }
        @keyframes pop-in { from { opacity: 0; transform: scale(.85) } to { opacity: 1; transform: scale(1) } }
        .pop-in { animation: pop-in .28s ease-out both; }
        @keyframes dash-flow { to { stroke-dashoffset: -120; } }
        .link-flow { stroke-dasharray: 4 6; animation: dash-flow 6s linear infinite; }
        .node-hoverable:hover { filter: drop-shadow(0 0 6px rgba(255,255,255,.35)); }
      `}</style>
      <div className="grid h-full min-h-0 grid-rows-[3fr_2fr] gap-2">
  <div className="relative min-h-0 overflow-hidden rounded bg-white dark:bg-white">
          <div className="pointer-events-none absolute left-1 top-1 z-10 flex flex-wrap gap-2 rounded bg-white/70 px-2 py-1 text-[10px] backdrop-blur dark:bg-neutral-800/60">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-400" />核心</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" />症状</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />病机</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />治法</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-indigo-500" />药物</span>
          </div>
      <svg viewBox="0 0 420 300" className="h-full w-full">
            <defs>
              <filter id="ds" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000" floodOpacity="0.25" />
              </filter>
              <marker id="arrow" markerWidth="6" markerHeight="6" refX="6" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="#64748b" />
              </marker>
              <radialGradient id="centerGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#bae6fd" stopOpacity="1" />
                <stop offset="100%" stopColor="#7dd3fc" stopOpacity="1" />
              </radialGradient>
              <linearGradient id="linkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="50%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
              {/* Background gradient removed for plain white base */}
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#cbd5e1" strokeWidth="0.3" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="420" height="300" fill="#ffffff" />
            <rect x="0" y="0" width="420" height="300" fill="url(#grid)" opacity="0.15" />
            {links.slice(0, linkCount).map((ln, i) => {
              const a = nodeMap.get(ln.source)!
              const b = nodeMap.get(ln.target)!
              const aIdx = nodesOrder.findIndex((n) => n.id === a.id)
              const bIdx = nodesOrder.findIndex((n) => n.id === b.id)
              const visible = aIdx > -1 && aIdx < nodeCount && bIdx > -1 && bIdx < nodeCount
              if (!visible) return null
              const active = hoverNode && (hoverNode === a.id || hoverNode === b.id)
              return (
                <path
                  key={i}
                  d={buildCurve(a, b, i)}
                  stroke="url(#linkGrad)"
                  strokeWidth={active ? 2.2 : 1.2}
                  markerEnd="url(#arrow)"
                  className={`opacity-90 fade-in ${active ? 'link-flow' : ''}`}
                  fill="none"
                  strokeLinecap="round"
                />
              )
            })}
            {nodesOrder.slice(0, nodeCount).map((n) => {
              const r = n.type === 'center' ? 18 : n.type === 'method' ? 12 : 10
              const fill =
                n.type === 'center'
                  ? 'url(#centerGrad)'
                  : n.type === 'method'
                    ? '#a7f3d0' /* emerald-200 */
                    : n.type === 'pathogenesis'
                      ? '#fde68a' /* amber-200 */
                      : n.type === 'symptom'
                        ? '#fecaca' /* red-200 */
                        : '#c7d2fe' /* indigo-200 */
              const isBlink = highlightedNodes.has(n.id)
              const ringColor = n.type === 'symptom' ? '#ef4444' : n.type === 'pathogenesis' ? '#f59e0b' : n.type === 'method' ? '#10b981' : '#6366f1'
              return (
                <g
                  key={n.id}
                  onMouseEnter={() => setHoverNode(n.id)}
                  onMouseLeave={() => { setHoverNode(null); setTooltip(null) }}
                  onMouseMove={(e) => {
                    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect()
                    setTooltip({
                      x: e.clientX - rect.left + 8,
                      y: e.clientY - rect.top + 8,
                      content: `${n.label} (${n.type === 'center' ? '核心' : n.type === 'symptom' ? '症状' : n.type === 'pathogenesis' ? '病机' : n.type === 'method' ? '治法' : '药物'}) - 相关文献 ${(litByTag.get(n.id) || []).length} 篇`,
                    })
                  }}
                  onClick={() => {
                    const ids = litByTag.get(n.id) || []
                    if (ids.length) {
                      setHoverNode(n.id)
                      setHoverLit(ids[0])
                      const el = itemRefs.current[ids[0]]
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      if (el && listRef.current) {
                        try {
                          const top = el.offsetTop - 8
                          listRef.current.scrollTo({ top, behavior: 'smooth' })
                        } catch {}
                      }
                    }
                  }}
                  className={(isBlink ? 'blink-strong ' : '') + 'cursor-pointer pop-in node-hoverable'}
                >
                  {isBlink && (
                    <circle cx={n.x} cy={n.y} r={r + 5} fill="none" stroke={ringColor} strokeWidth={3} opacity={0.6} />
                  )}
                  <circle cx={n.x} cy={n.y} r={r + 3.5} fill={fill} opacity={0.12} />
                  <circle cx={n.x} cy={n.y} r={r} fill={fill} opacity={0.9} filter="url(#ds)" stroke="none" />
                  {n.type === 'center' && <circle cx={n.x} cy={n.y} r={r - 6} fill="#fff" opacity={0.18} />}
                  <text x={n.x} y={n.y + r + 12} fontSize={10} textAnchor="middle" fill="#334155">
                    {n.label}
                  </text>
                </g>
              )
            })}
            {tooltip && (
              <foreignObject x={tooltip.x} y={tooltip.y} width={160} height={60} className="pointer-events-none">
                <div className="rounded border border-sky-200 bg-white/90 p-1 text-[10px] leading-snug shadow dark:border-sky-500/40 dark:bg-neutral-800/90">
                  {tooltip.content}
                </div>
              </foreignObject>
            )}
          </svg>
        </div>
        <div ref={listRef} className="min-h-0 overflow-auto scrollbar-none rounded p-2">
          <div className="mb-1 text-[13px] font-semibold">文献参考</div>
          <ul className="space-y-2">
            {literature.slice(0, litCount).map((l, idx) => {
              const blink = hoverNode && highlightedLit.has(l.id)
              return (
                <li
                  key={l.id}
                  ref={(el) => {
                    itemRefs.current[l.id] = el
                  }}
                  onMouseEnter={() => setHoverLit(l.id)}
                  onMouseLeave={() => setHoverLit(null)}
                  className={(blink ? 'list-blink ' : '') + 'rounded px-2 py-1 hover:bg-neutral-50 dark:hover:bg-neutral-800 fade-in-up'}
                >
                  <div className="flex min-w-0 items-center gap-1 whitespace-nowrap text-[12px]">
                    <span className="shrink-0 text-neutral-900 dark:text-neutral-100 font-mono font-semibold">[{idx + 1}]</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{l.title}</span>
                    <span className="mx-1 text-neutral-400">·</span>
                    <span className="shrink-0 text-neutral-500">{l.source}</span>
                    <span className="mx-1 text-neutral-400">·</span>
                    <span className="shrink-0 text-neutral-500">{l.year}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
