import { useTranslation } from 'react-i18next'
import { ExternalLink } from 'lucide-react'
import Button from '@/components/ui/Button'
import GlobalHeader from '@/components/layout/GlobalHeader'

export default function DiagnosisPage() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen w-screen bg-white flex flex-col">
      <GlobalHeader />

      <main className="mx-auto max-w-6xl px-6 py-10 flex-1 flex flex-col">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {t('diagnosis.title')}
          </h1>
          <p className="mx-auto max-w-3xl text-muted-foreground">
            {t('diagnosis.subtitle')}
          </p>
        </div>

        {/* Grid: left 4, right 6 */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-10 flex-1 min-h-0">
          {/* Left: 1 x 4 blocks */}
          <aside className="lg:col-span-4 h-full">
            <div className="grid grid-rows-4 gap-4 h-full">
              <div className="rounded-lg border bg-background/70 p-4 shadow-sm">
                <div className="text-sm font-medium">块 1</div>
                <p className="mt-1 text-xs text-muted-foreground">在此放置概览、快捷入口等内容</p>
              </div>
              <div className="rounded-lg border bg-background/70 p-4 shadow-sm">
                <div className="text-sm font-medium">块 2</div>
                <p className="mt-1 text-xs text-muted-foreground">自定义内容区域</p>
              </div>
              <div className="rounded-lg border bg-background/70 p-4 shadow-sm">
                <div className="text-sm font-medium">块 3</div>
                <p className="mt-1 text-xs text-muted-foreground">自定义内容区域</p>
              </div>
              <div className="rounded-lg border bg-background/70 p-4 shadow-sm">
                <div className="text-sm font-medium">块 4</div>
                <p className="mt-1 text-xs text-muted-foreground">自定义内容区域</p>
              </div>
            </div>
          </aside>

          {/* Right: main content */}
          <section className="lg:col-span-6">
            <div className="grid gap-4">
              <div className="rounded-lg border bg-background/70 p-6 text-left shadow-sm">
                <h2 className="text-lg font-semibold mb-2">{t('diagnosis.sections.introTitle')}</h2>
                <p className="text-sm text-muted-foreground">{t('diagnosis.sections.introText')}</p>
              </div>

              <div className="rounded-lg border bg-background/70 p-6 text-left shadow-sm">
                <h2 className="text-lg font-semibold mb-2">{t('diagnosis.sections.consoleTitle')}</h2>
                <p className="text-sm text-muted-foreground mb-3">{t('diagnosis.sections.consoleText')}</p>
                <Button asChild variant="outline">
                  <a href="http://127.0.0.1:9621/webui/#/app">
                    <ExternalLink className="mr-2 size-4" />
                    {t('diagnosis.actions.openConsole')}
                  </a>
                </Button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
