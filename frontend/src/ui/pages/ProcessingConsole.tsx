import React, { useState, useEffect } from 'react'
import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

interface BatchResult {
  batchNum: number
  company: string
  status: 'started' | 'success' | 'failed'
  output?: {
    cellValue: string
    url: string
  }
  log?: string
  timestamp: string
}

interface JobStatus {
  jobId: string
  status: 'running' | 'completed' | 'failed' | 'paused'
  progress: number
  totalBatches: number
  completedBatches: number
  results: BatchResult[]
  startTime: string
  endTime?: string
}

export const ProcessingConsole: React.FC = () => {
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null)
  const [logs, setLogs] = useState<string>('')
  const [lines, setLines] = useState(500)
  const [autoRefresh, setAutoRefresh] = useState(true)

  useEffect(() => {
    const refreshLogs = async () => {
      try {
        const response = await api.get('/logs', { params: { lines } })
        setLogs(response.data)
      } catch (error) {
        console.error('Failed to fetch logs:', error)
      }
    }

    if (autoRefresh) {
      refreshLogs()
      const interval = setInterval(refreshLogs, 2000)
      return () => clearInterval(interval)
    }
  }, [lines, autoRefresh])

  const pauseJob = async () => {
    try {
      await api.post('/process/pause')
      alert('Job paused')
    } catch (error) {
      console.error('Failed to pause job:', error)
      alert('Failed to pause job')
    }
  }

  const resumeJob = async () => {
    try {
      await api.post('/process/resume')
      alert('Job resumed')
    } catch (error) {
      console.error('Failed to resume job:', error)
      alert('Failed to resume job')
    }
  }

  const retryFailed = async () => {
    try {
      await api.post('/process/retry-failed')
      alert('Retrying failed batches')
    } catch (error) {
      console.error('Failed to retry failed batches:', error)
      alert('Failed to retry failed batches')
    }
  }

  const rerunCompany = async (company: string) => {
    try {
      await api.post('/process/rerun-company', { company })
      alert(`Rerunning ${company}`)
    } catch (error) {
      console.error('Failed to rerun company:', error)
      alert('Failed to rerun company')
    }
  }

  const saveSnapshot = async () => {
    try {
      const response = await api.post('/process/save-snapshot')
      alert(`Snapshot saved: ${response.data.snapshotId}`)
    } catch (error) {
      console.error('Failed to save snapshot:', error)
      alert('Failed to save snapshot')
    }
  }

  const getStatusBadge = (status: string) => {
    const classes = {
      started: 'status-badge pending',
      success: 'status-badge success',
      failed: 'status-badge error',
      running: 'status-badge pending',
      completed: 'status-badge success',
      paused: 'status-badge error'
    }
    return classes[status as keyof typeof classes] || 'status-badge'
  }

  const parseCellValue = (cellValue: string) => {
    if (cellValue.includes('|URL:')) {
      const [value, url] = cellValue.split('|URL:')
      return { value: value.trim(), url: url.trim() }
    }
    return { value: cellValue, url: null }
  }

  return (
    <div>
      <h1>Processing Console</h1>
      
      <div className="grid">
        <div className="card">
          <div className="hd">Job Control</div>
          <div className="bd">
            {jobStatus ? (
              <div>
                <div className="form-group">
                  <label>Job ID</label>
                  <div className="muted">{jobStatus.jobId}</div>
                </div>
                
                <div className="form-group">
                  <label>Status</label>
                  <div className={getStatusBadge(jobStatus.status)}>
                    {jobStatus.status}
                  </div>
                </div>
                
                <div className="form-group">
                  <label>Progress</label>
                  <div className="progress-bar">
                    <div 
                      className="fill" 
                      style={{ width: `${jobStatus.progress}%` }}
                    />
                  </div>
                  <div className="muted">
                    {jobStatus.completedBatches} / {jobStatus.totalBatches} batches
                  </div>
                </div>
                
                <div className="controls">
                  <button className="btn" onClick={pauseJob}>
                    Pause
                  </button>
                  <button className="btn" onClick={resumeJob}>
                    Resume
                  </button>
                  <button className="btn" onClick={retryFailed}>
                    Retry Failed
                  </button>
                  <button className="btn" onClick={saveSnapshot}>
                    Save Snapshot
                  </button>
                </div>
              </div>
            ) : (
              <div className="muted">No active job</div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="hd">Log Settings</div>
          <div className="bd">
            <div className="form-group">
              <label>Log Lines</label>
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
              <label>
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                />
                Auto-refresh logs
              </label>
            </div>
            
            <div className="links">
              <a className="link-btn" href="/api/download/latest-log">
                Download Logs
              </a>
            </div>
          </div>
        </div>
      </div>

      {jobStatus && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="hd">Batch Results</div>
          <div className="bd">
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>Company</th>
                    <th>Status</th>
                    <th>Output</th>
                    <th>Source</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobStatus.results.map((result, index) => {
                    const parsedOutput = result.output ? parseCellValue(result.output.cellValue) : null
                    return (
                      <tr key={index}>
                        <td>{result.batchNum}</td>
                        <td>{result.company}</td>
                        <td>
                          <div className={getStatusBadge(result.status)}>
                            {result.status}
                          </div>
                        </td>
                        <td>
                          {parsedOutput ? (
                            <div>
                              <div>{parsedOutput.value}</div>
                              {parsedOutput.url && (
                                <a 
                                  href={parsedOutput.url} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  style={{ fontSize: '12px', color: 'var(--brand)' }}
                                >
                                  Source
                                </a>
                              )}
                            </div>
                          ) : (
                            <div className="muted">-</div>
                          )}
                        </td>
                        <td>
                          {result.output?.url ? (
                            <a 
                              href={result.output.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              style={{ fontSize: '12px' }}
                            >
                              {result.output.url.substring(0, 30)}...
                            </a>
                          ) : (
                            <div className="muted">-</div>
                          )}
                        </td>
                        <td>
                          {result.status === 'failed' && (
                            <button 
                              className="btn small"
                              onClick={() => rerunCompany(result.company)}
                            >
                              Rerun
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ marginTop: 16 }}>
        <div className="hd">Live Logs</div>
        <div className="bd">
          <pre style={{ 
            maxHeight: 400, 
            overflow: 'auto', 
            whiteSpace: 'pre-wrap',
            background: 'var(--code-bg)',
            padding: 12,
            borderRadius: 8,
            border: '1px solid var(--border)'
          }}>
            {logs || 'No logs available'}
          </pre>
        </div>
      </div>
    </div>
  )
}
