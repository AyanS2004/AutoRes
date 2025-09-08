import React from 'react'

interface TopbarProps {
  status: any
  theme: string
  onToggleTheme: () => void
  onStart: () => void
  onStop: () => void
}

export const Topbar: React.FC<TopbarProps> = ({ status, theme, onToggleTheme, onStart, onStop }) => {
  const sessionId = status?.started_at ? `Session: ${new Date(status.started_at * 1000).toLocaleTimeString()}` : 'No active session'

  return (
    <div className="topbar">
      <div className="session">{sessionId}</div>
      <div className="actions">
        <button 
          className="btn primary small" 
          onClick={onStart} 
          disabled={status?.running}
        >
          Start All
        </button>
        <button 
          className="btn small" 
          onClick={onStop} 
          disabled={!status?.running}
        >
          Pause
        </button>
        <button className="btn small">Save Snapshot</button>
        <button className="btn small" onClick={onToggleTheme}>
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
      </div>
    </div>
  )
}
