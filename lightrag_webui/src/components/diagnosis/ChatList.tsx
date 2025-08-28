import { useEffect, useRef, useState } from 'react'
import ChatMessageItem, { ChatMessageItemProps, ChatActionKey } from './ChatMessageItem'
import ConsultationProgress from './ConsultationProgress'

export interface ChatListProps {
  messages: ChatMessageItemProps[]
  onAction?: (key: ChatActionKey) => void
  onResetStep?: (key: 'image' | 'audio' | 'pulse') => void
  onHistoricalModeChange?: (active: boolean) => void
  streamingAssistantId?: string | null
  compact?: boolean
}

export default function ChatList({ messages, onAction, onResetStep, onHistoricalModeChange, streamingAssistantId, compact }: ChatListProps) {
  const endRef = useRef<HTMLDivElement>(null)
  const [historicalId, setHistoricalId] = useState<string | null>(null)

  const comprehensiveIds = messages
    .filter(m => m.role === 'assistant' && (m as any).captureAnalyses)
    .map(m => m.id)
  const latestComprehensiveId = comprehensiveIds[comprehensiveIds.length - 1]

  const enterHistorical = (id: string) => {
    if (id === latestComprehensiveId) {
      setHistoricalId(null)
      onHistoricalModeChange?.(false)
    } else {
      setHistoricalId(id)
      onHistoricalModeChange?.(true)
    }
  }
  const exitHistorical = () => {
    setHistoricalId(null)
    onHistoricalModeChange?.(false)
  }

  useEffect(() => {
    if (!historicalId) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, historicalId])

  return (
    <div className={`h-full w-full flex flex-col ${compact ? 'text-[12px] leading-snug' : ''}`}>
      {/* 状态栏区域（无边框） */}
      <div className={`${compact ? 'px-2 py-2' : 'px-3 py-2.5'} shrink-0`}> 
        <ConsultationProgress messages={messages} onResetStep={onResetStep} />
      </div>
      {/* 聊天气泡列表区域（独立 div，无边框，可滚动） */}
      <div className={`flex-1 min-h-0 overflow-y-auto scrollbar-none ${compact ? 'px-2 pb-2' : 'px-3 pb-3'}`}>
        {messages.map((m) => {
          const showHistoryButtons = m.role === 'assistant' && m.content.startsWith('风热感冒·综合问诊参考') && m.id !== streamingAssistantId
          const rxData = showHistoryButtons
            ? {
                diagnosis: '风热感冒（科普参考）',
                herbs: [
                  { name: '银花', amount: '10g' },
                  { name: '连翘', amount: '10g' },
                  { name: '薄荷（后下）', amount: '6g' },
                  { name: '牛蒡子', amount: '10g' },
                  { name: '荆芥', amount: '6g' },
                  { name: '淡豆豉', amount: '10g' },
                  { name: '桔梗', amount: '6g' },
                  { name: '甘草', amount: '3g' },
                  { name: '芦根', amount: '15g' },
                  { name: '薄荷脑（代）', amount: '适量' },
                ],
                usage: '水煎服，日一剂，早晚分服。发热明显加桑叶、菊花；咽痛重加山豆根、玄参。'
              }
            : undefined
          const kgData = showHistoryButtons
            ? {
                literature: [
                  { title: '银翘解毒在风热感冒中的应用观察', source: '中医杂志', year: '2019' },
                  { title: '辛凉解表法治疗外感风热证的循证概述', source: '中医药导报', year: '2021' },
                  { title: '薄荷在上呼吸道感染中的应用与安全性', source: '中国实验方剂学杂志', year: '2020' },
                ],
              }
            : undefined
          const isHistoricalMode = !!historicalId
          const isAfterHistorical = isHistoricalMode && historicalId !== null && messages.findIndex(mm => mm.id === m.id) > messages.findIndex(mm => mm.id === historicalId)
          const dim = isAfterHistorical ? 'opacity-40 pointer-events-none' : ''
          const isHistoricalActive = m.id === historicalId
          const isLatestComprehensive = m.id === latestComprehensiveId
          const isHistoricalAvailable = !!(m as any).captureAnalyses
          return (
            <div key={m.id} className={dim}>
              <ChatMessageItem
                {...m}
                compact={compact}
                showHistoryButtons={showHistoryButtons}
                rxData={rxData}
                kgData={kgData}
                captureAnalyses={(m as any).captureAnalyses}
                onAction={onAction}
                onSelectHistorical={enterHistorical}
                isHistoricalActive={isHistoricalActive}
                isHistoricalAvailable={isHistoricalAvailable}
                isLatestComprehensive={isLatestComprehensive}
              />
            </div>
          )
        })}
        {historicalId && historicalId !== latestComprehensiveId && (
          <div className="sticky bottom-2 right-2 mt-4 flex justify-end">
            <button
              type="button"
              onClick={exitHistorical}
              className="inline-flex items-center gap-1 rounded-md border border-dashed border-emerald-500 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 shadow-sm hover:bg-emerald-100 dark:border-emerald-400 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden>
                <path d="M3 12h18M12 3l9 9-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              返回最新采集信息
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  )
}
