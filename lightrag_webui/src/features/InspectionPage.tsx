import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import GlobalHeader from '@/components/layout/GlobalHeader'
import { ScrollArea } from '@/components/ui/ScrollArea'
import Input from '@/components/ui/Input'
import { toast } from 'sonner'
import { ImageIcon, MessageCircle, Send } from 'lucide-react'
import Button from '@/components/ui/Button'
import { continueSession, getSession, listSessions, getSessionImageUrl, startSession, deleteSession } from '@/api/medical'
import CameraCapture from '@/components/inspection/CameraCapture'
import type { CameraCaptureHandle } from '@/components/inspection/CameraCapture'
import { useSettingsStore } from '@/stores/settings'

export default function InspectionPage() {
    const { t } = useTranslation()
    const [loading, setLoading] = useState(false)
    const [inputText, setInputText] = useState('')
    const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
    const [messages, setMessages] = useState<any[]>([])
    const [sessions, setSessions] = useState<any[]>([])
    const [autoStart, setAutoStart] = useState(false)
    const askedRef = useRef(false)
    const fileInputRef = useRef<HTMLInputElement | null>(null)
    const cameraRef = useRef<CameraCaptureHandle | null>(null)
    const systemPrompt = useSettingsStore.use.medicalSystemPrompt()
    const bottomRef = useRef<HTMLDivElement | null>(null)

    // Auto scroll to bottom when messages or loading indicator changes
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, loading])

    // Load sessions on mount
    useEffect(() => {
        (async () => {
            try {
                const data = await listSessions('inspection')
                setSessions(data)
            } catch (e) {
                // ignore silently
            }
        })()
    }, [])

    // Restore camera permission prompt and auto-start switch
    useEffect(() => {
        const consent = localStorage.getItem('LIGHTRAG-CAMERA-CONSENT')
        if (consent === 'granted') {
            setAutoStart(true)
            return
        }
        if (!askedRef.current) {
            askedRef.current = true
            const ok = window.confirm(t('inspection.consentPrompt', { defaultValue: 'Enable camera for real-time inspection? You can change this later in browser settings.' }))
            if (ok) {
                localStorage.setItem('LIGHTRAG-CAMERA-CONSENT', 'granted')
                setAutoStart(true)
            } else {
                setAutoStart(false)
            }
        }
    }, [t])

    const refreshSessions = async () => {
        try {
            const data = await listSessions('inspection')
            setSessions(data)
        } catch (e) {}
    }

    const openSession = async (id: string) => {
        try {
            const s = await getSession('inspection', id)
            setActiveSessionId(id)
            setMessages(s.messages)
        } catch (e) {
            toast.error(t('inspection.loadSessionError'))
        }
    }

    // Unify sending with/without image. New sessions use startSession; existing use continueSession.
    const sendPrompt = async (text: string) => {
        const prompt = [systemPrompt || '', text || ''].filter(Boolean).join('\n')
        if (!prompt) return
        setLoading(true)
        try {
            if (activeSessionId) {
                const res = await continueSession('inspection', activeSessionId, prompt)
                setMessages(res.session.messages)
                await refreshSessions()
            } else {
                const res = await startSession('inspection', prompt)
                setActiveSessionId(res.session_id)
                setMessages(res.session.messages)
                await refreshSessions()
            }
        } catch (error) {
            console.error('Error sending prompt:', error)
            toast.error(t('inspection.analysisError'))
        } finally {
            setLoading(false)
        }
    }

    const sendWithImage = async (file: File, extraText?: string) => {
        const prompt = [systemPrompt || '', extraText || ''].filter(Boolean).join('\n')
        setLoading(true)
        try {
            if (activeSessionId) {
                const res = await continueSession('inspection', activeSessionId, prompt, file)
                setMessages(res.session.messages)
                await refreshSessions()
            } else {
                // Use startSession instead of legacy analyzeInspection to fix new session logic
                const res = await startSession('inspection', prompt, file)
                setActiveSessionId(res.session_id)
                setMessages(res.session.messages)
                await refreshSessions()
            }
            toast.success(t('inspection.analysisSuccess'))
        } catch (error) {
            console.error('Error analyzing image:', error)
            toast.error(t('inspection.analysisError'))
        } finally {
            setLoading(false)
        }
    }

    const handleCameraCapture = async (_imageData: string, file?: File) => {
        try {
            if (file) {
                await sendWithImage(file, inputText)
                setInputText('')
            } else {
                // Fallback: if only dataURL provided, convert to File
                const res = await fetch(_imageData)
                const blob = await res.blob()
                const f = new File([blob], `capture_${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' })
                await sendWithImage(f, inputText)
                setInputText('')
            }
        } catch {}
    }

    const handleFileIconClick = () => {
        fileInputRef.current?.click()
    }

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]
        if (f) {
            await sendWithImage(f, inputText)
            setInputText('')
            // reset input so selecting the same file again works
            e.currentTarget.value = ''
        }
    }

    const handleSend = async () => {
        const text = inputText.trim()
        const cameraActive = cameraRef.current?.isActive?.() ?? false

        // Try capture first when camera is active
        if (cameraActive) {
            let file = await cameraRef.current?.capture()
            if (!file) {
                await new Promise((r) => setTimeout(r, 200))
                file = await cameraRef.current?.capture()
            }
            if (file) {
                await sendWithImage(file, text)
                setInputText('')
                return
            }
            // If camera active but no frame yet and also no text, notify user
            if (!text) {
                toast.error(t('inspection.cameraNoFrame', { defaultValue: '暂时无法抓取画面，请稍等片刻后再试。' }))
                return
            }
            // Fall through to text-only if available
        }

        if (text) {
            await sendPrompt(text)
            setInputText('')
            return
        }

        // Neither text nor camera frame
        toast.error(t('inspection.cameraNotReady', { defaultValue: '摄像头未就绪，请先允许权限并等待左侧预览出现后再试。' }))
    }

    const handleNewSession = async () => {
        // Clear current conversation only; next Send will create a new session automatically
        setActiveSessionId(null)
        setMessages([])
        setInputText('')
        toast.success(t('inspection.sessionCleared', { defaultValue: '已清空对话，下一条消息将创建新会话。' }))
    }

    // Helper to strip system prompt from user message when displaying
    const stripSystemPrompt = (content: string): string => {
        if (!systemPrompt) return content
        if (content.startsWith(systemPrompt)) {
            const rest = content.slice(systemPrompt.length)
            return rest.replace(/^\n+/, '')
        }
        return content
    }

    const MessageView = ({ message }: { message: any }) => {
        // fetch image via protected endpoint when stored as filename
        const [imgUrl, setImgUrl] = useState<string | null>(null)
        useEffect(() => {
            let revoked: string | null = null
            let cancelled = false
            async function fetchUrl() {
                if (!message?.image_base64 && message?.image_filename && activeSessionId) {
                    try {
                        const url = await getSessionImageUrl('inspection', activeSessionId, message.image_filename)
                        if (!cancelled) {
                            setImgUrl(url)
                            revoked = url
                        }
                    } catch (e) {
                        // ignore
                    }
                } else {
                    setImgUrl(null)
                }
            }
            fetchUrl()
            return () => {
                cancelled = true
                if (revoked) URL.revokeObjectURL(revoked)
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [message?.image_base64, message?.image_filename, activeSessionId])

        return (
            <div className="flex flex-col w-full">
                <div className={`flex w-full gap-3 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div className="flex-shrink-0 h-8 w-8 rounded-full bg-primary flex items-center justify-center">
                        {message.role === 'user' ? (
                            <MessageCircle className="h-5 w-5 text-primary-foreground" />
                        ) : (
                            <ImageIcon className="h-5 w-5 text-primary-foreground" />
                        )}
                    </div>
                    <div className={`flex flex-col gap-1 max-w-[80%] ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
                        <span className="text-xs text-muted-foreground mb-1">
                            {new Date(message.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        <div className={`rounded-lg p-4 shadow-sm ${
                            message.role === 'user' 
                                ? 'bg-primary text-primary-foreground rounded-tr-none' 
                                : 'bg-muted rounded-tl-none'
                        } max-h-[320px] overflow-auto`}>
                            {(message.image_base64 || imgUrl) && (
                                <div className="mb-3">
                                    <img 
                                        src={message.image_base64 ? `data:image/jpeg;base64,${message.image_base64}` : (imgUrl || '')}
                                        alt={t('inspection.capturedImageAlt')} 
                                        className="max-w-[200px] max-h-40 object-contain rounded-md"
                                    />
                                </div>
                            )}
                            <p className="whitespace-pre-wrap break-words text-sm">{message.role === 'user' ? stripSystemPrompt(message.content) : message.content}</p>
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
                    <h1 className="text-2xl font-semibold">{t('inspection.title')}</h1>
                    <p className="text-sm text-muted-foreground">{t('inspection.description')}</p>
                </div>

                <div className="flex-1 grid grid-cols-[300px_1fr] overflow-hidden min-h-0">
                    {/* Sessions / settings panel */}
                    <aside className="border-r h-full flex flex-col min-h-0">
                        {/* Camera preview in top-left */}
                        <div className="p-3 border-b">
                            <CameraCapture ref={cameraRef} onImageCapture={handleCameraCapture} isLoading={loading} autoStart={autoStart} showUpload={false} showCapture={false} />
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
                                        const ok = window.confirm(t('common.confirmDelete', { defaultValue: '确定删除该会话及图片吗？此操作不可撤销。' }))
                                        if (!ok) return
                                        try {
                                            await deleteSession('inspection', s.id)
                                            if (activeSessionId === s.id) {
                                                setActiveSessionId(null)
                                                setMessages([])
                                            }
                                            await refreshSessions()
                                            toast.success(t('common.deleted', { defaultValue: '已删除' }))
                                        } catch (err) {
                                            toast.error(t('common.deleteFailed', { defaultValue: '删除失败' }))
                                        }
                                    }}
                                    title={t('inspection.rightClickDelete', { defaultValue: '右键删除会话' }) as string}
                                >
                                    <div className="font-medium truncate">{s.preview || t('inspection.session')}</div>
                                    <div className="text-muted-foreground">{new Date(s.updated_at).toLocaleString()}</div>
                                </button>
                            ))}
                            {sessions.length===0 && (
                                <div className="text-xs text-muted-foreground px-1">{t('inspection.noSessions')}</div>
                            )}
                        </div>
                        <div className="p-3 border-t">
                            <Button className="w-full" onClick={handleNewSession} disabled={loading}>{t('inspection.newSession')}</Button>
                        </div>
                    </aside>

                    {/* Conversation panel */}
                    <section className="h-full flex flex-col min-h-0">
                        <div className="flex-1 overflow-hidden min-h-0">
                            <ScrollArea className="h-full px-6 py-4">
                                <div className="flex flex-col space-y-8">
                                    {messages.length === 0 ? (
                                        <div className="flex items-center justify-center h-[200px]">
                                            <p className="text-sm text-muted-foreground">
                                                {t('inspection.noResults')}
                                            </p>
                                        </div>
                                    ) : (
                                        messages.map((message, idx) => (
                                            <MessageView key={idx} message={message} />
                                        ))
                                    )}
                                    {loading && (
                                        <div className="flex items-center justify-center py-6">
                                            <div className="text-center">
                                                <div className="mb-3 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                                                <p className="text-sm text-muted-foreground">
                                                    {t('inspection.analyzing')}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                    <div ref={bottomRef} />
                                </div>
                            </ScrollArea>
                        </div>

                        {/* Composer: fixed at bottom, single input full width */}
                        <div className="border-t px-4 py-3 bg-white">
                            <div className="flex items-center gap-3 mb-2">
                                <button className="p-2 rounded hover:bg-muted" onClick={handleFileIconClick} title={t('inspection.uploadImage') as string} disabled={loading}>
                                    <ImageIcon className="h-5 w-5" />
                                </button>
                                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                            </div>
                            <div className="flex items-end gap-2">
                                <Input
                                    value={inputText}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputText(e.target.value)}
                                    placeholder={t('inspection.promptPlaceholder')}
                                    disabled={loading}
                                    className="flex-1"
                                />
                                <Button onClick={handleSend} disabled={loading}>
                                    <Send className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </div>
    )
}