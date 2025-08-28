import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LogOutIcon, LogInIcon } from 'lucide-react'
import Button from '@/components/ui/Button'
import LanguageToggle from '@/components/LanguageToggle'
import ThemeToggle from '@/components/ThemeToggle'
import AppSettings from '@/components/AppSettings'
import { useAuthStore } from '@/stores/state'
import { navigationService } from '@/services/navigation'
import { useState } from 'react'

export default function GlobalHeader() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, isGuestMode, username } = useAuthStore()
  const [openDiagMenu, setOpenDiagMenu] = useState(false)

  // 已移除版本号显示

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  const handleLogout = () => {
    const currentUsername = useAuthStore.getState().username
    if (currentUsername) {
      localStorage.setItem('LIGHTRAG-PREVIOUS-USER', currentUsername)
    }
    navigationService.resetAllApplicationState(true)
    useAuthStore.getState().logout()
    navigationService.navigateToHome()
  }

  const handleLogin = () => navigate('/login')

  return (
  <header className="sticky top-0 z-50 flex h-12 w-full border-b border-border/40 px-4 backdrop-blur bg-[#727000] text-white dark:bg-[#727000]">
      {/* Brand */}
      <div className="flex items-center gap-2">
        <Link to="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <img
            src={`${import.meta.env.BASE_URL}diagnosis.jpg`}
            aria-hidden="true"
            className="h-7 w-7 rounded object-cover block select-none"
          />
          <span className="font-bold">药道智图</span>
        </Link>
      </div>

      {/* Top-level nav */}
      <nav className="mx-4 flex items-center gap-1">
        <Button asChild variant={isActive('/') ? 'secondary' : 'ghost'} size="sm">
          <Link to="/">{t('nav.home', 'Home')}</Link>
        </Button>

        {/* Diagnosis with hover submenu */}
        <div
          className="relative"
          onMouseEnter={() => setOpenDiagMenu(true)}
          onMouseLeave={() => setOpenDiagMenu(false)}
        >
          <Button
            variant={isActive('/diagnosis') ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => navigate('/diagnosis')}
          >
            {t('nav.diagnosis')}
          </Button>
          {openDiagMenu && (
            <div className="absolute left-0 mt-1 w-44 rounded-md border bg-popover text-popover-foreground shadow-md p-1">
              <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                <Link to="/diagnosis/inspection">{t('nav.inspection')}</Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                <Link to="/diagnosis/olfaction">{t('nav.olfaction')}</Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                <Link to="/diagnosis/inquiry">{t('nav.inquiry')}</Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                <Link to="/diagnosis/palpation">{t('nav.palpation')}</Link>
              </Button>
              <div className="my-1 border-t" />
              <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                <Link to="/diagnosis/settings">{t('nav.modelSettings')}</Link>
              </Button>
            </div>
          )}
        </div>

        <Button asChild variant={isActive('/app') ? 'secondary' : 'ghost'} size="sm">
          <Link to="/app">{t('nav.console')}</Link>
        </Button>
      </nav>

      <div className="flex-1" />

      {/* Right controls */}
      <nav className="flex items-center gap-2">
  {/* 版本号已隐藏 */}
        {isGuestMode && (
          <div className="ml-1 self-center px-2 py-1 text-xs bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 rounded-md">
            {t('login.guestMode', 'Guest Mode')}
          </div>
        )}
        <LanguageToggle />
        <ThemeToggle />
  <AppSettings />
        {isAuthenticated ? (
          <Button
            variant="ghost"
            size="icon"
            side="bottom"
            tooltip={`${t('header.logout')} (${username || ''})`}
            onClick={handleLogout}
          >
            <LogOutIcon className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            side="bottom"
            tooltip={t('home.actions.login')}
            onClick={handleLogin}
          >
            <LogInIcon className="size-4" aria-hidden="true" />
          </Button>
        )}
      </nav>
    </header>
  )
}
