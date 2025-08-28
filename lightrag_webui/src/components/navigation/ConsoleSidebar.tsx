import Button from '@/components/ui/Button'
import { useSettingsStore } from '@/stores/settings'
import { useTranslation } from 'react-i18next'
import { FileText, Share2, Search, Code } from 'lucide-react'

export default function ConsoleSidebar() {
  const { t } = useTranslation()
  const currentTab = useSettingsStore.use.currentTab()
  const setCurrentTab = useSettingsStore.use.setCurrentTab()

  const items: Array<{ key: typeof currentTab; label: string; icon: React.ReactNode }> = [
    { key: 'documents', label: t('header.documents'), icon: <FileText className="mr-2 h-4 w-4" /> },
    { key: 'knowledge-graph', label: t('header.knowledgeGraph'), icon: <Share2 className="mr-2 h-4 w-4" /> },
    { key: 'retrieval', label: t('header.retrieval'), icon: <Search className="mr-2 h-4 w-4" /> },
    { key: 'api', label: t('header.api'), icon: <Code className="mr-2 h-4 w-4" /> },
  ]

  return (
    <aside className="w-56 shrink-0 border-r bg-background/60 p-2">
      <div className="flex flex-col gap-1">
        {items.map(item => (
          <Button
            key={item.key}
            variant={currentTab === item.key ? 'secondary' : 'ghost'}
            className="justify-start"
            onClick={() => setCurrentTab(item.key)}
          >
            {item.icon}
            {item.label}
          </Button>
        ))}
      </div>
    </aside>
  )
}
