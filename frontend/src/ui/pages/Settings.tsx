import React, { useState, useEffect } from 'react'
import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

interface Settings {
  apiBase: string
  debugPort: number
  batchSize: number
  maxRetries: number
  responseTimeout: number
  ragSettings: {
    vectorDb: string
    embeddingModel: string
    chunkSize: number
    topK: number
  }
}

export const Settings: React.FC = () => {
  const [settings, setSettings] = useState<Settings>({
    apiBase: '/api',
    debugPort: 9222,
    batchSize: 3,
    maxRetries: 3,
    responseTimeout: 120,
    ragSettings: {
      vectorDb: 'chroma',
      embeddingModel: 'text-embedding-ada-002',
      chunkSize: 1000,
      topK: 5
    }
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    // Load settings from localStorage or API
    const savedSettings = localStorage.getItem('gcc-settings')
    if (savedSettings) {
      setSettings(JSON.parse(savedSettings))
    }
  }, [])

  const updateSetting = (key: string, value: any) => {
    setSettings(prev => {
      const newSettings = { ...prev }
      if (key.includes('.')) {
        const [parent, child] = key.split('.')
        newSettings[parent as keyof Settings] = {
          ...newSettings[parent as keyof Settings],
          [child]: value
        }
      } else {
        newSettings[key as keyof Settings] = value
      }
      return newSettings
    })
  }

  const saveSettings = async () => {
    setSaving(true)
    try {
      localStorage.setItem('gcc-settings', JSON.stringify(settings))
      
      // Send to backend if needed
      await api.post('/api/settings', settings)
      
      alert('Settings saved successfully')
    } catch (error) {
      console.error('Failed to save settings:', error)
      alert('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const resetSettings = () => {
    if (confirm('Are you sure you want to reset all settings to defaults?')) {
      setSettings({
        apiBase: '/api',
        debugPort: 9222,
        batchSize: 3,
        maxRetries: 3,
        responseTimeout: 120,
        ragSettings: {
          vectorDb: 'chroma',
          embeddingModel: 'text-embedding-ada-002',
          chunkSize: 1000,
          topK: 5
        }
      })
    }
  }

  const testConnection = async () => {
    try {
      await api.get('/status')
      alert('Connection successful!')
    } catch (error) {
      alert('Connection failed. Please check your settings.')
    }
  }

  return (
    <div>
      <h1>Settings</h1>
      
      <div className="grid">
        <div className="card">
          <div className="hd">Backend Configuration</div>
          <div className="bd">
            <div className="form-group">
              <label>API Base URL</label>
              <input
                type="text"
                value={settings.apiBase}
                onChange={(e) => updateSetting('apiBase', e.target.value)}
                placeholder="/api"
              />
              <div className="help">Base URL for API endpoints</div>
            </div>

            <div className="form-group">
              <label>Chrome Debug Port</label>
              <input
                type="number"
                value={settings.debugPort}
                onChange={(e) => updateSetting('debugPort', Number(e.target.value))}
                min={1024}
                max={65535}
              />
              <div className="help">Port for Chrome remote debugging (default: 9222)</div>
            </div>

            <div className="form-group">
              <label>Batch Size</label>
              <input
                type="number"
                value={settings.batchSize}
                onChange={(e) => updateSetting('batchSize', Number(e.target.value))}
                min={1}
                max={10}
              />
              <div className="help">Number of companies to process in each batch</div>
            </div>

            <div className="form-group">
              <label>Max Retries</label>
              <input
                type="number"
                value={settings.maxRetries}
                onChange={(e) => updateSetting('maxRetries', Number(e.target.value))}
                min={1}
                max={10}
              />
              <div className="help">Maximum retry attempts for failed requests</div>
            </div>

            <div className="form-group">
              <label>Response Timeout (seconds)</label>
              <input
                type="number"
                value={settings.responseTimeout}
                onChange={(e) => updateSetting('responseTimeout', Number(e.target.value))}
                min={30}
                max={300}
              />
              <div className="help">Timeout for waiting for complete responses</div>
            </div>

            <div className="controls">
              <button className="btn" onClick={testConnection}>
                Test Connection
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="hd">RAG Configuration</div>
          <div className="bd">
            <div className="form-group">
              <label>Vector Database</label>
              <select
                value={settings.ragSettings.vectorDb}
                onChange={(e) => updateSetting('ragSettings.vectorDb', e.target.value)}
              >
                <option value="chroma">Chroma</option>
                <option value="pinecone">Pinecone</option>
                <option value="weaviate">Weaviate</option>
                <option value="qdrant">Qdrant</option>
              </select>
            </div>

            <div className="form-group">
              <label>Embedding Model</label>
              <select
                value={settings.ragSettings.embeddingModel}
                onChange={(e) => updateSetting('ragSettings.embeddingModel', e.target.value)}
              >
                <option value="text-embedding-ada-002">OpenAI Ada-002</option>
                <option value="text-embedding-3-small">OpenAI 3-Small</option>
                <option value="text-embedding-3-large">OpenAI 3-Large</option>
                <option value="sentence-transformers/all-MiniLM-L6-v2">Sentence Transformers</option>
              </select>
            </div>

            <div className="form-group">
              <label>Chunk Size</label>
              <input
                type="number"
                value={settings.ragSettings.chunkSize}
                onChange={(e) => updateSetting('ragSettings.chunkSize', Number(e.target.value))}
                min={100}
                max={4000}
              />
              <div className="help">Size of text chunks for embedding</div>
            </div>

            <div className="form-group">
              <label>Top-K Results</label>
              <input
                type="number"
                value={settings.ragSettings.topK}
                onChange={(e) => updateSetting('ragSettings.topK', Number(e.target.value))}
                min={1}
                max={20}
              />
              <div className="help">Number of top results to retrieve</div>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="hd">System Information</div>
        <div className="bd">
          <div className="form-group">
            <label>Current Session</label>
            <div className="muted">
              Session ID: {localStorage.getItem('session-id') || 'Not set'}
            </div>
          </div>

          <div className="form-group">
            <label>Browser</label>
            <div className="muted">
              {navigator.userAgent}
            </div>
          </div>

          <div className="form-group">
            <label>Local Storage</label>
            <div className="muted">
              {localStorage.getItem('gcc-settings') ? 'Settings saved locally' : 'No local settings'}
            </div>
          </div>
        </div>
      </div>

      <div className="controls" style={{ marginTop: 16 }}>
        <button 
          className="btn primary" 
          onClick={saveSettings}
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
        <button className="btn" onClick={resetSettings}>
          Reset to Defaults
        </button>
      </div>
    </div>
  )
}
