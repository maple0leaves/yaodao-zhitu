import { HashRouter as Router, Routes, Route, useNavigate, Navigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuthStore } from '@/stores/state'
import { navigationService } from '@/services/navigation'
import { Toaster } from 'sonner'
import App from './App'
import LoginPage from '@/features/LoginPage'
import ThemeProvider from '@/components/ThemeProvider'
import HomePage from '@/features/HomePage'
import SmartDiagnosis from '@/features/SmartDiagnosis'
import InspectionPage from '@/features/InspectionPage'
import OlfactionPage from '@/features/OlfactionPage'
import InquiryPage from '@/features/InquiryPage'
import PalpationPage from '@/features/PalpationPage'
import ModelSettingsPage from '@/features/ModelSettingsPage'

const AppContent = () => {
  const [initializing, setInitializing] = useState(true)
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()

  // Set navigate function for navigation service
  useEffect(() => {
    navigationService.setNavigate(navigate)
  }, [navigate])

  // Token validity check
  useEffect(() => {

    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('LIGHTRAG-API-TOKEN')

        if (token && isAuthenticated) {
          setInitializing(false);
          return;
        }

        if (!token) {
          useAuthStore.getState().logout()
        }
      } catch (error) {
        console.error('Auth initialization error:', error)
        if (!isAuthenticated) {
          useAuthStore.getState().logout()
        }
      } finally {
        setInitializing(false)
      }
    }

    checkAuth()

    return () => {
    }
  }, [isAuthenticated])

  // Show nothing while initializing
  if (initializing) {
    return null
  }

  return (
    <Routes>
      {/* Public home */}
      <Route path="/" element={<HomePage />} />

      {/* Auth routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/app/*" element={isAuthenticated ? <App /> : <Navigate to="/login" replace />} />

      <Route path="/diagnosis" element={isAuthenticated ? <SmartDiagnosis /> : <Navigate to="/login" replace />} />
      <Route path="/diagnosis/inspection" element={isAuthenticated ? <InspectionPage /> : <Navigate to="/login" replace />} />
      <Route path="/diagnosis/olfaction" element={isAuthenticated ? <OlfactionPage /> : <Navigate to="/login" replace />} />
      <Route path="/diagnosis/inquiry" element={isAuthenticated ? <InquiryPage /> : <Navigate to="/login" replace />} />
      <Route path="/diagnosis/palpation" element={isAuthenticated ? <PalpationPage /> : <Navigate to="/login" replace />} />
      <Route path="/diagnosis/settings" element={isAuthenticated ? <ModelSettingsPage /> : <Navigate to="/login" replace />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

const AppRouter = () => {
  return (
    <ThemeProvider>
      <Router>
        <AppContent />
        <Toaster
          position="bottom-center"
          theme="system"
          closeButton
          richColors
        />
      </Router>
    </ThemeProvider>
  )
}

export default AppRouter
