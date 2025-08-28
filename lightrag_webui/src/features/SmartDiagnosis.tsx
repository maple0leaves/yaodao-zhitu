import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, Activity, History } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import ChatList from '@/components/diagnosis/ChatList'
import ChatComposer from '@/components/diagnosis/ChatComposer'
import type { ChatMessageItemProps, ChatActionKey } from '@/components/diagnosis/ChatMessageItem'
import VideoPreview from '@/components/diagnosis/VideoPreview'
import AudioPreview from '@/components/diagnosis/AudioPreview'
import PulsePreview from '@/components/diagnosis/PulsePreview'
import Prescription, { type PrescriptionData } from '@/components/diagnosis/Prescription'
import KnowledgeGraphPanel from '@/components/diagnosis/KnowledgeGraphPanel'
import GraphViewer from '@/features/GraphViewer'
import { diagnosisHello, diagnosisInitCheck, fetchDiagnosisSessions, uploadDiagnosisImage, uploadDiagnosisAudio, uploadDiagnosisPulse, logDiagnosisSkip, chatDiagnosisText, type DiagnosisSessionItem, type InitCheckResponse, fetchDiagnosisLatestFull, fetchPulseDemo } from '@/api/diagnosis'
import GlobalHeader from '@/components/layout/GlobalHeader'

