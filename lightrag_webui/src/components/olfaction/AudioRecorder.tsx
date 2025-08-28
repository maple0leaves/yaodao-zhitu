import React, { useEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import { useTranslation } from 'react-i18next'
import { Mic, Square } from 'lucide-react'

export type AudioRecorderHandle = {
  getBlob: () => Blob | null
  reset: () => void
}

interface Props {
  onRecordStop?: (blob: Blob) => void
  autoStart?: boolean
}

const AudioRecorder: React.FC<Props> = ({ onRecordStop, autoStart = false }) => {
  const { t } = useTranslation()
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const [recording, setRecording] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stop()
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  const start = async () => {
    if (recording) return
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    mediaStreamRef.current = stream
    const mr = new MediaRecorder(stream)
    chunksRef.current = []
    mr.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
    }
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
      const url = URL.createObjectURL(blob)
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
      onRecordStop?.(blob)
    }
    mr.start()
    mediaRecorderRef.current = mr
    setRecording(true)
  }

  const stop = () => {
    if (!recording) return
    mediaRecorderRef.current?.stop()
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
    setRecording(false)
  }

  useEffect(() => {
    if (autoStart) start().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart])

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {!recording ? (
          <Button onClick={start}>
            <Mic className="h-4 w-4 mr-2" />
            {t('olfaction.record')}
          </Button>
        ) : (
          <Button variant="destructive" onClick={stop}>
            <Square className="h-4 w-4 mr-2" />
            {t('olfaction.stop')}
          </Button>
        )}
      </div>
      <div className="h-10">
        {audioUrl ? (
          <audio src={audioUrl} controls className="w-full" />
        ) : (
          <div className="text-sm text-muted-foreground">{t('olfaction.noAudio')}</div>
        )}
      </div>
    </div>
  )
}

export default AudioRecorder
