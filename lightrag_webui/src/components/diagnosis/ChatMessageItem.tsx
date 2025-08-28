export type ChatRole = 'user' | 'assistant' | 'system'

export type ChatActionKey = 'camera' | 'mic' | 'pulse' | 'skip-camera' | 'skip-mic' | 'skip-pulse' | 'show-rx' | 'show-kg'
export interface ChatAction {
  key: ChatActionKey
  label: string
}

export interface ChatMessageItemProps {
  id: string
  role: ChatRole
  content: string
  avatarUrl?: string
  actions?: ChatAction[]
  onAction?: (key: ChatActionKey) => void
  bubble?: boolean
  showHistoryButtons?: boolean
  rxData?: {
    diagnosis: string
    herbs: { name: string; amount: string }[]
    usage?: string
  }
  kgData?: {
    literature: { title: string; source: string; year: string }[]
  }
  captureAnalyses?: {
    image?: { status: 'done' | 'skip'; url?: string; text?: string }
    audio?: { status: 'done' | 'skip'; url?: string; text?: string }
    pulse?: { status: 'done' | 'skip'; url?: string; text?: string }
  }
  prescriptionSnapshot?: {
    diagnosis: string
    herbs: { name: string; amount: string }[]
    usage?: string
    note?: string
  }
  kgSnapshot?: { literature: { title: string; source: string; year: string }[] }
  // historical view support
  onSelectHistorical?: (id: string) => void
  isHistoricalActive?: boolean
  isHistoricalAvailable?: boolean
  isLatestComprehensive?: boolean
  compact?: boolean
}

import { useState, useEffect } from 'react'

