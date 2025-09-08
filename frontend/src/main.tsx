import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import './styles.css'
import './index.css'
import { ThemeProvider } from './components/ThemeProvider'

// Import layout and pages
import Layout from './components/Layout'
import Dashboard from './ui/pages/Dashboard'
import { UploadTemplate } from './ui/pages/UploadTemplate'
import { ManualEntry } from './ui/pages/ManualEntry'
import { RAGPage } from './ui/pages/RAGPage'
import { ProcessingConsole } from './ui/pages/ProcessingConsole'
import { Settings } from './ui/pages/Settings'
import { Logs } from './ui/pages/Logs'

// Main App component
function AppWrapper() {
  return (
    <Router>
      <Routes>
        {/* Dashboard routes with new layout */}
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="upload" element={<UploadTemplate />} />
          <Route path="manual" element={<ManualEntry />} />
          <Route path="rag" element={<RAGPage />} />
          <Route path="console" element={<ProcessingConsole />} />
          <Route path="settings" element={<Settings />} />
          <Route path="logs" element={<Logs />} />
        </Route>
      </Routes>
    </Router>
  )
}

const container = document.getElementById('root')!
createRoot(container).render(
  <React.StrictMode>
    <ThemeProvider>
      <AppWrapper />
    </ThemeProvider>
  </React.StrictMode>
)


