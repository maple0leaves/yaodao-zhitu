import { useEffect, useRef, useState } from 'react'

export interface VideoPreviewProps {
  stream: MediaStream | null
  onAfterCapture?: (dataUrl: string) => void
  onRequestStart?: () => void
  /** 是否用户选择了跳过该项采集（warning 占位） */
  skipped?: boolean
  /** 历史加载的已采集图片（data url） */
  initialImageUrl?: string | null
  /** 历史分析文本 */
  analysis?: string | null
}

export default function VideoPreview({ stream, onAfterCapture, onRequestStart, skipped, initialImageUrl, analysis }: VideoPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null)
  // no internal generated diagnosis text; rely solely on backend provided analysis

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

  if (stream) {
      // Attach stream to video element
      video.srcObject = stream
      const play = async () => {
        try {
          await video.play()
        } catch (e) {
          // Autoplay might be blocked until user interaction; ignore
          // User interaction already happened by clicking the camera icon
        }
      }
      play()

      // Start immediate 3s capture progress, then snapshot
  setCapturedUrl(null)
      const duration = 3000
      const start = Date.now()
      setProgress(0)
      const timer = setInterval(() => {
        const elapsed = Date.now() - start
        const p = Math.min(1, elapsed / duration)
        setProgress(p)
        if (p >= 1) {
          clearInterval(timer)
          // Attempt capture after small delay to ensure video has painted
          setTimeout(() => {
            const v = videoRef.current
            if (!v) return
            const w = v.videoWidth || 640
            const h = v.videoHeight || 480
            const canvas = document.createElement('canvas')
            canvas.width = w
            canvas.height = h
            const ctx = canvas.getContext('2d')
            if (!ctx) return
            try {
              ctx.drawImage(v, 0, 0, w, h)
              const url = canvas.toDataURL('image/png')
              setCapturedUrl(url)
              setProgress(null)
              // Stop camera and notify parent to clear stream
              try {
                stream?.getTracks().forEach((t) => t.stop())
              } catch {}
              onAfterCapture?.(url)
            } catch {
              // ignore capture errors
            }
          }, 50)
        }
      }, 50)

      return () => {
        clearInterval(timer)
      }
    } else {
      // Detach when stream is null
      if (video.srcObject) {
        (video as HTMLVideoElement).srcObject = null
      }
      setProgress(null)
      // Keep last captured image visible? For now, keep it until next camera open
    }
  }, [stream])

  // Apply historical loaded image & analysis
  useEffect(() => {
    if (initialImageUrl && !stream && !capturedUrl) {
  setCapturedUrl(initialImageUrl)
    }
  }, [initialImageUrl, stream, capturedUrl, analysis])

  // Progress ring metrics (3s)
  const ringRadius = 28
  const ringCircumference = 2 * Math.PI * ringRadius
  const p = progress ?? 0
  const dashOffset = ringCircumference * (1 - p)

  return (
  <div className="relative h-full w-full overflow-hidden rounded-md p-2">
      {stream ? (
        <>
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline autoPlay />
      {progress !== null && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative flex h-24 w-24 items-center justify-center">
                <svg className="absolute h-24 w-24 -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r={ringRadius} stroke="rgba(255,255,255,0.25)" strokeWidth="6" fill="none" />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    stroke="#10b981"
                    strokeWidth="6"
                    fill="none"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
        <div className="rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-white">采集中</div>
              </div>
            </div>
          )}
        </>
      ) : capturedUrl ? (
        <div className="h-full w-full flex flex-col overflow-hidden">
          <div className="flex-1 overflow-auto scrollbar-none px-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
          <img
            src={capturedUrl}
            alt="captured"
            className="float-left mr-3 mb-2 rounded-md border"
            style={{ width: '40%', height: 'auto' }}
          />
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
            <span>已跳过图片采集</span>
          </div>
          <div className="text-xs leading-5 text-amber-600/90 dark:text-amber-200/80 text-center">
            可随时点击下方或右侧聊天工具栏中的摄像头图标重新进行采集，以提升综合判断准确度。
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
              <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14V10z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="3" y="7" width="12" height="10" rx="2" ry="2" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span>点击聊天框上方摄像头图标以开启摄像头</span>
          </div>
        </div>
      )}
    </div>
  )
}
