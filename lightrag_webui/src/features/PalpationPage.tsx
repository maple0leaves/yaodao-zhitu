import { useEffect, useState } from 'react'
import GlobalHeader from '@/components/layout/GlobalHeader'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/Card'
import { ScrollArea } from '@/components/ui/ScrollArea'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { listSessions, getSession, startSession, continueSession } from '@/api/medical'
import { toast } from 'sonner'

export default function PalpationPage() {
  const { t } = useTranslation()
  const [sessions, setSessions] = useState<any[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string|null>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const category = 'palpation'

  const refreshSessions = async () => { try { setSessions(await listSessions(category)) } catch {} }
  useEffect(() => { refreshSessions() }, [])

  const openSession = async (id: string) => {
    try { const s = await getSession(category, id); setActiveSessionId(id); setMessages(s.messages) } catch { toast.error(t('inspection.loadSessionError')) }
  }

  const sendPrompt = async () => {
    if (!prompt.trim()) return
    setLoading(true)
    try {
      if (activeSessionId) {
        const res = await continueSession(category, activeSessionId, prompt)
        setMessages(res.session.messages)
      } else {
        const res = await startSession(category, prompt)
        setActiveSessionId(res.session_id)
        setMessages(res.session.messages)
      }
      setPrompt('')
      await refreshSessions()
    } catch { toast.error(t('inspection.analysisError')) } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen w-screen bg-white flex flex-col">
      <GlobalHeader />
      <main className="container mx-auto py-6 px-4 flex-1">
        <Card>
          <CardHeader>
            <CardTitle>{t('palpation.title')}</CardTitle>
            <CardDescription>{t('palpation.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-[1fr_260px]">
              <div>
                <ScrollArea className="h-[520px] px-4">
                  <div className="space-y-4">
                    {messages.map((m, i) => (
                      <div key={i} className={`p-3 rounded ${m.role==='user'?'bg-primary/10':'bg-muted'}`}>
                        <div className="text-xs text-muted-foreground mb-1">{new Date(m.timestamp).toLocaleString()}</div>
                        <div className="whitespace-pre-wrap text-sm">{m.content}</div>
                      </div>
                    ))}
                    {!messages.length && <div className="text-sm text-muted-foreground">{t('inspection.noResults')}</div>}
                  </div>
                </ScrollArea>
              </div>
              <div className="space-y-2 max-h-[520px] overflow-auto pr-2">
                <div className="text-sm font-medium">{t('inspection.sessions')}</div>
                {sessions.map(s => (
                  <button key={s.id} className={`w-full text-left text-xs p-2 rounded border ${activeSessionId===s.id? 'bg-primary/10' : 'bg-muted/50'}`} onClick={() => openSession(s.id)}>
                    <div className="font-medium truncate">{s.preview || t('inspection.session')}</div>
                    <div className="text-muted-foreground">{new Date(s.updated_at).toLocaleString()}</div>
                  </button>
                ))}
                {!sessions.length && <div className="text-xs text-muted-foreground">{t('inspection.noSessions')}</div>}
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <div className="flex w-full gap-2">
              <Input value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={t('inspection.promptPlaceholder')} disabled={loading} />
              <Button onClick={sendPrompt} disabled={loading || !prompt.trim()}>{t('retrievePanel.retrieval.send')}</Button>
              {activeSessionId && <Button variant="secondary" onClick={()=>{setActiveSessionId(null); setMessages([])}}>{t('inspection.newSession')}</Button>}
            </div>
          </CardFooter>
        </Card>
      </main>
    </div>
  )
}
