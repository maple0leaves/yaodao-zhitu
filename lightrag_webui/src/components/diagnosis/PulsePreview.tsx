import { useEffect, useRef, useState } from 'react'

export interface PulsePreviewProps {
  trigger: number | null
  onAfterCapture?: (imgUrl: string) => void
  onRequestStart?: () => void
  /** 用户是否已选择跳过（warning 占位） */
  skipped?: boolean
  initialImageUrl?: string | null
  analysis?: string | null
  demoSeries?: { time: number[]; amplitude: number[]; analysis?: string } | null
}

// Removed internal static diagnosis headings; show only backend-provided analysis

function PulseChart({ time, amplitude }: { time: number[]; amplitude: number[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)
    // background grid
    ctx.strokeStyle = 'rgba(0,0,0,0.06)'
    ctx.lineWidth = 1
    for (let gx = 0; gx < w; gx += 40) {
      ctx.beginPath()
      ctx.moveTo(gx, 0)
      ctx.lineTo(gx, h)
      ctx.stroke()
    }
    for (let gy = 0; gy < h; gy += 30) {
      ctx.beginPath()
      ctx.moveTo(0, gy)
      ctx.lineTo(w, gy)
      ctx.stroke()
    }
    if (time.length < 2) return
    const tMin = time[0]
    const tMax = time[time.length - 1]
    let minA = Infinity,
      maxA = -Infinity
    for (const a of amplitude) {
      if (a < minA) minA = a
      if (a > maxA) maxA = a
    }
    if (minA === maxA) {
      maxA = minA + 1
    }
    const scaleX = (x: number) => ((x - tMin) / (tMax - tMin)) * (w - 20) + 10
    const scaleY = (y: number) => h - ((y - minA) / (maxA - minA)) * (h - 20) - 10
    ctx.lineWidth = 1.5
    ctx.strokeStyle = '#ef4444'
    ctx.beginPath()
    for (let i = 0; i < time.length; i++) {
      const x = scaleX(time[i])
      const y = scaleY(amplitude[i])
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }, [time, amplitude])
  return <canvas ref={canvasRef} width={360} height={140} className="w-full max-w-full rounded border bg-white dark:bg-neutral-900" />
}