function buildWindHeatPrescription(): PrescriptionData {
  return {
    diagnosis: '风热感冒（科普参考）',
  date: new Date().toLocaleDateString(),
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
}

export default function SmartDiagnosis() {
  const [messages, setMessages] = useState<ChatMessageItemProps[]>([])
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [micStream, setMicStream] = useState<MediaStream | null>(null)
  const [pulseTrigger, setPulseTrigger] = useState<number | null>(null)
  const [prescription, setPrescription] = useState<PrescriptionData | null>(null)
  const [imageCaptureUrl, setImageCaptureUrl] = useState<string | null>(null)
  const [audioCaptureUrl, setAudioCaptureUrl] = useState<string | null>(null)
  const [pulseCaptureUrl, setPulseCaptureUrl] = useState<string | null>(null)
  const [historicalMode, setHistoricalMode] = useState(false)
  const [leftTab, setLeftTab] = useState<'history' | 'collect'>('collect')
  const [sessions, setSessions] = useState<DiagnosisSessionItem[] | null>(null)
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionInfo, setSessionInfo] = useState<InitCheckResponse | null>(null)
  const [imageAnalysis, setImageAnalysis] = useState<string | null>(null)
  const [audioAnalysisText, setAudioAnalysisText] = useState<string | null>(null)
  const [pulseAnalysisText, setPulseAnalysisText] = useState<string | null>(null)
  const [audioHistoricalUrl, setAudioHistoricalUrl] = useState<string | null>(null)
  const [streamingAssistantId, setStreamingAssistantId] = useState<string | null>(null)
  const [pulseDemoData, setPulseDemoData] = useState<{time:number[]; amplitude:number[]; analysis:string}|null>(null)
  const [loadedImageOp, setLoadedImageOp] = useState<'添加' | '暂空' | null>(null)
  const [loadedAudioOp, setLoadedAudioOp] = useState<'添加' | '暂空' | null>(null)
  const [loadedPulseOp, setLoadedPulseOp] = useState<'添加' | '暂空' | null>(null)
  // sequence incremented on full reset to force remount of preview components
  const [resetSeq, setResetSeq] = useState(0)
  // swap KG and Chat positions
  const [kgSwap, setKgSwap] = useState(false)
  const messagesRef = useRef(messages)
  useEffect(() => { messagesRef.current = messages }, [messages])

  // load sessions when switching tab
  useEffect(() => {
    if (leftTab === 'history') {
      setSessionsLoading(true)
      fetchDiagnosisSessions().then(r => setSessions(r.sessions)).catch(e => {
        console.error('fetch sessions failed', e)
        setSessions([])
      }).finally(() => setSessionsLoading(false))
    } else if (leftTab === 'collect') {
      // switched back to collect: fetch latest media for current session WITHOUT injecting chat messages
      const ts = sessionInfo?.session_timestamp
      if (ts) {
        fetchDiagnosisLatestFull(ts).then(res => {
          setLoadedImageOp(null); setLoadedAudioOp(null); setLoadedPulseOp(null)
          res.items.forEach(it => {
            if (it.type === '图片') {
              setLoadedImageOp(it.operation as any)
              if (it.operation === '添加' && it.media_b64 && it.media_mime?.startsWith('image/')) {
                setImageCaptureUrl(`data:${it.media_mime};base64,${it.media_b64}`)
                setImageAnalysis(it.analysis || null)
              } else if (it.operation === '暂空') {
                setImageCaptureUrl(null)
                setImageAnalysis(null)
              }
            }
            if (it.type === '音频') {
              setLoadedAudioOp(it.operation as any)
              if (it.operation === '添加') {
                setAudioAnalysisText(it.analysis || null)
                if (it.media_b64 && it.media_mime) {
                  const mm = it.media_mime.startsWith('video/webm') ? 'audio/webm' : it.media_mime
                  setAudioHistoricalUrl(`data:${mm};base64,${it.media_b64}`)
                }
              } else if (it.operation === '暂空') {
                setAudioHistoricalUrl(null)
                setAudioAnalysisText(null)
              }
            }
            if (it.type === '脉搏') {
              setLoadedPulseOp(it.operation as any)
              if (it.operation === '添加' && it.media_b64 && it.media_mime?.startsWith('image/')) {
                setPulseCaptureUrl(`data:${it.media_mime};base64,${it.media_b64}`)
                setPulseAnalysisText(it.analysis || null)
              } else if (it.operation === '暂空') {
                setPulseCaptureUrl(null)
                setPulseAnalysisText(null)
              }
            }
          })
        }).catch(e => console.error('fetch latest_full failed', e))
      }
    }
  }, [leftTab, sessionInfo?.session_timestamp])

  // init on mount
  useEffect(() => {
    (async () => {
      try {
        const initRes = await diagnosisInitCheck()
        setSessionInfo(initRes)
        try {
          localStorage.setItem('DIAGNOSIS_SESSION_TIMESTAMP', initRes.session_timestamp)
        } catch {}
  await diagnosisHello()
  // 初始不再插入“请先进行必要的数据采集后再开始问诊。”提示；
  // 若用户未采集直接提问，会由 handleSend 中的缺失检测逻辑给出更精确的指导。
      } catch (e) {
        console.error('init diagnosis failed', e)
      }
    })()
  }, [])

  const startTyping = (assistantId: string, full: string, after?: () => void) => {
    let i = 0
    const timer = setInterval(() => {
      i += 1
      const part = full.slice(0, i)
      setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: part } : m))
      if (i >= full.length) {
        clearInterval(timer)
        after?.()
      }
    }, 18)
  }

  const handleSend = async (text: string) => {
    if (!sessionInfo?.session_timestamp) {
      // session not ready yet; prevent local fallback so backend chat logging (chat_texts.json) won't be skipped
      setMessages(prev => [...prev, { id: `${Date.now()}-sys-wait`, role: 'system', content: '初始化尚未完成，请稍候再试。' }])
      return
    }
    const id = Date.now().toString()
    if (prescription) setPrescription(null)
    setMessages(prev => [...prev, { id, role: 'user', content: text }])

    // check missing modalities using state flags instead of injected system messages
    const imageHasState = !!(imageCaptureUrl || loadedImageOp || messages.some(m => m.role==='system' && (m.content.includes('图片采集成功') || m.content.includes('已选择跳过图片采集'))))
    const audioHasState = !!(audioCaptureUrl || audioHistoricalUrl || loadedAudioOp || messages.some(m => m.role==='system' && (m.content.includes('音频采集完成') || m.content.includes('已选择跳过音频采集'))))
    const pulseHasState = !!(pulseCaptureUrl || loadedPulseOp || messages.some(m => m.role==='system' && (m.content.includes('脉搏采集完成') || m.content.includes('已选择跳过脉搏采集'))))
    const needs: { key: 'camera' | 'mic' | 'pulse'; label: string }[] = []
    if (!imageHasState) needs.push({ key: 'camera', label: '采集图片' })
    if (!audioHasState) needs.push({ key: 'mic', label: '采集音频' })
    if (!pulseHasState) needs.push({ key: 'pulse', label: '采集脉搏' })
    if (needs.length > 0) {
      const skips = needs.map(n => ({ key: (n.key === 'camera' ? 'skip-camera' : n.key === 'mic' ? 'skip-mic' : 'skip-pulse') as ChatActionKey, label: `暂不${n.label.slice(2)}` }))
      const sysId = id + '-need'
      const guide = '为了更准确地给出初步判断，建议先补充以下数据：\n· 如果方便：请进行相应采集；\n· 如果不方便：可选择暂不采集，后续仍可继续问诊。'
      setMessages(prev => [...prev, { id: sysId, role: 'system', content: '', bubble: true }])
      let i2 = 0
      const timer = setInterval(() => {
        i2 += 1
        const part = guide.slice(0, i2)
        setMessages(prev => prev.map(m => m.id === sysId ? { ...m, content: part } : m))
        if (i2 >= guide.length) {
          clearInterval(timer)
          setMessages(prev => prev.map(m => m.id === sysId ? { ...m, actions: [...needs, ...skips] } : m))
        }
      }, 16)
      return
    }

    const assistantId = id + '-a'
    setStreamingAssistantId(assistantId)
    setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: '' }])
    try {
      const sessionTs = sessionInfo.session_timestamp
      const resp = await chatDiagnosisText(sessionTs, text)
      const full = resp.assistant_text
      const combined = resp.combined
      const after = () => {
        if (combined) {
          // use backend prescription if present
          if (resp.prescription) setPrescription(resp.prescription)
          else setPrescription(buildWindHeatPrescription())
          setMessages(prev => [...prev, { id: `${Date.now()}-sys-rx`, role: 'system', content: '已生成参考处方' }])
          // Attach backend-returned capture analyses (imageAnalysis / audioAnalysisText / pulseAnalysisText)
          const finalImageUrl = imageCaptureUrl
          const finalAudioUrl = audioCaptureUrl || audioHistoricalUrl
          const finalPulseUrl = pulseCaptureUrl
          setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, captureAnalyses: {
            image: { status: finalImageUrl ? 'done' : 'skip', url: finalImageUrl || undefined, text: finalImageUrl ? (imageAnalysis || undefined) : undefined },
            audio: { status: finalAudioUrl ? 'done' : 'skip', url: finalAudioUrl || undefined, text: finalAudioUrl ? (audioAnalysisText || undefined) : undefined },
            pulse: { status: finalPulseUrl ? 'done' : 'skip', url: finalPulseUrl || undefined, text: finalPulseUrl ? (pulseAnalysisText || undefined) : undefined },
          }} : m))
        }
        // typing finished
        setStreamingAssistantId(prev => (prev === assistantId ? null : prev))
      }
      startTyping(assistantId, full, after)
    } catch (e) {
      console.error('chat backend failed', e)
      setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: '后端聊天出错，请稍后重试。' } : m))
    }
  }

  const handleAction = async (key: ChatActionKey) => {
    if (key === 'camera') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        setCameraStream(prev => { prev?.getTracks().forEach(t => t.stop()); return stream })
      } catch (e) { console.error('Failed to open camera:', e) }
    }
    if (key === 'mic') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
        setMicStream(prev => { prev?.getTracks().forEach(t => t.stop()); return stream })
      } catch (e) { console.error('Failed to open microphone:', e) }
    }
    if (key === 'pulse') {
        // 立即启动动画：先重置，再立刻触发，然后异步加载后端 demo 数据
        setPulseCaptureUrl(null)
        setPulseAnalysisText(null)
        setPulseDemoData(null)
        const now = Date.now()
        setPulseTrigger(now)
        fetchPulseDemo({ downsample: 2 })
          .then(d => {
            setPulseDemoData(d)
            // 不再重新赋值 trigger，避免闪烁；若需要重新播放可根据需要再调用
          })
          .catch(e => console.error('pulse demo fetch failed', e))
      return
    }
    if (key === 'skip-camera') {
      setLoadedImageOp('暂空')
      setMessages(prev => [...prev, { id: `${Date.now()}-sys-skip`, role: 'system', content: '已选择跳过图片采集' }])
      sessionInfo?.session_timestamp && logDiagnosisSkip(sessionInfo.session_timestamp, 'image').catch(e => console.error('log skip image failed', e))
    }
    if (key === 'skip-mic') {
      setLoadedAudioOp('暂空')
      setMessages(prev => [...prev, { id: `${Date.now()}-sys-skip`, role: 'system', content: '已选择跳过音频采集' }])
      sessionInfo?.session_timestamp && logDiagnosisSkip(sessionInfo.session_timestamp, 'audio').catch(e => console.error('log skip audio failed', e))
    }
    if (key === 'skip-pulse') {
      setLoadedPulseOp('暂空')
      setMessages(prev => [...prev, { id: `${Date.now()}-sys-skip`, role: 'system', content: '已选择跳过脉搏采集' }])
      sessionInfo?.session_timestamp && logDiagnosisSkip(sessionInfo.session_timestamp, 'pulse').catch(e => console.error('log skip pulse failed', e))
    }
    if (key === 'show-rx') {
      if (!prescription) setPrescription(buildWindHeatPrescription())
      document.querySelector('[data-panel="rx"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
    if (key === 'show-kg') {
      if (!prescription) setPrescription(buildWindHeatPrescription())
      document.querySelector('[data-panel="kg"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }

  // Full reset: clear UI state, start a brand new backend session
  const handleFullReset = async () => {
    try {
      // stop media tracks
      cameraStream?.getTracks().forEach(t => t.stop())
      micStream?.getTracks().forEach(t => t.stop())
    } catch {}
    // clear all state
    setCameraStream(null)
    setMicStream(null)
    setPulseTrigger(null)
    setImageCaptureUrl(null)
    setAudioCaptureUrl(null)
    setAudioHistoricalUrl(null)
    setPulseCaptureUrl(null)
    setPulseDemoData(null)
    setImageAnalysis(null)
    setAudioAnalysisText(null)
    setPulseAnalysisText(null)
    setLoadedImageOp(null)
    setLoadedAudioOp(null)
    setLoadedPulseOp(null)
    setPrescription(null)
    setStreamingAssistantId(null)
    setMessages([])
  setLeftTab('collect')
  setHistoricalMode(false)
  // bump reset sequence so child preview components remount and clear internal state
  setResetSeq((s) => s + 1)
    // create new session
    try {
      const initRes = await diagnosisInitCheck()
      setSessionInfo(initRes)
      try { localStorage.setItem('DIAGNOSIS_SESSION_TIMESTAMP', initRes.session_timestamp) } catch {}
  // 重置后同样不再自动插入初始采集提示。
    } catch (e) {
      console.error('reset init_check failed', e)
      // fallback message
      setMessages([{ id: `${Date.now()}-sys-init-fail`, role: 'system', content: '新会话初始化失败，请刷新或稍后重试。' }])
    }
  }

  const handleResetStep = (key: 'image' | 'audio' | 'pulse') => {
    const isWarn = messages.some(m => m.role === 'system' && (
      (key === 'image' && m.content.includes('已选择跳过图片采集')) ||
      (key === 'audio' && m.content.includes('已选择跳过音频采集')) ||
      (key === 'pulse' && m.content.includes('已选择跳过脉搏采集'))
    ))
    if (!isWarn) return
    setMessages(prev => prev.filter(m => {
      if (m.role !== 'system') return true
      if (key === 'image' && m.content.includes('已选择跳过图片采集')) return false
      if (key === 'audio' && m.content.includes('已选择跳过音频采集')) return false
      if (key === 'pulse' && m.content.includes('已选择跳过脉搏采集')) return false
      if (m.content.includes('已生成参考处方')) return false
      return true
    }))
    if (key === 'image') { setCameraStream(null); setImageCaptureUrl(null); setLoadedImageOp(null); setImageAnalysis(null) }
    if (key === 'audio') { setMicStream(null); setAudioCaptureUrl(null); setAudioHistoricalUrl(null); setLoadedAudioOp(null); setAudioAnalysisText(null) }
    if (key === 'pulse') { setPulseTrigger(null); setPulseCaptureUrl(null); setLoadedPulseOp(null); setPulseDemoData(null); setPulseAnalysisText(null) }
    if (prescription) setPrescription(null)
  }

  return (
  <div className="h-screen w-screen flex flex-col overflow-hidden">
      <GlobalHeader />
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="grid flex-1 grid-cols-10 gap-0 p-0 overflow-hidden relative">
          {/* vertical separators */}
          <div className="pointer-events-none absolute top-3 bottom-3 left-[30%] w-px bg-amber-200 dark:bg-stone-700 md:top-4 md:bottom-4" />
          <div className="pointer-events-none absolute top-3 bottom-3 left-[80%] w-px bg-amber-200 dark:bg-stone-700 md:top-4 md:bottom-4" />
        {/* Left: navigation + content */}
  <Card className="col-span-10 md:col-span-3 flex h-full flex-col overflow-hidden border-0 rounded-none shadow-none px-4">
          <div className="flex items-center gap-3 border-b px-4 py-2.5 text-sm">
            <button
              onClick={() => setLeftTab('collect')}
              className={(leftTab==='collect' ? 'text-[#727000] font-medium ' : 'text-neutral-500 hover:text-neutral-700 ') + 'transition-colors inline-flex items-center gap-1.5'}
            >
              <Activity className="h-4 w-4" />
              <span>数据采集</span>
            </button>
            <button
              onClick={() => setLeftTab('history')}
              className={(leftTab==='history' ? 'text-[#727000] font-medium ' : 'text-neutral-500 hover:text-neutral-700 ') + 'transition-colors inline-flex items-center gap-1.5'}
            >
              <History className="h-4 w-4" />
              <span>历史会诊</span>
            </button>
          </div>
          <div className="flex-1 min-h-0 -mx-4 px-2 md:px-3">
            {leftTab === 'collect' ? (
              <div className="h-full min-h-0 flex flex-col gap-3 p-3 overflow-hidden">
                <div className="flex-1 min-h-0 rounded-md border p-2 flex flex-col overflow-hidden transition-shadow hover:shadow-md">
                  <div className="flex-1 min-h-0 overflow-hidden">
                    <VideoPreview
                    key={`vid-${resetSeq}`}
                    stream={cameraStream}
                    skipped={messages.some(m => m.role==='system' && m.content.includes('已选择跳过图片采集'))}
                    initialImageUrl={imageCaptureUrl}
                    analysis={imageAnalysis}
                    onAfterCapture={async (url) => {
                      setCameraStream(null)
                      setImageCaptureUrl(url)
                      setImageAnalysis(null)
                      setLoadedImageOp('添加')
                      setMessages(prev => [...prev, { id: `${Date.now()}-img-ok`, role: 'system', content: `图片采集成功 · ${new Date().toLocaleString()}` }])
                      if (sessionInfo?.session_timestamp) {
                        try {
                          const blob = await (await fetch(url)).blob()
                          const resp = await uploadDiagnosisImage(sessionInfo.session_timestamp, blob)
                          console.log('[diagnosis][image] upload response', resp)
                          if (resp.analysis) setImageAnalysis(resp.analysis)
                        } catch (e) { console.error('upload image failed', e) }
                      }
                    }}
                    onRequestStart={async () => {
                      try {
                        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
                        setCameraStream(prev => { prev?.getTracks().forEach(t=>t.stop()); return s })
                      } catch (e) { console.error('Failed to open camera:', e) }
                    }}
                    />
                  </div>
                </div>
                <div className="flex-1 min-h-0 rounded-md border p-2 flex flex-col overflow-hidden transition-shadow hover:shadow-md">
                  <div className="flex-1 min-h-0 overflow-hidden">
                    <AudioPreview
                    key={`aud-${resetSeq}`}
                    stream={micStream}
                    skipped={messages.some(m => m.role==='system' && m.content.includes('已选择跳过音频采集'))}
                    initialAudioNotice={!!audioAnalysisText}
                    analysis={audioAnalysisText}
                    initialAudioUrl={audioHistoricalUrl}
                    onRequestStart={async () => {
                      try {
                        const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
                        setMicStream(prev => { prev?.getTracks().forEach(t=>t.stop()); return s })
                      } catch (e) { console.error('Failed to open microphone:', e) }
                    }}
                    onAfterCapture={async (url) => {
                      setMicStream(null)
                      setAudioCaptureUrl(url)
                      setAudioHistoricalUrl(null)
                      setAudioAnalysisText(null)
                      setLoadedAudioOp('添加')
                      setMessages(prev => [...prev, { id: `${Date.now()}-aud-ok`, role: 'system', content: `音频采集完成 · ${new Date().toLocaleString()}` }])
                      if (sessionInfo?.session_timestamp) {
                        try {
                          const blob = await (await fetch(url)).blob()
                          const resp = await uploadDiagnosisAudio(sessionInfo.session_timestamp, blob)
                          console.log('[diagnosis][audio] upload response', resp)
                          if (resp.analysis) setAudioAnalysisText(resp.analysis)
                        } catch (e) { console.error('upload audio failed', e) }
                      }
                    }}
                    />
                  </div>
                </div>
                <div className="flex-1 min-h-0 rounded-md border p-2 flex flex-col overflow-hidden transition-shadow hover:shadow-md">
                  <div className="flex-1 min-h-0 overflow-hidden">
                    <PulsePreview
                    key={`pulse-${resetSeq}`}
                    trigger={pulseTrigger}
                    skipped={messages.some(m => m.role==='system' && m.content.includes('已选择跳过脉搏采集'))}
                    initialImageUrl={pulseCaptureUrl}
                    analysis={pulseAnalysisText}
                    demoSeries={pulseDemoData}
                    onRequestStart={() => {
                      // 同 handleAction 脉搏逻辑：立即开始，异步填充
                      setPulseCaptureUrl(null)
                      setPulseAnalysisText(null)
                      setPulseDemoData(null)
                      const now = Date.now()
                      setPulseTrigger(now)
                      fetchPulseDemo({ downsample: 2 })
                        .then(d => setPulseDemoData(d))
                        .catch(e => console.error('pulse demo fetch failed', e))
                    }}
                    onAfterCapture={async (url) => {
                      setPulseTrigger(null)
                      setPulseCaptureUrl(url)
                      setPulseAnalysisText(null)
                      setPulseDemoData(null)
                      setLoadedPulseOp('添加')
                      setMessages(prev => [...prev, { id: `${Date.now()}-pulse-ok`, role: 'system', content: `脉搏采集完成 · ${new Date().toLocaleString()}` }])
                      if (sessionInfo?.session_timestamp) {
                        try {
                          const blob = await (await fetch(url)).blob()
                          const resp = await uploadDiagnosisPulse(sessionInfo.session_timestamp, blob)
                          console.log('[diagnosis][pulse] upload response', resp)
                          if (resp.analysis) setPulseAnalysisText(resp.analysis)
                        } catch (e) { console.error('upload pulse failed', e) }
                      }
                    }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full overflow-auto p-3">
                {sessionsLoading && <div className="flex h-full items-center justify-center text-xs text-neutral-400">加载中...</div>}
                {!sessionsLoading && sessions && sessions.length === 0 && <div className="flex h-full items-center justify-center rounded-md border border-dashed text-xs text-neutral-400 dark:border-neutral-700">暂无历史会诊记录</div>}
                {!sessionsLoading && sessions && sessions.length>0 && (
                  <ul className="space-y-2 text-sm">
                    {sessions.map((s, idx) => {
                      const d = new Date(s.timestamp)
                      const label = `会诊记录 ${idx+1}（创建时间：${d.toLocaleString()}）`
                      return <li key={s.id} className="cursor-pointer rounded-md border p-2 hover:bg-neutral-50 dark:hover:bg-neutral-800">{label}</li>
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </Card>

  {/* Middle */}
  <Card className="col-span-10 md:col-span-5 h-full overflow-hidden border-0 rounded-none shadow-none">
          <div className="grid h-full grid-rows-[17fr_3fr] gap-3 p-3">
            <div className="min-h-0 overflow-hidden rounded-md border relative">
              {/* Chat panel */}
              <div
                className={
                  'absolute inset-0 flex flex-col transition-all duration-500 ease-out ' +
                  (kgSwap ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100')
                }
              >
                <ChatList
                  messages={messages}
                  onHistoricalModeChange={a => setHistoricalMode(a)}
                  onAction={handleAction}
                  onResetStep={handleResetStep}
                  streamingAssistantId={streamingAssistantId}
                />
              </div>
              {/* Knowledge Graph expanded view (use full GraphViewer) */}
              <div
                className={
                  'absolute inset-0 flex flex-col transition-all duration-500 ease-out ' +
                  (kgSwap ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none')
                }
              >
                <div className="flex-1 min-h-0 overflow-hidden">
                  {prescription ? (
                    <GraphViewer />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-neutral-400">综合诊断生成后将展示知识图谱与参考文献</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setKgSwap(false)}
                  className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-md border bg-white/80 text-neutral-600 shadow hover:bg-white dark:bg-neutral-800/80 dark:text-neutral-300"
                  aria-label="还原"
                >
                  <Minimize2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="rounded-md border">
              <ChatComposer
                disabled={historicalMode}
                onOpenCamera={() => handleAction('camera')}
                onOpenMic={() => handleAction('mic')}
                onOpenPulse={() => handleAction('pulse')}
                onReset={handleFullReset}
                onSend={handleSend}
              />
            </div>
          </div>
        </Card>

        {/* Right */}
  <Card className="col-span-10 md:col-span-2 h-full overflow-hidden border-0 rounded-none shadow-none">
          <div className="grid h-full min-h-0 grid-rows-2 gap-3 p-3">
            <div className="h-full min-h-0 rounded-md" data-panel="rx">
              {prescription ? <Prescription data={prescription} /> : <div className="flex h-full items-center justify-center text-xs text-neutral-400">综合诊断生成后将展示参考处方</div>}
            </div>
            <div className="h-full min-h-0 rounded-md relative" data-panel="kg">
              {/* Compact Chat when swapped */}
              <div
                className={
                  'absolute inset-0 flex flex-col transition-all duration-500 ease-out ' +
                  (kgSwap ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none')
                }
              >
                <ChatList
                  messages={messages}
                  onHistoricalModeChange={a => setHistoricalMode(a)}
                  onAction={handleAction}
                  onResetStep={handleResetStep}
                  streamingAssistantId={streamingAssistantId}
                  compact
                />
              </div>
              {/* KG default (when not swapped) */}
              <div
                className={
                  'absolute inset-0 flex flex-col transition-all duration-500 ease-out ' +
                  (kgSwap ? 'opacity-0 -translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0')
                }
              >
                {prescription ? (
                  <KnowledgeGraphPanel />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-neutral-400">综合诊断生成后将展示知识图谱与参考文献</div>
                )}
                <button
                  type="button"
                  onClick={() => setKgSwap(true)}
                  className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-md border bg-white/80 text-neutral-600 shadow hover:bg-white dark:bg-neutral-800/80 dark:text-neutral-300"
                  aria-label="放大"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </Card>
        </div>
      </main>
    </div>
  )
}
