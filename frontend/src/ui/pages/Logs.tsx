import React, { useState, useEffect } from 'react'
import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const Logs: React.FC = () => {
  const [logs, setLogs] = useState<string>('')
  const [lines, setLines] = useState(1000)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [filter, setFilter] = useState('')
  const [logLevel, setLogLevel] = useState('all')

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const response = await api.get('/logs', { params: { lines } })
        setLogs(response.data)
      } catch (error) {
        console.error('Failed to fetch logs:', error)
        setLogs('Failed to fetch logs')
      }
    }

    if (autoRefresh) {
      fetchLogs()
      const interval = setInterval(fetchLogs, 3000)
      return () => clearInterval(interval)
    } else {
      fetchLogs()
    }
  }, [lines, autoRefresh])

  const filteredLogs = logs
    .split('\n')
    .filter(line => {
      if (filter && !line.toLowerCase().includes(filter.toLowerCase())) {
        return false
      }
      if (logLevel !== 'all') {
        const levelMatch = line.includes(`[${logLevel.toUpperCase()}]`)
        return levelMatch
      }
      return true
    })
    .join('\n')

  const clearLogs = () => {
    setLogs('')
  }

  const downloadLogs = () => {
    const blob = new Blob([logs], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gcc-logs-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const getLogLineColor = (line: string) => {
    if (line.includes('[ERROR]')) return 'var(--danger)'
    if (line.includes('[WARNING]')) return '#ffa500'
    if (line.includes('[INFO]')) return 'var(--brand)'
    if (line.includes('[DEBUG]')) return 'var(--muted)'
    return 'var(--text)'
  }

  return (
    <div>
      <h1>Logs</h1>
      
      <div className="card">
        <div className="hd">Log Controls</div>
        <div className="bd">
          <div className="grid">
            <div>
              <div className="form-group">
                <label>Lines to Show</label>
                <input
                  type="number"
                  value={lines}
                  onChange={(e) => setLines(Number(e.target.value))}
                  min={100}
                  max={10000}
                  step={100}
                />
              </div>

              <div className="form-group">
                <label>Filter Text</label>
                <input
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Filter logs by text..."
                />
              </div>
            </div>

            <div>
              <div className="form-group">
                <label>Log Level</label>
                <select value={logLevel} onChange={(e) => setLogLevel(e.target.value)}>
                  <option value="all">All</option>
                  <option value="error">Error</option>
                  <option value="warning">Warning</option>
                  <option value="info">Info</option>
                  <option value="debug">Debug</option>
                </select>
              </div>

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={autoRefresh}
                    onChange={(e) => setAutoRefresh(e.target.checked)}
                  />
                  Auto-refresh (3s)
                </label>
              </div>
            </div>
          </div>

          <div className="controls">
            <button className="btn" onClick={() => setLogs('')}>
              Clear Display
            </button>
            <button className="btn" onClick={downloadLogs}>
              Download Logs
            </button>
            <a className="link-btn" href="/api/download/latest-log">
              Download Latest Log File
            </a>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="hd">
          Live Logs 
          <span className="muted" style={{ fontSize: '12px', marginLeft: 8 }}>
            ({filteredLogs.split('\n').length} lines)
          </span>
        </div>
        <div className="bd">
          <pre style={{ 
            maxHeight: '60vh', 
            overflow: 'auto', 
            whiteSpace: 'pre-wrap',
            background: 'var(--code-bg)',
            padding: 12,
            borderRadius: 8,
            border: '1px solid var(--border)',
            fontSize: '12px',
            lineHeight: '1.4'
          }}>
            {filteredLogs.split('\n').map((line, index) => (
              <div 
                key={index} 
                style={{ 
                  color: getLogLineColor(line),
                  marginBottom: line.trim() ? '2px' : '0'
                }}
              >
                {line}
              </div>
            ))}
          </pre>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="hd">Log Statistics</div>
        <div className="bd">
          <div className="grid-3">
            <div>
              <div className="muted">Total Lines</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                {logs.split('\n').length}
              </div>
            </div>
            <div>
              <div className="muted">Error Lines</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--danger)' }}>
                {logs.split('\n').filter(line => line.includes('[ERROR]')).length}
              </div>
            </div>
            <div>
              <div className="muted">Warning Lines</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#ffa500' }}>
                {logs.split('\n').filter(line => line.includes('[WARNING]')).length}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
