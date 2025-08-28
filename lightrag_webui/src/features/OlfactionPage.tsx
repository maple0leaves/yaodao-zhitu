import { useState, useEffect, useRef } from 'react'
import GlobalHeader from '@/components/layout/GlobalHeader'
import { useTranslation } from 'react-i18next'
import { ScrollArea } from '@/components/ui/ScrollArea'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { listSessions, getSession, startSession, continueSession, deleteSession, getSessionAudioUrl } from '@/api/medical'
import { toast } from 'sonner'
import Waveform from '@/components/olfaction/Waveform'
import AudioRecorder from '@/components/olfaction/AudioRecorder'
import { Upload, Trash2, MessageCircle, Waves } from 'lucide-react'

export default function OlfactionPage() {
  const { t } = useTranslation()
  const [sessions, setSessions] = useState<any[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string|null>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob|null>(null)
  const [transcript, setTranscript] = useState('')

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const category = 'olfaction'

  const refreshSessions = async () => {
    try { setSessions(await listSessions(category)) } catch {}
  }

  useEffect(() => { refreshSessions() }, [])

  // Auto scroll to bottom when messages or loading indicator changes
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const openSession = async (id: string) => {
    try {
      const s = await getSession(category, id)
      setActiveSessionId(id)
      setMessages(s.messages)
    } catch { toast.error(t('inspection.loadSessionError')) }
  }

  const sendPrompt = async () => {
    if (!prompt.trim() && !audioBlob) return
    setLoading(true)
    try {
      if (activeSessionId) {
        const res = await continueSession(category, activeSessionId, prompt, undefined, audioBlob ? new File([audioBlob], `record_${Date.now()}.webm`, { type: (audioBlob as any).type || 'audio/webm' }) : undefined, transcript)
        setMessages(res.session.messages)
      } else {
        const res = await startSession(category, prompt, undefined, audioBlob ? new File([audioBlob], `record_${Date.now()}.webm`, { type: (audioBlob as any).type || 'audio/webm' }) : undefined, transcript)
        setActiveSessionId(res.session_id)
        setMessages(res.session.messages)
      }
      setPrompt('')
      setTranscript('')
      setAudioBlob(null)
      await refreshSessions()
    } catch { toast.error(t('inspection.analysisError')) }
    finally { setLoading(false) }
  }

  const onRecordStop = (blob: Blob) => setAudioBlob(blob)

  const handleFileIconClick = () => fileInputRef.current?.click()
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) setAudioBlob(file)
    e.currentTarget.value = ''
  }
  const clearAudio = () => setAudioBlob(null)

  const MessageView = ({ m }: { m: any }) => {
    const [audioUrl, setAudioUrl] = useState<string | null>(null)
    useEffect(() => {
      let cancelled = false
      let revoke: string | null = null
      async function load() {
        if (m?.audio_filename && activeSessionId) {
          try {
            const url = await getSessionAudioUrl(category, activeSessionId, m.audio_filename)
            if (!cancelled) {
              setAudioUrl(url)
              revoke = url
            }
          } catch {}
        } else {
          setAudioUrl(null)
        }
      }
      load()
      return () => { cancelled = true; if (revoke) URL.revokeObjectURL(revoke) }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [m?.audio_filename, activeSessionId])

    return (
      <div className={`flex flex-col w-full`}>
        <div className={`flex w-full gap-3 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
          <div className="flex-shrink-0 h-8 w-8 rounded-full bg-primary flex items-center justify-center">
            {m.role === 'user' ? (
              <MessageCircle className="h-5 w-5 text-primary-foreground" />
            ) : (
              <Waves className="h-5 w-5 text-primary-foreground" />
            )}
          </div>
          <div className={`flex flex-col gap-1 max-w-[80%] ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <span className="text-xs text-muted-foreground mb-1">
              {new Date(m.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <div className={`rounded-lg p-4 shadow-sm ${
              m.role === 'user'
                ? 'bg-primary text-primary-foreground rounded-tr-none'
                : 'bg-muted rounded-tl-none'
            } max-h-[320px] overflow-auto`}
            >
              {audioUrl && (
                <div className="mb-3">
                  <audio controls src={audioUrl} className="w-full" />
                </div>
              )}
              <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen bg-white overflow-hidden flex flex-col">
      <GlobalHeader />

      <main className="flex-1 overflow-hidden flex flex-col min-h-0">
        <div className="px-6 pt-4 pb-2 border-b">
          <h1 className="text-2xl font-semibold">{t('olfaction.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('olfaction.description')}</p>
        </div>

        <div className="flex-1 grid grid-cols-[300px_1fr] overflow-hidden min-h-0">
          {/* Left panel: recorder + sessions */}
          <aside className="border-r h-full flex flex-col min-h-0">
            <div className="p-3 border-b">
              <AudioRecorder onRecordStop={onRecordStop} />
              <p className="text-xs text-muted-foreground mt-2">{t('olfaction.guidance')}</p>
            </div>
            <div className="px-3 py-2 text-sm font-medium">{t('inspection.sessions')}</div>
            <div className="flex-1 overflow-auto px-3 pb-3 space-y-2 min-h-0">
              {sessions.map(s => (
                <button
                  key={s.id}
                  className={`group w-full text-left text-xs p-2 rounded border ${activeSessionId===s.id? 'bg-primary/10' : 'bg-muted/50'}`}
                  onClick={() => openSession(s.id)}
                  onContextMenu={async (e) => {
                    e.preventDefault()
                    const ok = window.confirm(t('common.confirmDelete', { defaultValue: '确定删除该会话吗？' }) as string)
                    if (!ok) return
                    try {
                      await deleteSession(category, s.id)
                      if (activeSessionId === s.id) { setActiveSessionId(null); setMessages([]) }
                      await refreshSessions()
                      toast.success(t('common.deleted', { defaultValue: '已删除' }))
                    } catch { toast.error(t('common.deleteFailed', { defaultValue: '删除失败' })) }
                  }}
                  title={t('inspection.rightClickDelete', { defaultValue: '右键删除会话' }) as string}
                >
                  <div className="font-medium truncate">{s.preview || t('inspection.session')}</div>
                  <div className="text-muted-foreground">{new Date(s.updated_at).toLocaleString()}</div>
                </button>
              ))}
              {!sessions.length && <div className="text-xs text-muted-foreground">{t('inspection.noSessions')}</div>}
            </div>
            <div className="p-3 border-t">
              <Button className="w-full" onClick={() => { setActiveSessionId(null); setMessages([]); setPrompt(''); setTranscript(''); setAudioBlob(null); }} disabled={loading}>{t('inspection.newSession')}</Button>
            </div>
          </aside>

          {/* Conversation */}
          <section className="h-full flex flex-col min-h-0">
            <div className="flex-1 overflow-hidden min-h-0">
              <ScrollArea className="h-full px-6 py-4">
                <div className="flex flex-col space-y-8">
                  {messages.length === 0 ? (
                    <div className="flex items-center justify-center h-[200px]">
                      <p className="text-sm text-muted-foreground">{t('inspection.noResults')}</p>
                    </div>
                  ) : (
                    messages.map((m, i) => (
                      <MessageView key={i} m={m} />
                    ))
                  )}
                  {loading && (
                    <div className="flex items-center justify-center py-6">
                      <div className="text-center">
                        <div className="mb-3 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                        <p className="text-sm text-muted-foreground">{t('inspection.analyzing')}</p>
                      </div>
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>
              </ScrollArea>
            </div>

            {/* Composer */}
            <div className="border-t px-4 py-3 bg-white">
              <div className="flex items-center gap-3 mb-2">
                <button className="p-2 rounded hover:bg-muted" onClick={handleFileIconClick} title={t('olfaction.uploadAudio') as string} disabled={loading}>
                  <Upload className="h-5 w-5" />
                </button>
                <button className="p-2 rounded hover:bg-muted" onClick={clearAudio} title={t('olfaction.clearAudio') as string} disabled={loading || !audioBlob}>
                  <Trash2 className="h-5 w-5" />
                </button>
                <span className="text-xs text-muted-foreground">{t('olfaction.hintIcons')}</span>
                <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
              </div>
              {audioBlob && (
                <div className="mb-2">
                  <Waveform audioBlob={audioBlob || null} />
                </div>
              )}
              <div className="mb-2">
                <Input value={transcript} onChange={(e)=>setTranscript(e.target.value)} placeholder={t('olfaction.transcriptPlaceholder') as string} />
              </div>
              <div className="flex items-end gap-2">
                <Input value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={t('inspection.promptPlaceholder')} disabled={loading} className="flex-1" />
                <Button onClick={sendPrompt} disabled={loading || (!prompt.trim() && !audioBlob)}>{t('retrievePanel.retrieval.send')}</Button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
