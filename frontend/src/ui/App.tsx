import React, { useEffect, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'

// Components
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { Dashboard } from './pages/Dashboard'
import { UploadTemplate } from './pages/UploadTemplate'
import { ManualEntry } from './pages/ManualEntry'
import { RAGPage } from './pages/RAGPage'
import { ProcessingConsole } from './pages/ProcessingConsole'
import { Settings } from './pages/Settings'
import { Logs } from './pages/Logs'

// Types
type Status = {
  running: boolean
  pid: number | null
  started_at: number | null
  elapsed_sec: number | null
  exit_code: number | null
  log_file: string | null
}

const api = axios.create({ baseURL: '/api' })
const queryClient = new QueryClient()

const AppContent: React.FC = () => {
  const [status, setStatus] = useState<Status | null>(null)
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('theme') || 'dark')
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    const refresh = async () => {
      try {
        const response = await api.get('/status')
        setStatus(response.data)
      } catch (error) {
        console.error('Failed to fetch status:', error)
      }
    }
    refresh()
    const interval = setInterval(refresh, 2000)
    return () => clearInterval(interval)
  }, [])

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }

  return (
    <div className="app-layout">
      <Sidebar currentPath={location.pathname} onNavigate={navigate} />
      <div className="main-content">
        <Topbar 
          status={status} 
          theme={theme} 
          onToggleTheme={toggleTheme}
          onStart={() => api.post('/start')}
          onStop={() => api.post('/stop')}
        />
        <div className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard status={status} />} />
            <Route path="/upload" element={<UploadTemplate />} />
            <Route path="/manual" element={<ManualEntry />} />
            <Route path="/rag" element={<RAGPage />} />
            <Route path="/console" element={<ProcessingConsole />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/logs" element={<Logs />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AppContent />
      </Router>
    </QueryClientProvider>
  )
}