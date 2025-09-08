import React from 'react'
import axios from 'axios'

interface DashboardProps {
  status: any
}

const api = axios.create({ baseURL: '/api' })

export const Dashboard: React.FC<DashboardProps> = ({ status }) => {
  const [stats, setStats] = React.useState({
    rowsLoaded: 0,
    fieldsPending: 0,
    successRate: 0,
    lastRunTime: null
  })

  React.useEffect(() => {
    // Fetch dashboard stats from backend
    const fetchStats = async () => {
      try {
        const response = await api.get('/stats')
        setStats(response.data)
      } catch (error) {
        console.error('Failed to fetch stats:', error)
        // Fallback to default values
        setStats({
          rowsLoaded: 0,
          fieldsPending: 0,
          successRate: 0,
          lastRunTime: null
        })
      }
    }
    fetchStats()
    
    // Refresh stats every 30 seconds
    const interval = setInterval(fetchStats, 30000)
    return () => clearInterval(interval)
  }, [])

  const formatTime = (timestamp: string | null) => {
    if (!timestamp) return 'Never'
    return new Date(timestamp).toLocaleString()
  }

  return (
    <div style={{ padding: 'var(--space-6)' }}>
      <div style={{ marginBottom: 'var(--space-8)' }}>
        <h1 style={{ 
          fontSize: 'var(--text-4xl)', 
          fontWeight: '700', 
          margin: '0 0 var(--space-2) 0',
          background: 'var(--gradient-1)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
          lineHeight: 'var(--leading-tight)',
          letterSpacing: '-0.02em'
        }}>
          Dashboard
        </h1>
        <p style={{ 
          color: 'var(--text-secondary)', 
          margin: '0', 
          fontSize: 'var(--text-lg)',
          lineHeight: 'var(--leading-relaxed)'
        }}>
          Monitor your GCC data extraction progress and system status
        </p>
      </div>
      
      <div className="stats-grid">
        <div className="stat-card">
          <div className="value">{stats.rowsLoaded}</div>
          <div className="label">Rows Loaded</div>
          <div className="change" style={{ 
            background: stats.rowsLoaded > 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(107, 114, 128, 0.1)',
            color: stats.rowsLoaded > 0 ? 'var(--success)' : 'var(--muted)'
          }}>
            {stats.rowsLoaded > 0 ? 'Data available' : 'No data yet'}
          </div>
        </div>
        
        <div className="stat-card">
          <div className="value">{stats.fieldsPending}</div>
          <div className="label">Fields Pending</div>
          <div className="change" style={{ 
            background: stats.fieldsPending === 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)',
            color: stats.fieldsPending === 0 ? 'var(--success)' : 'var(--warning)'
          }}>
            {stats.fieldsPending === 0 ? 'All complete' : 'In progress'}
          </div>
        </div>
        
        <div className="stat-card">
          <div className="value">{stats.successRate}%</div>
          <div className="label">Success Rate</div>
          <div className="change" style={{ 
            background: stats.successRate >= 80 ? 'rgba(16, 185, 129, 0.1)' : stats.successRate >= 50 ? 'rgba(245, 158, 11, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            color: stats.successRate >= 80 ? 'var(--success)' : stats.successRate >= 50 ? 'var(--warning)' : 'var(--danger)'
          }}>
            {stats.successRate >= 80 ? 'Excellent' : stats.successRate >= 50 ? 'Good' : 'Needs attention'}
          </div>
        </div>
        
        <div className="stat-card">
          <div className="value">{status?.running ? 'Active' : 'Idle'}</div>
          <div className="label">System Status</div>
          <div className="change" style={{ 
            background: status?.running ? 'rgba(16, 185, 129, 0.1)' : 'rgba(107, 114, 128, 0.1)',
            color: status?.running ? 'var(--success)' : 'var(--muted)'
          }}>
            {status?.running ? 'Processing' : 'Ready'}
          </div>
        </div>
      </div>

      <div className="grid">
        <div className="card">
          <div className="hd">
            <span>Processing Status</span>
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              fontSize: '14px',
              color: status?.running ? 'var(--success)' : 'var(--danger)'
            }}>
              <div style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: status?.running ? 'var(--success)' : 'var(--danger)',
                animation: status?.running ? 'pulse 2s infinite' : 'none'
              }}></div>
              {status?.running ? 'Running' : 'Stopped'}
            </div>
          </div>
          <div className="bd">
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
              gap: 'var(--space-5)', 
              marginBottom: 'var(--space-6)' 
            }}>
              {status?.running && (
                <>
                  <div>
                    <label style={{ 
                      color: 'var(--text-secondary)', 
                      fontSize: 'var(--text-xs)', 
                      textTransform: 'uppercase', 
                      letterSpacing: '0.05em',
                      fontWeight: '500',
                      marginBottom: 'var(--space-1)',
                      display: 'block'
                    }}>Process ID</label>
                    <div style={{ 
                      fontSize: 'var(--text-lg)', 
                      fontWeight: '600', 
                      color: 'var(--text)',
                      lineHeight: 'var(--leading-tight)'
                    }}>{status.pid}</div>
                  </div>
                  <div>
                    <label style={{ 
                      color: 'var(--text-secondary)', 
                      fontSize: 'var(--text-xs)', 
                      textTransform: 'uppercase', 
                      letterSpacing: '0.05em',
                      fontWeight: '500',
                      marginBottom: 'var(--space-1)',
                      display: 'block'
                    }}>Elapsed Time</label>
                    <div style={{ 
                      fontSize: 'var(--text-lg)', 
                      fontWeight: '600', 
                      color: 'var(--text)',
                      lineHeight: 'var(--leading-tight)'
                    }}>
                      {status.elapsed_sec ? `${Math.floor(status.elapsed_sec / 60)}m ${status.elapsed_sec % 60}s` : '0s'}
                    </div>
                  </div>
                </>
              )}
              <div>
                <label style={{ 
                  color: 'var(--text-secondary)', 
                  fontSize: 'var(--text-xs)', 
                  textTransform: 'uppercase', 
                  letterSpacing: '0.05em',
                  fontWeight: '500',
                  marginBottom: 'var(--space-1)',
                  display: 'block'
                }}>Last Run</label>
                <div style={{ 
                  fontSize: 'var(--text-lg)', 
                  fontWeight: '600', 
                  color: 'var(--text)',
                  lineHeight: 'var(--leading-tight)'
                }}>{formatTime(stats.lastRunTime)}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="hd">Quick Actions</div>
          <div className="bd">
            <div className="controls">
              <button 
                className="btn primary" 
                onClick={() => api.post('/start')} 
                disabled={status?.running}
              >
                {status?.running ? 'Processing...' : 'Start Extraction'}
              </button>
              <button 
                className="btn ghost" 
                onClick={() => api.post('/stop')} 
                disabled={!status?.running}
              >
                Stop Extraction
              </button>
            </div>
            
            <div className="links" style={{ marginTop: 'var(--space-5)' }}>
              <a className="link-btn" href="/api/download/solutions">
                📊 Download solutions.xlsx
              </a>
              <a className="link-btn" href="/api/download/latest-log">
                📋 Download Logs
              </a>
            </div>
          </div>
        </div>
      </div>

        <div className="card" style={{ marginTop: 'var(--space-6)' }}>
        <div className="hd">System Information</div>
        <div className="bd">
          <div className="muted" style={{ 
            fontSize: 'var(--text-sm)',
            lineHeight: 'var(--leading-relaxed)'
          }}>
            {stats.rowsLoaded > 0 
              ? `Ready to process ${stats.rowsLoaded} companies. Upload a template or use manual entry to begin extraction.`
              : 'No data loaded yet. Upload an Excel template or use manual entry to start processing.'
            }
          </div>
        </div>
      </div>
    </div>
  )
}
