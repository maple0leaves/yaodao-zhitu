import { useState } from 'react'

export interface ChatComposerProps {
  disabled?: boolean
  onSend: (text: string) => void
  onReset?: () => void
  onOpenCamera?: () => void
  onOpenMic?: () => void
  onOpenPulse?: () => void
}

export default function ChatComposer({ disabled, onSend, onReset, onOpenCamera, onOpenMic, onOpenPulse }: ChatComposerProps) {
  const [value, setValue] = useState('')

  const handleSend = () => {
    const text = value.trim()
    if (!text) return
    onSend(text)
    setValue('')
  }

  const onKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSend()
    }
  }

  return (
  <div className="w-full p-3">
      {/* Toolbar icons row */}
    <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          aria-label="开启摄像头"
          title="开启摄像头"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-transparent text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200/60 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:active:bg-neutral-700/60"
          onClick={() => onOpenCamera?.()}
        >
          {/* Camera icon */}
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
            <path d="M9 7l2-2h2l2 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="13" r="3" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="采集脉搏"
          title="采集脉搏"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-transparent text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200/60 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:active:bg-neutral-700/60"
          onClick={() => onOpenPulse?.()}
        >
          {/* Heartbeat icon */}
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
            <path d="M20.8 4.6a5.5 5.5 0 00-7.78 0L12 5.62l-1.02-1.02a5.5 5.5 0 00-7.78 7.78L12 21l8.8-8.62a5.5 5.5 0 000-7.78z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="开始录音"
          title="开始录音"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-transparent text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200/60 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:active:bg-neutral-700/60"
          onClick={() => onOpenMic?.()}
        >
          {/* Mic icon */}
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
            <path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M19 10v1a7 7 0 01-14 0v-1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 19v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="重置聊天"
          title="重置聊天"
      className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-transparent text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200/60 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:active:bg-neutral-700/60"
          onClick={() => {
            onReset?.()
          }}
        >
          {/* Inline reset icon (rotate arrow) */}
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M21 3v6h-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <div className="relative">
        <input
          type="text"
          className="h-[44px] w-full rounded-md border border-neutral-300 bg-white px-2 pr-12 text-sm outline-none focus:ring-2 focus:ring-[#a79c00] dark:border-neutral-700 dark:bg-neutral-900"
          placeholder="输入消息，回车发送"
          disabled={disabled}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          aria-label="发送"
          className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#727000] text-white shadow hover:bg-[#5d5a00] active:bg-[#4e4b00] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={disabled || !value.trim()}
          onClick={handleSend}
          title="发送"
        >
          {/* Inline paper plane icon */}
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4">
            <path d="M22 2L11 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 2L15 22L11 13L2 9L22 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  )
}