export default function ChatMessageItem({ id, role, content, avatarUrl, actions, onAction, bubble, showHistoryButtons, rxData, kgData, captureAnalyses, prescriptionSnapshot, kgSnapshot, onSelectHistorical, isHistoricalActive, isHistoricalAvailable, isLatestComprehensive, compact }: ChatMessageItemProps) {
  const isUser = role === 'user'
  const isSystem = role === 'system'

  // Prepare avatar early so it can be used for assistant-like system messages too
  const avatar = (
    <div className={`${compact ? 'h-6 w-6' : 'h-8 w-8'} shrink-0 overflow-hidden rounded-full`}>
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={isUser ? 'User' : 'Assistant'} className="h-full w-full object-cover" />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center text-xs font-semibold
            ${isUser ? 'bg-[#727000] text-white' : 'bg-neutral-300 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100'}`}
          aria-label={isUser ? 'User' : 'Assistant'}
          title={isUser ? 'User' : 'Assistant'}
        >
          {isUser ? 'U' : 'A'}
        </div>
      )}
    </div>
  )

  if (isSystem) {
    // If this system message has actions, render like an assistant chat bubble with avatar, else keep centered banner
    if ((actions && actions.length > 0) || bubble) {
      return (
        <div className={`my-1 flex w-full justify-start`}>
          <div className={`flex max-w-[90%] items-start gap-2`}>
            {avatar}
            <div>
              <div
                className={`max-w-[75ch] whitespace-pre-wrap break-words rounded-lg bg-neutral-100 ${compact ? 'px-2 py-1 text-[12px]' : 'px-3 py-2 text-sm'} text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100`}
              >
                {content}
              </div>
              {actions && actions.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {actions.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => onAction?.(a.key)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-emerald-50 dark:hover:bg-neutral-800 ${
                      a.key.startsWith('skip')
                        ? 'border border-amber-500 text-amber-700'
                        : 'border border-[#727000] text-[#727000]'
                    }`}
                  >
                    {a.key === 'camera' && (
                      <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden>
                        <path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14V10z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <rect x="3" y="7" width="12" height="10" rx="2" ry="2" fill="none" stroke="currentColor" strokeWidth="2" />
                      </svg>
                    )}
                    {a.key === 'mic' && (
                      <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden>
                        <path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M19 10v1a7 7 0 01-14 0v-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M12 19v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                    {a.key === 'pulse' && (
                      <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden>
                        <path d="M20.8 4.6a5.5 5.5 0 00-7.78 0L12 5.62l-1.02-1.02a5.5 5.5 0 00-7.78 7.78L12 21l8.8-8.62a5.5 5.5 0 000-7.78z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                    {(a.key === 'skip-camera' || a.key === 'skip-mic' || a.key === 'skip-pulse') && (
                      <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden>
                        <path d="M18 6L6 18M6 6l12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                    <span>{a.label}</span>
                  </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )
    }
  // simple banner (no actions)
    return (
      <div className="my-3 flex w-full flex-col items-center justify-center">
        <div className="max-w-[80%] whitespace-pre-wrap break-words rounded-full bg-neutral-200 px-3 py-1 text-center text-sm text-white dark:bg-neutral-700">
          {content}
        </div>
      </div>
    )
  }

  return (
    <div className={`${compact ? 'my-0.5' : 'my-1'} flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex ${compact ? 'max-w-full' : 'max-w-[90%]'} items-start ${compact ? 'gap-1.5' : 'gap-2'} ${isUser ? 'flex-row-reverse' : ''}`}>
        {avatar}
        <div>
          <div
            className={`
              max-w-[68ch] whitespace-pre-wrap break-words rounded-lg shadow-sm ${compact ? 'px-2 py-1 text-[12px] leading-snug' : 'px-3 py-2 text-sm'}
              ${isUser ? 'bg-[#727000] text-white' : 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'}
            `}
          >
            {content}
          </div>
          {/* 若使用新的五按钮切换器，隐藏旧的历史悬停按钮 */}
          {!isUser && showHistoryButtons && !captureAnalyses && !compact && (
            <div className="mt-2 flex flex-wrap gap-2">
              <HistoryHoverButton
                label="药方"
                color="sky"
                icon={
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden>
                    <path d="M5 4h14a1 1 0 011 1v14l-4-3-4 3-4-3-4 3V5a1 1 0 011-1z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                }
                onClick={() => onAction?.('show-rx')}
              >
                {rxData ? (
                  <div className="max-w-[280px] text-[11px] leading-snug">
                    <div className="mb-1 font-medium">{rxData.diagnosis || '参考处方'}</div>
                    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 pr-1">
                      {rxData.herbs.slice(0, 12).map((h, i) => (
                        <li key={i} className="flex justify-between gap-2">
                          <span className="truncate">{h.name}</span>
                          <span className="shrink-0 tabular-nums text-neutral-600 dark:text-neutral-400">{h.amount}</span>
                        </li>
                      ))}
                    </ul>
                    {rxData.usage && (
                      <div className="mt-2 line-clamp-3 rounded bg-neutral-50 p-1 text-[10px] text-neutral-500 dark:bg-neutral-700/40 dark:text-neutral-400">
                        {rxData.usage}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-[11px] text-neutral-500">暂无处方数据</div>
                )}
              </HistoryHoverButton>
              <HistoryHoverButton
                label="知识图谱"
                color="indigo"
                icon={
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden>
                    <path d="M12 2l7 4v6c0 5-3 8-7 10-4-2-7-5-7-10V6l7-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                }
                onClick={() => onAction?.('show-kg')}
              >
                {kgData ? (
                  <div className="max-w-[300px] text-[11px] leading-snug">
                    <div className="mb-1 font-medium">文献参考 (预览)</div>
                    <ul className="space-y-1 pr-1">
                      {kgData.literature.slice(0, 5).map((l, i) => (
                        <li key={i} className="truncate text-[10px] text-neutral-600 dark:text-neutral-400" title={`${l.title} · ${l.source} · ${l.year}`}>
                          {l.title} · {l.source} · {l.year}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="text-[11px] text-neutral-500">暂无图谱数据</div>
                )}
              </HistoryHoverButton>
            </div>
          )}
          {!isUser && captureAnalyses && (
            <CaptureAnalysesFiveSwitcher
              captureAnalyses={captureAnalyses}
              rxData={prescriptionSnapshot || rxData}
              kgData={kgSnapshot || kgData}
              showExpandButton={isHistoricalAvailable && !isLatestComprehensive}
              expandActive={!!isHistoricalActive && !isLatestComprehensive}
              onExpand={() => onSelectHistorical?.(id)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

interface HistoryHoverButtonProps {
  label: string
  color: 'sky' | 'indigo'
  icon: React.ReactNode
  onClick?: () => void
  children: React.ReactNode
}

function HistoryHoverButton({ label, color, icon, onClick, children }: HistoryHoverButtonProps) {
  const [open, setOpen] = useState(false)
  const colorBase =
    color === 'sky'
      ? 'border-sky-400 bg-sky-50 text-sky-600 hover:bg-sky-100 dark:border-sky-500 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20'
      : 'border-indigo-400 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:border-indigo-500 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20'
  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${colorBase}`}
      >
        {icon}
        {label}
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-20 mb-2 w-max max-w-[340px] rounded-md border border-neutral-300 bg-white p-2 shadow-lg ring-1 ring-black/5 dark:border-neutral-600 dark:bg-neutral-800">
          <div className="pointer-events-auto">{children}</div>
          <div className="absolute -bottom-1 left-4 h-2 w-2 rotate-45 border-b border-r border-neutral-300 bg-white dark:border-neutral-600 dark:bg-neutral-800" />
        </div>
      )}
    </div>
  )
}

// --- Capture Analyses Switcher ---
interface CaptureAnalysesFiveSwitcherProps {
  captureAnalyses: NonNullable<ChatMessageItemProps['captureAnalyses']>
  rxData?: ChatMessageItemProps['rxData']
  kgData?: ChatMessageItemProps['kgData']
  showExpandButton?: boolean
  expandActive?: boolean
  onExpand?: () => void
}

function CaptureAnalysesFiveSwitcher({ captureAnalyses, rxData, kgData, showExpandButton, expandActive, onExpand }: CaptureAnalysesFiveSwitcherProps) {
  type BaseMod = 'image' | 'audio' | 'pulse'
  type Key = BaseMod | 'rx' | 'kg'
  const baseMods: BaseMod[] = ['image','audio','pulse']
  const keys: Key[] = [
    ...baseMods.filter(k => !!captureAnalyses[k]),
    'rx',
    'kg'
  ]
  const [active, setActive] = useState<Key | null>(null) // 默认不展开
  // 如果当前 active 不在 keys 中（如数据变化被移除），重置为空
  useEffect(() => {
    if (active && !keys.includes(active)) {
      setActive(null)
    }
  }, [active, keys.join(',')])
  const renderIcon = (k: Key) => {
    switch (k) {
      case 'image':
        return (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" ry="2" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="9" cy="11" r="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M21 15l-5-5L5 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>)
      case 'audio':
        return (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden><path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M19 10v1a7 7 0 01-14 0v-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M12 19v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>)
      case 'pulse':
        return (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden><path d="M12 21s6-4.35 6-10a6 6 0 10-12 0c0 5.65 6 10 6 10z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>)
      case 'rx':
        return (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden><path d="M5 4h14a1 1 0 011 1v14l-4-3-4 3-4-3-4 3V5a1 1 0 011-1z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>)
      case 'kg':
        return (<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden><path d="M12 2l7 4v6c0 5-3 8-7 10-4-2-7-5-7-10V6l7-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>)
    }
  }
  const labelMap: Record<Key, string> = { image: '图片', audio: '音频', pulse: '脉搏', rx: '药方', kg: '图谱' }

  const renderContent = () => {
    if (!active) return null
    if (active === 'rx') {
      if (!rxData) return <div className="text-[10px] text-neutral-500 dark:text-neutral-400">尚未生成处方。</div>
      return (
        <div className="space-y-2">
          <div className="text-[11px] font-medium">{rxData.diagnosis || '参考处方'}</div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px]">
            {rxData.herbs.slice(0, 20).map((h, i) => (
              <li key={i} className="flex justify-between gap-2"><span className="truncate">{h.name}</span><span className="shrink-0 tabular-nums text-neutral-500 dark:text-neutral-400">{h.amount}</span></li>
            ))}
          </ul>
          {rxData.usage && <div className="rounded bg-neutral-50 p-2 text-[10px] leading-snug text-neutral-600 dark:bg-neutral-700/40 dark:text-neutral-300">{rxData.usage}</div>}
        </div>
      )
    }
    if (active === 'kg') {
      if (!kgData) return <div className="text-[10px] text-neutral-500 dark:text-neutral-400">暂无图谱摘要。</div>
      return (
        <div className="space-y-1 text-[10px]">
          <div className="text-[11px] font-medium">文献参考 (预览)</div>
          <ul className="space-y-1">
            {kgData.literature.slice(0,6).map((l,i)=>(
              <li key={i} className="truncate" title={`${l.title} · ${l.source} · ${l.year}`}>{l.title} · {l.source} · {l.year}</li>
            ))}
          </ul>
        </div>
      )
    }
    // modalities
  const item = captureAnalyses[active]
    if (!item) return <div className="text-[10px] text-neutral-500 dark:text-neutral-400">暂无数据</div>
    return (
      <div className="flex flex-col gap-2">
        {item.status === 'done' && (
          <>
            {active === 'image' && item.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.url} alt="captured" className="max-w-[180px] rounded border border-neutral-300 dark:border-neutral-700" />
            )}
            {active === 'audio' && item.url && (
              <audio src={item.url} controls className="w-52" />
            )}
            {active === 'pulse' && item.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.url} alt="pulse" className="max-w-[180px] rounded border border-neutral-300 dark:border-neutral-700" />
            )}
            {item.text && (
              <div className="whitespace-pre-wrap break-words rounded bg-neutral-50 p-2 text-[10px] text-neutral-600 dark:bg-neutral-700/40 dark:text-neutral-300">{item.text}</div>
            )}
          </>
        )}
        {item.status === 'skip' && <div className="text-[10px] text-neutral-500 dark:text-neutral-400">用户已跳过该项采集。</div>}
      </div>
    )
  }

  return (
    <div className="mt-3">
  <div className="mb-2 flex flex-wrap gap-2">
        {keys.map(k => {
          const item = (k === 'image' || k === 'audio' || k === 'pulse') ? captureAnalyses[k] : undefined
          const isActive = k === active
          return (
            <button
              key={k}
              type="button"
      onClick={() => setActive(k === active ? null : k)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors focus:outline-none ${
                isActive
                  ? 'border-[#727000] bg-[#727000]/10 text-[#494800] dark:border-[#727000] dark:bg-[#727000]/20 dark:text-[#cfcf85]'
                  : 'border-neutral-300 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-700/40 dark:text-neutral-300 dark:hover:bg-neutral-700'
              }`}
            >
              {renderIcon(k)}
              <span>{labelMap[k]}</span>
              {item && item.status === 'skip' && k !== 'rx' && k !== 'kg' && (
                <span className="rounded bg-amber-100 px-1 py-px text-[9px] font-medium text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">跳过</span>
              )}
            </button>
          )
        })}
        {showExpandButton && (
          <button
            type="button"
            onClick={onExpand}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors focus:outline-none ${
              expandActive
                ? 'border-[#727000] bg-[#727000]/10 text-[#494800] dark:border-[#727000] dark:bg-[#727000]/20 dark:text-[#cfcf85]'
                : 'border-neutral-300 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-700/40 dark:text-neutral-300 dark:hover:bg-neutral-700'
            }`}
            title={expandActive ? '正在查看该历史采集信息' : '展开查看该历史采集信息'}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden>
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {expandActive ? '已展开' : '展开'}
          </button>
        )}
      </div>
      {active && (
        <div className="rounded-md border border-neutral-200 bg-white p-2 text-[11px] leading-relaxed dark:border-neutral-600 dark:bg-neutral-800">
          <div className="mb-1 flex items-center gap-2 font-medium text-neutral-700 dark:text-neutral-200">
            {renderIcon(active)}
            <span>{labelMap[active]}{active === 'image' || active === 'audio' || active === 'pulse' ? '采集分析' : '预览'}</span>
            {(active === 'image' || active === 'audio' || active === 'pulse') && captureAnalyses[active]?.status === 'skip' && (
              <span className="rounded bg-amber-100 px-1 py-[1px] text-[10px] font-normal text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">已跳过</span>
            )}
          </div>
          {renderContent()}
        </div>
      )}
    </div>
  )
}
