import { useEffect, useRef, useState } from 'react'

export interface AudioPreviewProps {
  stream: MediaStream | null
  onAfterCapture?: (audioUrl: string) => void
  onRequestStart?: () => void
  /** 用户是否已选择跳过（warning 占位） */
  skipped?: boolean
  initialAudioNotice?: boolean
  analysis?: string | null
  /** 历史加载的音频 data url（含 mime/base64） */
  initialAudioUrl?: string | null
}

// Removed internal static diagnosis text; component now only displays backend-provided analysis

export default function AudioPreview({ stream, onAfterCapture, onRequestStart, skipped, initialAudioNotice, analysis, initialAudioUrl }: AudioPreviewProps) {
  const [recording, setRecording] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  // no local typewriter diagnosis; rely solely on analysis prop
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const [progress, setProgress] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const progTimerRef = useRef<number | null>(null)

  // Start immediate 3s recording on stream arrival (no countdown)
  useEffect(() => {
    if (!stream) return
  setAudioUrl(null)
    try {
      chunksRef.current = []
      const rec = new MediaRecorder(stream)
      mediaRecorderRef.current = rec
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        const url = URL.createObjectURL(blob)
        setAudioUrl(url)
        try {
          stream.getTracks().forEach((t) => t.stop())
        } catch {}
        onAfterCapture?.(url)
      }
      // Setup waveform visualization
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
        audioCtxRef.current = ctx
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 512
        source.connect(analyser)
        analyserRef.current = analyser
        const bufferLength = analyser.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)

        const draw = () => {
          const canvas = canvasRef.current
          const analyserNode = analyserRef.current
          if (!canvas || !analyserNode) return
          const ctx2d = canvas.getContext('2d')
          if (!ctx2d) return
          const { width, height } = canvas
          ctx2d.clearRect(0, 0, width, height)
          analyserNode.getByteTimeDomainData(dataArray)
          ctx2d.strokeStyle = '#10b981'
          ctx2d.lineWidth = 2
          ctx2d.beginPath()
          const sliceWidth = width / bufferLength
          let x = 0
          for (let i = 0; i < bufferLength; i++) {
            const v = dataArray[i] / 128.0
            const y = (v * height) / 2
            if (i === 0) ctx2d.moveTo(x, y)
            else ctx2d.lineTo(x, y)
            x += sliceWidth
          }
          ctx2d.stroke()
          rafRef.current = requestAnimationFrame(draw)
        }
        rafRef.current = requestAnimationFrame(draw)
      } catch {}

      setRecording(true)
      setProgress(0)
      const startTime = Date.now()
      rec.start()
      const duration = 3000
      progTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTime
        const p = Math.min(1, elapsed / duration)
        setProgress(p)
      }, 50)
      const endTimer = window.setTimeout(() => {
        setRecording(false)
        rec.stop()
        if (progTimerRef.current) clearInterval(progTimerRef.current)
        if (rafRef.current) cancelAnimationFrame(rafRef.current)
        if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {})
      }, duration)

      return () => {
        try {
          if (rec.state === 'recording') rec.stop()
        } catch {}
        if (progTimerRef.current) clearInterval(progTimerRef.current)
        if (rafRef.current) cancelAnimationFrame(rafRef.current)
        if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {})
        clearTimeout(endTimer)
      }
    } catch (err) {
      // ignore
    }
  }, [stream])

  // Historical load: show analysis text & audio playback if有历史音频
  useEffect(() => {
    if (!stream && !audioUrl) {
      if (initialAudioUrl) {
        setAudioUrl(initialAudioUrl)
      }
    // analysis prop will render directly now
    }
  }, [initialAudioNotice, stream, audioUrl, analysis, initialAudioUrl])

  // Draw full-duration waveform after capture
  useEffect(() => {
    let decodingCtx: AudioContext | null = null
    let aborted = false
    const drawWaveform = (buffer: AudioBuffer) => {
      const canvas = waveformCanvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const width = canvas.width
      const height = canvas.height
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#f5f5f4'
      ctx.fillRect(0, 0, width, height)
      const data = buffer.getChannelData(0)
      const samplesPerPixel = Math.max(1, Math.floor(data.length / width))
      ctx.strokeStyle = '#10b981'
      ctx.lineWidth = 1
      const midY = height / 2
      ctx.beginPath()
      for (let x = 0; x < width; x++) {
        const start = x * samplesPerPixel
        const end = Math.min(start + samplesPerPixel, data.length)
        let min = 1.0
        let max = -1.0
        for (let i = start; i < end; i++) {
          const v = data[i]
          if (v < min) min = v
          if (v > max) max = v
        }
        const y1 = midY + min * midY
        const y2 = midY + max * midY
        ctx.moveTo(x + 0.5, y1)
        ctx.lineTo(x + 0.5, y2)
      }
      ctx.stroke()
    }
    const run = async () => {
      try {
        if (!audioUrl) return
        const res = await fetch(audioUrl)
        const blob = await res.blob()
        const buf = await blob.arrayBuffer()
        decodingCtx = new (window.AudioContext || (window as any).webkitAudioContext)()
        const audioBuffer = await decodingCtx.decodeAudioData(buf)
        if (!aborted) drawWaveform(audioBuffer)
      } catch (e) {
        // ignore decoding errors
      } finally {
        try {
          await decodingCtx?.close()
        } catch {}
      }
    }
    run()
    return () => {
      aborted = true
    }
  }, [audioUrl])

  return (
  <div className="relative h-full w-full overflow-hidden rounded-md p-2">
      {stream ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3">
          <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
            <span className={`inline-block h-2 w-2 rounded-full ${recording ? 'bg-red-500 animate-pulse' : 'bg-neutral-400'}`} />
            <span>{recording ? '录音中…' : '准备录音…'}</span>
          </div>
          <canvas ref={canvasRef} width={360} height={80} className="w-[90%] max-w-[520px] rounded-md border bg-neutral-50 dark:bg-neutral-900" />
          <div className="h-2 w-[90%] max-w-[520px] overflow-hidden rounded bg-neutral-200">
            <div className="h-2 bg-emerald-500" style={{ width: `${Math.floor(progress * 100)}%` }} />
          </div>
        </div>
      ) : audioUrl || (analysis && !skipped) ? (
    <div className="h-full w-full flex flex-col overflow-hidden">
      <div className="flex-1 overflow-auto scrollbar-none px-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
          <div className="float-left mr-3 mb-2 rounded-md border p-2">
            <div className="mb-2 flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-3 w-3">
                <path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M19 10v1a7 7 0 01-14 0v-1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12 19v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{audioUrl ? '录音完成' : '历史音频'}</span>
              {audioUrl && <audio src={audioUrl} controls className="ml-2 w-40 h-6 overflow-hidden" />}
            </div>
      {audioUrl && <canvas ref={waveformCanvasRef} width={220} height={64} className="mt-2 block w-full rounded border bg-neutral-50 dark:bg-neutral-900" />}
          </div>
          <div className="whitespace-pre-wrap">
            {analysis ? (
              analysis
            ) : (
              <span className="text-neutral-500 dark:text-neutral-400">分析生成中…</span>
            )}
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
            <span>已跳过音频采集</span>
          </div>
          <div className="text-xs leading-5 text-amber-600/90 dark:text-amber-200/80 text-center">
            可随时点击下方或右侧聊天工具栏中的麦克风图标重新进行录音，以提升综合判断准确度。
          </div>
          <button
            type="button"
            onClick={() => onRequestStart?.()}
            className="rounded bg-amber-600 px-3 py-1 text-xs font-semibold text-white shadow hover:bg-amber-500 active:bg-amber-600/90 dark:bg-amber-500 dark:hover:bg-amber-400"
          >
            重新录音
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
              <path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M19 10v1a7 7 0 01-14 0v-1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12 19v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>点击聊天框上方麦克风图标以开始录音</span>
          </div>
        </div>
      )}
    </div>
  )
}
