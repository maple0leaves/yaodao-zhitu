import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import GlobalHeader from '@/components/layout/GlobalHeader'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Checkbox from '@/components/ui/Checkbox'
import Button from '@/components/ui/Button'
import { getModelSettings, updateModelSettings } from '@/api/medical'
import { toast } from 'sonner'
import { useSettingsStore } from '@/stores/settings'

export default function ModelSettingsPage() {
  const { t } = useTranslation()
  const [model, setModel] = useState('llava:latest')
  const [host, setHost] = useState('http://localhost:11434')
  const [stream, setStream] = useState(false)
  const [enableAudioEnrich, setEnableAudioEnrich] = useState(true)
  const [targetSampleRate, setTargetSampleRate] = useState(16000)
  const [saving, setSaving] = useState(false)

  // System prompt stored locally in settings
  const storeSystemPrompt = useSettingsStore.use.medicalSystemPrompt()
  const setSystemPromptInStore = useSettingsStore.getState().setMedicalSystemPrompt
  const [systemPrompt, setSystemPrompt] = useState(storeSystemPrompt)
  const setEnableAudioEnrichInStore = useSettingsStore.getState().setEnableAudioEnrich
  const setTargetSampleRateInStore = useSettingsStore.getState().setTargetSampleRate

  useEffect(() => { setSystemPrompt(storeSystemPrompt) }, [storeSystemPrompt])

  useEffect(() => {
    (async () => {
      try {
        const s = await getModelSettings()
        setModel(s.model)
        setHost(s.host)
        setStream(!!s.stream)
        setEnableAudioEnrich(s.enable_audio_enrich ?? true)
        setTargetSampleRate(s.target_sr ?? 16000)
      } catch (e) { /* ignore */ }
    })()
  }, [])

  const onSave = async () => {
    setSaving(true)
    try {
      // Save backend model settings including olfaction toggles
      await updateModelSettings({ model, host, stream, enable_audio_enrich: enableAudioEnrich, target_sr: targetSampleRate })
      // Save local system prompt and olfaction settings to store
      setSystemPromptInStore(systemPrompt)
      setEnableAudioEnrichInStore(enableAudioEnrich)
      setTargetSampleRateInStore(targetSampleRate)
      toast.success(t('modelSettings.saved'))
    } catch (e) {
      toast.error(t('modelSettings.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen w-screen bg-white flex flex-col">
      <GlobalHeader />
      <main className="container mx-auto py-6 px-4 flex flex-col gap-6 h-full flex-1">
        <Card>
          <CardHeader>
            <CardTitle>{t('modelSettings.title')}</CardTitle>
            <CardDescription>{t('modelSettings.description')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium mb-1">{t('modelSettings.model')}</div>
              <Input value={model} onChange={e => setModel(e.target.value)} />
            </div>
            <div>
              <div className="text-sm font-medium mb-1">{t('modelSettings.host')}</div>
              <Input value={host} onChange={e => setHost(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox checked={stream} onCheckedChange={(v) => setStream(!!v)} id="stream" />
              <label htmlFor="stream" className="text-sm select-none">{t('modelSettings.stream')}</label>
            </div>
            {/* System prompt settings for medical chat */}
            <div>
              <div className="text-sm font-medium mb-1">{t('modelSettings.systemPrompt') || '前置提示（仅用于问诊/视诊对话，不在聊天中显示）'}</div>
              <textarea
                className="w-full h-32 border rounded-md px-3 py-2 text-sm resize-vertical"
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder={(t('modelSettings.systemPromptPlaceholder') as string) || '请输入模型的前置提示，例如角色设定、注意事项等'}
              />
            </div>
            {/* New: olfaction/audio settings */}
            <div className="pt-2 border-t">
              <div className="text-sm font-medium mb-2">{t('modelSettings.olfactionTitle') || '闻诊（音频）设置'}</div>
              <div className="flex items-center gap-2 mb-2">
                <Checkbox checked={enableAudioEnrich} onCheckedChange={(v)=>setEnableAudioEnrich(!!v)} id="enable_audio_enrich" />
                <label htmlFor="enable_audio_enrich" className="text-sm select-none">{t('modelSettings.enableAudioEnrich') || '启用音频分析增强提示'}</label>
              </div>
              <div>
                <div className="text-sm font-medium mb-1">{t('modelSettings.targetSampleRate') || '目标采样率'}</div>
                <Input type="number" min={8000} step={1000} value={targetSampleRate} onChange={(e)=>setTargetSampleRate(parseInt(e.target.value||'16000')||16000)} />
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button onClick={onSave} disabled={saving}>{saving ? t('common.saving') : t('common.save')}</Button>
          </CardFooter>
        </Card>
      </main>
    </div>
  )
}
