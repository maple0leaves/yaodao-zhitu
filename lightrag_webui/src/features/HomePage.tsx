import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import Button from '@/components/ui/Button'
import { LogInIcon, PlayIcon, LogOutIcon, ActivityIcon, Stethoscope, BrainCircuit, LineChart, ShieldCheck } from 'lucide-react'
import { useAuthStore } from '@/stores/state'
import { navigationService } from '@/services/navigation'
import GlobalHeader from '@/components/layout/GlobalHeader'

export default function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { isAuthenticated, isGuestMode, username } = useAuthStore()

  const handleGetStarted = () => {
    // Always go to app – router will redirect unauthenticated users to login
    navigate('/app')
  }

  const handleLogin = () => {
    navigate('/login')
  }

  const handleLogout = () => {
    // Store current username before logout for next-login comparison
    const currentUsername = useAuthStore.getState().username
    if (currentUsername) {
      localStorage.setItem('LIGHTRAG-PREVIOUS-USER', currentUsername)
    }
    // Reset app state, logout, then go to public Home
    navigationService.resetAllApplicationState(true)
    useAuthStore.getState().logout()
    navigationService.navigateToHome()
  }

  return (
    <div className="relative min-h-screen w-screen overflow-hidden">
      <GlobalHeader />
      {/* Background removed per request */}
      {/* Decorative overlay mask (蒙版) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 select-none opacity-80 [mask-image:radial-gradient(circle_at_center,white,transparent_70%)] dark:opacity-60"
        style={{
          background:
            'linear-gradient(120deg, rgba(255,255,255,0.55) 0%, rgba(250,240,200,0.35) 20%, rgba(255,255,255,0) 45%), radial-gradient(circle at 80% 20%, rgba(255,215,0,0.18), transparent 60%), radial-gradient(circle at 15% 75%, rgba(180,150,0,0.20), transparent 55%)',
        }}
      />

  <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-col px-6 pb-32 pt-20 md:pt-28">
        {/* Hero Section */}
        <section className="flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-full border bg-white/70 px-4 py-1 text-xs font-medium text-amber-800 backdrop-blur dark:border-stone-700 dark:bg-stone-800/60 dark:text-amber-400">
            <ActivityIcon className="h-3.5 w-3.5" /> 智能中医 · 多模态初诊
          </div>
          <h1 className="mt-6 bg-gradient-to-br from-amber-800 to-stone-700 bg-clip-text text-4xl font-bold leading-tight text-transparent sm:text-5xl md:text-[56px] md:leading-[1.1] dark:from-amber-300 dark:to-stone-300">
            智能诊疗 · 中医辨识新形态
          </h1>
          <p className="mt-5 max-w-3xl text-balance text-base leading-7 text-neutral-600 dark:text-neutral-300 md:text-lg">
            集成图像 / 音频 / 脉搏等采集，结合知识图谱与大模型推理，辅助完成<span className="font-semibold text-amber-700 dark:text-amber-400"> 智能辨证、参考处方与证据溯源</span>。
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button onClick={handleGetStarted} className="h-11 px-6 text-base shadow-sm">
              <PlayIcon className="mr-2 h-4 w-4" /> 进入智能诊疗
            </Button>
            {!isAuthenticated && (
              <Button onClick={handleLogin} variant="outline" className="h-11 px-6 text-base">
                <LogInIcon className="mr-2 h-4 w-4" /> 登录/注册
              </Button>
            )}
            {/* GitHub button removed per request */}
            {isAuthenticated && (
              <Button onClick={handleLogout} variant="ghost" className="h-11 px-6 text-base">
                <LogOutIcon className="mr-2 h-4 w-4" /> {isGuestMode ? t('header.logout') : `${t('header.logout')} (${username || ''})`}
              </Button>
            )}
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="mt-20 grid gap-6 md:grid-cols-5">
          {[
            { icon: <Stethoscope className="h-5 w-5" />, title: '多模态采集', desc: '面部/咽部图像、咳嗽音频、脉搏波形一站式整合' },
            { icon: <BrainCircuit className="h-5 w-5" />, title: '智能推理', desc: '大模型结合中医知识体系进行辨证生成' },
            { icon: <LineChart className="h-5 w-5" />, title: '知识图谱', desc: '症状-病机-治法-方药关联结构化呈现' },
            { icon: <ActivityIcon className="h-5 w-5" />, title: '参考处方', desc: '自动输出草本组合与加减提示' },
            { icon: <ShieldCheck className="h-5 w-5" />, title: '数据本地', desc: '会话与采集数据本地存储，便于追溯' },
          ].map((f, i) => (
            <div
              key={f.title}
              className="group relative overflow-hidden rounded-xl border bg-white/60 p-4 backdrop-blur transition hover:border-amber-500/70 hover:bg-white dark:border-stone-700 dark:bg-stone-900/60 dark:hover:border-amber-600/50 dark:hover:bg-stone-900"
              style={{ animation: `fadeIn .5s ease ${(0.05 * i).toFixed(2)}s both` }}
            >
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-amber-200 text-amber-800 ring-1 ring-amber-300 group-hover:scale-105 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-600/40">
                {f.icon}
              </div>
              <div className="text-sm font-semibold tracking-wide text-neutral-800 dark:text-neutral-100">{f.title}</div>
              <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">{f.desc}</p>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full translate-y-1 bg-gradient-to-r from-transparent via-amber-500/60 to-transparent opacity-0 transition group-hover:opacity-100" />
            </div>
          ))}
        </section>

        {/* Footnote */}
        <footer className="mt-24 text-center text-[11px] leading-relaxed text-neutral-400 dark:text-neutral-500">
          <p>本页为演示性智能中医初诊平台界面，结果仅作健康教育参考，不替代专业医疗建议。</p>
          <p className="mt-1">© {new Date().getFullYear()} 药道智图 · Intelligent TCM Assisted Diagnosis</p>
        </footer>
      </main>
    </div>
  )
}
