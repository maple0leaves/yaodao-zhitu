import React, { useEffect, useRef } from 'react'

interface Props {
  audioBlob?: Blob | null
}

const Waveform: React.FC<Props> = ({ audioBlob }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const draw = async () => {
      if (!audioBlob || !canvasRef.current) return
      const arrayBuffer = await audioBlob.arrayBuffer()
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)()
      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer)
      const channelData = audioBuffer.getChannelData(0)

      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')!
      const { width, height } = canvas
      ctx.clearRect(0, 0, width, height)

      ctx.fillStyle = '#f4f4f5'
      ctx.fillRect(0, 0, width, height)
      ctx.strokeStyle = '#0f172a'
      ctx.lineWidth = 1
      ctx.beginPath()

      const step = Math.ceil(channelData.length / width)
      const amp = height / 2
      for (let i = 0; i < width; i++) {
        let min = 1.0
        let max = -1.0
        for (let j = 0; j < step; j++) {
          const datum = channelData[i * step + j] || 0
          if (datum < min) min = datum
          if (datum > max) max = datum
        }
        ctx.moveTo(i, (1 + min) * amp)
        ctx.lineTo(i, (1 + max) * amp)
      }

      ctx.stroke()
    }

    draw()
  }, [audioBlob])

  return <canvas ref={canvasRef} width={520} height={96} className="w-full rounded bg-muted" />
}

export default Waveform