export default function PulsePreview({ trigger, onAfterCapture, onRequestStart, skipped, initialImageUrl, analysis, demoSeries }: PulsePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef<number | null>(null)
  // rolling window samples (for live 1s display)
  const samplesRef = useRef<{ t: number; a: number }[]>([])
  // full duration samples (no truncation) for final overview image
  const fullSamplesRef = useRef<{ t: number; a: number }[]>([])
  const startRef = useRef<number>(0)
  const maxARef = useRef<number | null>(null)
  const minARef = useRef<number | null>(null)
  const [progress, setProgress] = useState(0)
  const [running, setRunning] = useState(false)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  // internal typed diagnosis removed
  const [displayBpm, setDisplayBpm] = useState(64)

  // Simulate waveform drawing
  useEffect(() => {
    if (!trigger) return
    // Reset state for new capture
  setImageUrl(null)
    setRunning(true)
    setProgress(0)
  samplesRef.current = []
  fullSamplesRef.current = []
  maxARef.current = null
  minARef.current = null
    startRef.current = Date.now()
  setDisplayBpm(64)

  const duration = 10000 // total capture time (extend to 10s for even slower capture)
  const windowMs = 2200 // show ~2.2s rolling window for clearer beat morphology
  const sampleInterval = 45 // ms (~22 Hz sufficient for pulse shape)
  const bpm = 64 // further slowed resting pulse
  const beatInterval = 60000 / bpm // ~882ms
    let lastSampleTs = 0

    const genSample = (t: number) => {
      const elapsed = t - startRef.current
      const phase = (elapsed % beatInterval) / beatInterval
      // Base oscillation + sharp spike (pseudo ECG-like)
  // Further slower baseline + adjusted spike for lower HR
  const base = 0.1 * Math.sin(2 * Math.PI * 1.8 * phase) + 0.035 * Math.sin(2 * Math.PI * 4.2 * phase)
  const spike = Math.exp(-Math.pow((phase - 0.07) / 0.016, 2)) * 1.05
      const noise = (Math.random() - 0.5) * 0.05
      return base + spike + noise
    }

    const draw = () => {
      const now = Date.now()
      // Generate samples up to now based on interval
      if (now - lastSampleTs >= sampleInterval) {
        const a = genSample(now)
  const samplePoint = { t: now, a }
  samplesRef.current.push(samplePoint)
  fullSamplesRef.current.push(samplePoint)
        lastSampleTs = now
      }
      // Keep only last windowMs
      const cutoff = now - windowMs
      while (samplesRef.current.length && samplesRef.current[0].t < cutoff) samplesRef.current.shift()

      const c = canvasRef.current
      if (c) {
        const ctx = c.getContext('2d')
        if (ctx) {
          const w = c.width
          const h = c.height
          ctx.clearRect(0, 0, w, h)
          // ECG-style grid: light small squares, darker every 5
          for (let gx = 0; gx < w; gx += 5) {
            ctx.beginPath()
            ctx.strokeStyle = gx % 25 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.05)'
            ctx.moveTo(gx + 0.5, 0)
            ctx.lineTo(gx + 0.5, h)
            ctx.stroke()
          }
            for (let gy = 0; gy < h; gy += 5) {
              ctx.beginPath()
              ctx.strokeStyle = gy % 25 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.05)'
              ctx.moveTo(0, gy + 0.5)
              ctx.lineTo(w, gy + 0.5)
              ctx.stroke()
            }
          const data = samplesRef.current
          if (data.length > 1) {
            // rolling window min/max
            let winMin = Infinity, winMax = -Infinity
            for (const s of data) { if (s.a < winMin) winMin = s.a; if (s.a > winMax) winMax = s.a }
            if (maxARef.current == null || winMax > maxARef.current) maxARef.current = winMax
            if (minARef.current == null || winMin < minARef.current) minARef.current = winMin
            const minA = minARef.current ?? winMin
            const maxAStable = maxARef.current ?? (winMax === winMin ? winMin + 1 : winMax)
            const range = (maxAStable - minA) || 1e-6
            const t0 = cutoff
            const t1 = now
            ctx.lineWidth = 2
            ctx.strokeStyle = '#dc2626' // red line
            ctx.beginPath()
            data.forEach((s, idx) => {
              const x = ((s.t - t0) / (t1 - t0)) * (w - 10) + 5
              const y = h - ((s.a - minA) / range) * (h - 10) - 5
              if (idx === 0) ctx.moveTo(x, y)
              else ctx.lineTo(x, y)
            })
            ctx.stroke()
          }
        }
      }
      if (now - startRef.current < duration) {
        rafRef.current = requestAnimationFrame(draw)
      } else {
        // Finish capture
        // Generate full-duration waveform image (may be wider than live canvas)
        try {
          const data = fullSamplesRef.current
          if (data.length > 1) {
            const pxPerSample = 4
            const w = Math.max(360, data.length * pxPerSample + 20)
            const h = 120
            const off = document.createElement('canvas')
            off.width = w
            off.height = h
            const ctx = off.getContext('2d')
            if (ctx) {
              // grid
              for (let gx = 0; gx < w; gx += 5) {
                ctx.beginPath()
                ctx.strokeStyle = gx % 25 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.05)'
                ctx.moveTo(gx + 0.5, 0)
                ctx.lineTo(gx + 0.5, h)
                ctx.stroke()
              }
              for (let gy = 0; gy < h; gy += 5) {
                ctx.beginPath()
                ctx.strokeStyle = gy % 25 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.05)'
                ctx.moveTo(0, gy + 0.5)
                ctx.lineTo(w, gy + 0.5)
                ctx.stroke()
              }
              let minA = Infinity, maxA = -Infinity
              for (const s of data) { if (s.a < minA) minA = s.a; if (s.a > maxA) maxA = s.a }
              if (maxA === minA) maxA = minA + 1
              const t0 = data[0].t
              const t1 = data[data.length - 1].t
              ctx.lineWidth = 2
              ctx.strokeStyle = '#dc2626'
              ctx.beginPath()
              data.forEach((s, idx) => {
                const x = ((s.t - t0) / (t1 - t0)) * (w - 10) + 5
                const y = h - ((s.a - minA) / (maxA - minA)) * (h - 10) - 5
                if (idx === 0) {
                  ctx.moveTo(x, y)
                } else {
                  ctx.lineTo(x, y)
                }
              })
              ctx.stroke()
              const url = off.toDataURL('image/png')
              setImageUrl(url)
              onAfterCapture?.(url)
            }
          }
        } catch {}
        setRunning(false)
      }
    }
    rafRef.current = requestAnimationFrame(draw)

    const progTimer = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - startRef.current) / duration)
      setProgress(p)
      if (p >= 1) {
        window.clearInterval(progTimer)
      }
    }, 50)

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      window.clearInterval(progTimer)
    }
  }, [trigger])

  // jitter BPM display while running (simulate slight physiological fluctuation 63-67)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      setDisplayBpm(63 + Math.floor(Math.random() * 5)) // 63..67
    }, 900)
    return () => clearInterval(timer)
  }, [running])

  // Historical load
  useEffect(() => {
    if (initialImageUrl && !imageUrl && !running) {
  setImageUrl(initialImageUrl)
    }
  }, [initialImageUrl, imageUrl, running, analysis])

  return (
  <div className="relative h-full w-full overflow-hidden rounded-md p-2">
      {running ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3">
          <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-rose-500">
              <path d="M20.8 4.6a5.5 5.5 0 00-7.78 0L12 5.62l-1.02-1.02a5.5 5.5 0 00-7.78 7.78L12 21l8.8-8.62a5.5 5.5 0 000-7.78z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>心率：{displayBpm}</span>
            <span className="ml-2 inline-block h-2 w-2 animate-pulse rounded-full bg-rose-500" />
          </div>
          <canvas ref={canvasRef} width={360} height={120} className="w-[90%] max-w-[520px] rounded-md border bg-neutral-50 dark:bg-neutral-900" />
          <div className="h-2 w-[90%] max-w-[520px] overflow-hidden rounded bg-neutral-200">
            <div className="h-2 bg-[#727000]" style={{ width: `${Math.floor(progress * 100)}%` }} />
          </div>
          <div className="text-xs text-neutral-500">采集中 · 10秒 (心率：{displayBpm})</div>
        </div>
      ) : imageUrl ? (
        <div className="h-full w-full flex flex-col overflow-hidden">
          <div className="flex-1 overflow-auto scrollbar-none px-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
          <div className="float-left mr-3 mb-2 rounded-md border p-2">
            <div className="mb-2 flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
                <path d="M12 21s6-4.35 6-10a6 6 0 10-12 0c0 5.65 6 10 6 10z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>脉搏采集完成</span>
            </div>
            <img src={imageUrl} alt="pulse" className="block max-w-[220px] rounded" />
          </div>
          <div className="whitespace-pre-wrap">
            {analysis ? analysis : <span className="text-neutral-500 dark:text-neutral-400">分析生成中…</span>}
          </div>
          </div>
        </div>
      ) : demoSeries && demoSeries.time.length > 0 ? (
        <div className="h-full w-full flex flex-col overflow-hidden">
          <div className="flex-1 overflow-auto scrollbar-none px-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
          <div className="mb-2 flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
              <path d="M12 21s6-4.35 6-10a6 6 0 10-12 0c0 5.65 6 10 6 10z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>脉搏数据预览</span>
          </div>
          <PulseChart time={demoSeries.time} amplitude={demoSeries.amplitude} />
          <div className="mt-2 text-[11px] whitespace-pre-wrap leading-snug text-neutral-600 dark:text-neutral-400">
            {(demoSeries.analysis || analysis || '').split('\n').map((l, i) => (<p key={i} className="m-0">{l}</p>))}
          </div>
          </div>
        </div>
      ) : skipped ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-md border border-amber-300/60 bg-amber-50/80 p-4 text-amber-700 dark:border-amber-400/40 dark:bg-amber-900/20 dark:text-amber-300"
          role="alert"
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <span>已跳过脉搏采集</span>
          </div>
          <div className="text-xs leading-5 text-amber-600/90 dark:text-amber-200/80 text-center">
            可随时点击下方或右侧聊天工具栏中的心率图标重新进行采集，以提升综合判断准确度。
          </div>
          <button
            type="button"
            onClick={() => onRequestStart?.()}
            className="rounded bg-amber-600 px-3 py-1 text-xs font-semibold text-white shadow hover:bg-amber-500 active:bg-amber-600/90 dark:bg-amber-500 dark:hover:bg-amber-400"
          >
            重新采集
          </button>
        </div>
      ) : (
        <div
          className="flex h-full w-full cursor-pointer items-center justify-center text-sm text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200"
          onClick={() => onRequestStart?.()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onRequestStart?.()
          }}
        >
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-5 w-5">
              <path d="M12 21s6-4.35 6-10a6 6 0 10-12 0c0 5.65 6 10 6 10z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>点击聊天框上方心率图标以开始采集</span>
          </div>
        </div>
      )}
    </div>
  )
}
