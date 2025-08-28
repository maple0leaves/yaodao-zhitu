import type { ChatMessageItemProps } from './ChatMessageItem'

export interface ConsultationProgressProps {
  messages: ChatMessageItemProps[]
  /** 点击采集类节点（图片/音频/脉搏）重置对应采集状态 */
  onResetStep?: (key: 'image' | 'audio' | 'pulse') => void
}

export default function ConsultationProgress({ messages, onResetStep }: ConsultationProgressProps) {
  const hasUser = messages.some((m) => m.role === 'user' && m.content.trim().length > 0)
  const hasImage = messages.some((m) => m.role === 'system' && m.content.includes('图片采集成功'))
  const hasAudio = messages.some((m) => m.role === 'system' && m.content.includes('音频采集完成'))
  const hasPulse = messages.some((m) => m.role === 'system' && m.content.includes('脉搏采集完成'))
  const hasAssistant = messages.some((m) => m.role === 'assistant' && m.content.trim().length > 0)
  const skipImage = messages.some((m) => m.role === 'system' && m.content.includes('已选择跳过图片采集'))
  const skipAudio = messages.some((m) => m.role === 'system' && m.content.includes('已选择跳过音频采集'))
  const skipPulse = messages.some((m) => m.role === 'system' && m.content.includes('已选择跳过脉搏采集'))
  const hasAdvice = messages.some((m) => m.role === 'system' && m.content.includes('已生成参考处方'))

  const steps = [
    { key: 'desc', label: '病情描述', state: hasUser ? 'done' : 'todo' },
    { key: 'image', label: '图片采集', state: hasImage ? 'done' : skipImage ? 'warn' : 'todo' },
    { key: 'audio', label: '音频采集', state: hasAudio ? 'done' : skipAudio ? 'warn' : 'todo' },
    { key: 'pulse', label: '脉搏采集', state: hasPulse ? 'done' : skipPulse ? 'warn' : 'todo' },
    { key: 'diag', label: '初步诊断', state: hasAssistant ? 'done' : 'todo' },
  { key: 'advice', label: '用药建议', state: hasAdvice ? 'done' : 'todo' },
  ] as const

  // Treat both 'done' and 'warn' (已跳过) as contributing to overall completion
  const completed = steps.filter((s) => s.state === 'done' || s.state === 'warn').length
  const percent = Math.round((completed / steps.length) * 100)

  return (
  <div className="z-10 border-b bg-white/90 px-3 py-2.5 backdrop-blur dark:border-neutral-700 dark:bg-neutral-900/90">
      <div className="flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {steps.map((s, idx) => {
            const isDone = s.state === 'done'
            const isWarn = s.state === 'warn'
            const isActive = !isDone && !isWarn && steps.slice(0, idx).every((p) => p.state === 'done' || p.state === 'warn')
            const isCapture = s.key === 'image' || s.key === 'audio' || s.key === 'pulse'
            // 仅 warn(跳过) 状态允许重置；已完成(done) 不可清空
            const clickable = isCapture && isWarn && !!onResetStep
            return (
              <div
                key={s.key}
                className={`flex items-center gap-1 ${clickable ? 'cursor-pointer group' : ''}`}
                onClick={() => {
                  if (clickable) onResetStep?.(s.key as 'image' | 'audio' | 'pulse')
                }}
                title={clickable ? '点击恢复为未采集状态' : s.label}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                    isDone
                      ? 'border-[#727000] bg-[#727000] text-white'
                      : isWarn
                        ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-900/20'
                        : isActive
                          ? 'border-[#727000] text-[#727000]'
                          : 'border-neutral-300 text-neutral-500 dark:border-neutral-600 dark:text-neutral-400'
                  }`}
                  aria-label={s.label}
                  role={clickable ? 'button' : undefined}
                >
                  {isDone ? (
                    <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden>
                      <path d="M20 6L9 17l-5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : isWarn ? (
                    <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden>
                      <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className={`whitespace-nowrap ${isDone ? 'text-[#6a6400]' : isWarn ? 'text-amber-600' : 'text-neutral-600 dark:text-neutral-300'} text-[11px] ${clickable ? 'group-hover:underline' : ''}`}>
                  {s.label}
                  {clickable && <span className="ml-1 text-[9px] text-amber-500 dark:text-amber-400">(清空)</span>}
                </span>
                {idx < steps.length - 1 && (
                  <span className="mx-1 h-[1px] w-4 shrink-0 bg-neutral-300 dark:bg-neutral-700" />
                )}
              </div>
            )
          })}
        </div>
        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">完成 {completed}/{steps.length}</div>
      </div>
      <div className="mt-2 h-1 w-full rounded-full bg-neutral-200 dark:bg-neutral-700">
        <div
          className="h-1 rounded-full bg-[#727000] transition-all"
          style={{ width: `${percent}%` }}
          aria-label={`进度 ${percent}%`}
        />
      </div>
    </div>
  )
}
