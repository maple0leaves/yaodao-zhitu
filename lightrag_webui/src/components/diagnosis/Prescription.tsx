import { useEffect, useRef, useState } from 'react'

export type HerbItem = {
  name: string
  amount: string
}

export interface PrescriptionData {
  institution?: string
  diagnosis: string
  date: string
  patient?: { name?: string; gender?: string; age?: string }
  herbs: HerbItem[]
  usage: string
  /** 用药分析（后端将提供接口返回；当前静态占位） */
  analysis?: string
  note?: string
}

export default function Prescription({ data, animate = true }: { data: PrescriptionData; animate?: boolean }) {
  // Build segments for typewriter: diagnosis -> herbs -> usage -> analysis -> notes
  const herbLines = data.herbs.map((h) => `${h.name}  ${h.amount}`)
  const usageLines = (data.usage || '').split('\n').filter(Boolean)
  const analysisLines = (data.analysis || `本方以辛凉解表、清热宣肺为主：\n· 银花 / 连翘：辛凉透表，清热解毒，为君药，加强风热外袭之邪疏解。\n· 薄荷：疏风清利咽喉，佐助辛凉宣散。\n· 其它配伍药物（示例）：或可酌加牛蒡子、淡豆豉以助宣肺透邪。\n配伍要点：君臣分明，寒凉不过分偏重，兼顾透邪与保护正气。`).split('\n').filter(Boolean)
  const noteLines = (data.note || '').split('\n').filter(Boolean)

  const diagnosisIndex = 0
  const herbStart = diagnosisIndex + 1
  const usageStart = herbStart + herbLines.length
  const analysisStart = usageStart + usageLines.length
  const noteStart = analysisStart + analysisLines.length

  const totalSegments = noteStart + noteLines.length

  const [segIndex, setSegIndex] = useState(animate ? 0 : totalSegments - 1)
  const [charIndex, setCharIndex] = useState(animate ? 0 : 9999)
  const segRef = useRef(segIndex)
  const charRef = useRef(charIndex)
  useEffect(() => {
    segRef.current = segIndex
    charRef.current = charIndex
  }, [segIndex, charIndex])

  useEffect(() => {
    if (!animate) return
    let cancelled = false
    const getLine = (idx: number): string => {
      if (idx === diagnosisIndex) return `诊断：${data.diagnosis}`
      if (idx >= herbStart && idx < herbStart + herbLines.length) return herbLines[idx - herbStart]
      if (idx >= usageStart && idx < usageStart + usageLines.length) return usageLines[idx - usageStart]
      if (idx >= analysisStart && idx < analysisStart + analysisLines.length) return analysisLines[idx - analysisStart]
      if (idx >= noteStart && idx < noteStart + noteLines.length) return noteLines[idx - noteStart]
      return ''
    }
    const typeNext = () => {
      if (cancelled) return
      const s = segRef.current
      if (s >= totalSegments) return
      const line = getLine(s)
      if (charRef.current < line.length) {
        const nextChar = charRef.current + 1
        charRef.current = nextChar
        setCharIndex(nextChar)
        setTimeout(typeNext, 18)
      } else {
        // move to next line after a brief pause
        setTimeout(() => {
          if (cancelled) return
          segRef.current = s + 1
          charRef.current = 0
          setSegIndex(segRef.current)
          setCharIndex(0)
          setTimeout(typeNext, 18)
        }, 180)
      }
    }
    // reset and start
    segRef.current = 0
    charRef.current = 0
    setSegIndex(0)
    setCharIndex(0)
    const starter = setTimeout(typeNext, 200)
    return () => {
      cancelled = true
      clearTimeout(starter)
    }
    // re-run when data changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.diagnosis, data.herbs, data.usage, data.analysis, data.note, totalSegments, animate])

  const typedLine = (full: string, idx: number) => {
    if (!animate) return full
    if (segIndex > idx) return full
    if (segIndex < idx) return ''
    return full.slice(0, charIndex)
  }

  return (
    <div className="h-full w-full overflow-hidden rounded-md border bg-white p-3 text-neutral-800 shadow-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 flex flex-col">
      {/* Reference disclaimer */}
      <div className="mb-2 rounded border border-amber-300/60 bg-amber-50/70 px-2 py-1 text-[11px] text-amber-700 dark:border-amber-400/40 dark:bg-amber-900/30 dark:text-amber-200 shrink-0">
        处方内容仅供科普参考，不替代医生面诊与个体化医嘱。
      </div>
      {/* Diagnosis */}
      <div className="rounded border border-dashed px-2 py-1 text-sm dark:border-neutral-600 shrink-0">
        {typedLine(`诊断：${data.diagnosis}`, diagnosisIndex)}
      </div>
      {/* Scrollable RP + Usage + Analysis + Note region */}
      <div className="mt-2 flex-1 min-h-0 overflow-auto pr-1">
        {/* Rp 及药材 */}
        <div className="mb-3 px-2">
          <div className="mb-1 text-sm font-semibold">Rp:</div>
          <ul className="space-y-1">
            {(() => {
              const items: React.ReactElement[] = []
              for (let i = 0; i < data.herbs.length; i += 2) {
                const h1 = data.herbs[i]
                const h2 = data.herbs[i + 1]
                const full1 = `${h1.name}  ${h1.amount}`
                const sIdx1 = herbStart + i
                const shown1 = typedLine(full1, sIdx1)
                let name1 = ''
                let amt1 = ''
                if (shown1) {
                  const parts = shown1.split('  ')
                  name1 = parts[0]
                  amt1 = parts[1] || ''
                }
                let name2 = ''
                let amt2 = ''
                if (h2) {
                  const full2 = `${h2.name}  ${h2.amount}`
                  const sIdx2 = herbStart + i + 1
                  const shown2 = typedLine(full2, sIdx2)
                  if (shown2) {
                    const parts2 = shown2.split('  ')
                    name2 = parts2[0]
                    amt2 = parts2[1] || ''
                  }
                }
                items.push(
                  <li key={i} className="relative grid grid-cols-2 gap-4 text-xs">
                    <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-neutral-300 dark:bg-neutral-600" />
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <span className="truncate">{name1}</span>
                      <span className="whitespace-nowrap text-right tabular-nums">{amt1}</span>
                    </div>
                    {h2 ? (
                      <div className="flex min-w-0 items-center justify-between gap-2">
                        <span className="truncate">{name2}</span>
                        <span className="whitespace-nowrap text-right tabular-nums">{amt2}</span>
                      </div>
                    ) : (
                      <div />
                    )}
                  </li>,
                )
              }
              return items
            })()}
          </ul>
        </div>
        {/* 用法用量紧接在 Rp 下面 */}
        <div className="mb-3 rounded border bg-white p-2 text-xs dark:border-neutral-700 dark:bg-neutral-800">
          <div className="font-semibold mb-1 text-sm">用法用量</div>
          <div
            className="whitespace-pre-line text-xs leading-[1.4] overflow-auto pr-1"
            style={{ maxHeight: 'calc(1.4em * 6)' }}
          >
            {usageLines.map((ln, i) => (
              <div key={i}>{typedLine(ln, usageStart + i)}</div>
            ))}
          </div>
        </div>
        {/* 用药分析（动态打字） */}
        <div className="mb-3 rounded border bg-white p-2 text-xs leading-relaxed dark:border-neutral-600 dark:bg-neutral-800">
          <div className="font-semibold mb-1 text-sm">用药分析</div>
          <div className="space-y-1 text-neutral-700 dark:text-neutral-300 text-xs">
            {analysisLines.map((ln, i) => (
              <p key={i} className="m-0 text-xs">{typedLine(ln, analysisStart + i)}</p>
            ))}
          </div>
        </div>
        {noteLines.length > 0 && (
          <div className="mb-2 rounded border border-dashed p-2 text-[11px] dark:border-neutral-600">
            <div className="font-medium">注意事项</div>
            <div className="mt-1 whitespace-pre-line leading-relaxed">
              {noteLines.map((ln, i) => (
                <div key={i}>{typedLine(ln, noteStart + i)}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
