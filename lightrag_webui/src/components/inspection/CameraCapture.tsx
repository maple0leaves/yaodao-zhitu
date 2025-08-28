import React, { useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react'
import Button from '@/components/ui/Button'
import { useTranslation } from 'react-i18next'
import { Camera, Upload } from 'lucide-react'

export type CameraCaptureHandle = {
    /** Capture current frame as a File; returns null if not ready */
    capture: () => Promise<File | null>
    /** Whether camera stream is active */
    isActive: () => boolean
}

interface CameraCaptureProps {
    onImageCapture: (imageData: string, file?: File) => void
    isLoading?: boolean
    /** Whether to automatically start the camera when the component is shown */
    autoStart?: boolean
    /** Whether to show the upload image button below the preview */
    showUpload?: boolean
    /** Whether to show the internal capture button */
    showCapture?: boolean
}

export default forwardRef<CameraCaptureHandle, CameraCaptureProps>(function CameraCapture({ onImageCapture, isLoading = false, autoStart = false, showUpload = true, showCapture = true }: CameraCaptureProps, ref) {
    const { t } = useTranslation()
    const videoRef = useRef<HTMLVideoElement>(null)
    const [stream, setStream] = useState<MediaStream | null>(null)
    const [isCameraActive, setIsCameraActive] = useState(false)

    // 当组件卸载时清理相机资源
    useEffect(() => {
        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop())
            }
        }
    }, [stream])

    // autoStart 为 true 时启动摄像头
    useEffect(() => {
        if (autoStart && !isCameraActive && !isLoading) {
            startCamera()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [autoStart, isLoading])

    // autoStart 变为 false 时关闭摄像头（例如切换到其他页面）
    useEffect(() => {
        if (!autoStart && isCameraActive && stream) {
            stream.getTracks().forEach(track => track.stop())
            if (videoRef.current) {
                videoRef.current.srcObject = null
            }
            setStream(null)
            setIsCameraActive(false)
        }
    }, [autoStart, isCameraActive, stream])

    const ensureVideoPlays = async (video: HTMLVideoElement) => {
        try {
            video.muted = true
            video.autoplay = true
            video.playsInline = true
            video.setAttribute('muted', 'true')
            video.setAttribute('playsinline', 'true')
            video.setAttribute('webkit-playsinline', 'true')

            if (video.readyState >= 2) {
                await video.play().catch(() => {})
            } else {
                await new Promise<void>((resolve) => {
                    const onReady = () => {
                        video.removeEventListener('loadedmetadata', onReady)
                        video.removeEventListener('loadeddata', onReady)
                        resolve()
                    }
                    video.addEventListener('loadedmetadata', onReady)
                    video.addEventListener('loadeddata', onReady)
                })
                await video.play().catch(() => {})
            }

            // 若尺寸为 0，尝试小延迟后重试播放几次
            const maxTries = 3
            for (let i = 0; i < maxTries; i++) {
                if (video.videoWidth > 0 && video.videoHeight > 0) break
                await new Promise((r) => setTimeout(r, 120))
                await video.play().catch(() => {})
            }

            if (video.videoWidth === 0 || video.videoHeight === 0) {
                console.warn('Video stream attached but dimensions are 0; rendering may be blocked by layout or policies.')
            }
        } catch (e) {
            console.warn('Video play() was blocked or failed:', e)
        }
    }

    // 等待首帧渲染（iOS Safari 等场景可能需要）
    const waitForFirstFrame = async (video: HTMLVideoElement, timeoutMs = 2500): Promise<boolean> => {
        if (video.videoWidth > 0 && video.videoHeight > 0) return true
        return await new Promise<boolean>((resolve) => {
            let settled = false
            const settle = (val: boolean) => { if (!settled) { settled = true; cleanup(); resolve(val) } }
            const onFirst = () => settle(true)
            const cleanup = () => {
                video.removeEventListener('loadeddata', onFirst)
                video.removeEventListener('loadedmetadata', onFirst)
            }
            video.addEventListener('loadeddata', onFirst)
            video.addEventListener('loadedmetadata', onFirst)
            try {
                // @ts-ignore - not in all TS libs
                if (typeof video.requestVideoFrameCallback === 'function') {
                    // @ts-ignore
                    video.requestVideoFrameCallback(() => onFirst())
                }
            } catch {}
            setTimeout(() => settle(video.videoWidth > 0 && video.videoHeight > 0), timeoutMs)
        })
    }

    const getMediaStreamWithFallback = async (): Promise<MediaStream> => {
        const tries: MediaStreamConstraints[] = [
            { video: { facingMode: { ideal: 'environment' } } },
            { video: { facingMode: { ideal: 'user' } } },
            { video: true }
        ]
        let lastErr: unknown
        for (const constraints of tries) {
            try {
                const s = await navigator.mediaDevices.getUserMedia(constraints)
                return s
            } catch (err) {
                lastErr = err
                console.info('getUserMedia fallback failed:', constraints, err)
                continue
            }
        }
        throw lastErr
    }

    const tryAttachStream = async (mediaStream: MediaStream): Promise<boolean> => {
        if (!videoRef.current) return false
        const v = videoRef.current
        v.muted = true
        v.autoplay = true
        v.playsInline = true
        v.setAttribute('muted', 'true')
        v.setAttribute('playsinline', 'true')
        v.setAttribute('webkit-playsinline', 'true')
        // 将流附加到已挂载的视频元素
        v.srcObject = mediaStream
        try { v.load?.() } catch {}
        await ensureVideoPlays(v)
        // 等待首帧，避免 videoWidth/Height 仍为 0 的假阴性
        await waitForFirstFrame(v, 3000)
        // 小延迟等待元数据更新
        await new Promise((r) => setTimeout(r, 120))
        const ok = v.videoWidth > 0 && v.videoHeight > 0
        if (!ok) console.info('Video dimensions still zero after attach; will try next fallback if any.')
        return ok
    }

    const stopStream = (s?: MediaStream | null) => {
        if (!s) return
        try { s.getTracks().forEach((t) => t.stop()) } catch {}
    }

    const startCamera = async () => {
        try {
            // 1) 先按常规回退尝试
            let mediaStream = await getMediaStreamWithFallback()
            let attached = await tryAttachStream(mediaStream)

            // 2) 若仍无画面，按设备枚举逐一尝试
            if (!attached) {
                stopStream(mediaStream)
                const devices = await navigator.mediaDevices.enumerateDevices()
                const cams = devices.filter((d) => d.kind === 'videoinput')

                // 尝试优先选择可能的后置/高分辨率设备（依据 label 关键字，可能需要权限后才可见 label）
                const prioritized = [...cams].sort((a, b) => {
                    const al = a.label.toLowerCase()
                    const bl = b.label.toLowerCase()
                    const score = (l: string) => (l.includes('back') || l.includes('rear') || l.includes('environment') ? 1 : 0)
                    return score(bl) - score(al)
                })

                let found: MediaStream | null = null
                for (const cam of prioritized) {
                    try {
                        const s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: cam.deviceId } } })
                        const ok = await tryAttachStream(s)
                        if (ok) { found = s; break }
                        stopStream(s)
                    } catch (e) {
                        console.info('DeviceId trial failed:', cam.label || cam.deviceId, e)
                    }
                }

                if (found) {
                    mediaStream = found
                    attached = true
                } else {
                    attached = false
                }
            }

            if (!attached) throw new Error('摄像头已激活但无法获得视频帧（videoWidth/Height 为 0）。')

            setStream(mediaStream)
            setIsCameraActive(true)

            // 输出一些调试信息
            const track = mediaStream.getVideoTracks()[0]
            console.info('Using camera track:', track?.label, track?.getSettings?.())
        } catch (error) {
            console.error('Error accessing camera:', error)
        }
    }

    const captureToFile = async (): Promise<File | null> => {
        const v = videoRef.current
        if (!v || v.videoWidth === 0 || v.videoHeight === 0) return null
        const canvas = document.createElement('canvas')
        canvas.width = v.videoWidth
        canvas.height = v.videoHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) return null
        ctx.drawImage(v, 0, 0)
        const blob: Blob | null = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92))
        if (!blob) return null
        return new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' })
    }

    // Keep internal capture for optional button
    const captureImage = async () => {
        const v = videoRef.current
        if (!v) return
        const file = await captureToFile()
        if (!file) return
        const reader = new FileReader()
        reader.onloadend = () => {
            if (typeof reader.result === 'string') onImageCapture(reader.result, file)
        }
        reader.readAsDataURL(file)
    }

    useImperativeHandle(ref, () => ({
        capture: captureToFile,
        isActive: () => isCameraActive,
    }), [isCameraActive])

    const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        if (file) {
            const reader = new FileReader()
            reader.onloadend = () => {
                if (typeof reader.result === 'string') {
                    onImageCapture(reader.result, file)
                }
            }
            reader.readAsDataURL(file)
        }
    }

    return (
        <div className="space-y-4">
            <div className="relative w-full aspect-video min-h-[200px] rounded-lg overflow-hidden bg-muted">
                {/* 始终挂载 video，保证在 attach 流时有可用的 ref（尤其在 iOS Safari 等环境） */}
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                    style={{ transform: 'scaleX(-1)' }}
                />
                {/* 未激活时显示占位层 */}
                {!isCameraActive && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <p className="text-sm text-muted-foreground">
                            {t('inspection.cameraPreview')}
                        </p>
                    </div>
                )}
                {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                    </div>
                )}
            </div>
            <div className="flex gap-2 justify-center">
                {showCapture && isCameraActive && (
                    <Button onClick={captureImage} disabled={isLoading}>
                        <Camera className="mr-2 h-4 w-4" />
                        {t('inspection.capture')}
                    </Button>
                )}
                {showUpload && (
                    <Button
                        variant="outline"
                        disabled={isLoading}
                        onClick={() => {
                            const input = document.createElement('input')
                            input.type = 'file'
                            input.accept = 'image/*'
                            input.onchange = (e) => handleFileUpload(e as any)
                            input.click()
                        }}
                    >
                        <Upload className="mr-2 h-4 w-4" />
                        {t('inspection.upload')}
                    </Button>
                )}
            </div>
        </div>
    )
})
