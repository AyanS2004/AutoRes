import React, { useState } from 'react'
import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

interface RetrievalResult {
  snippet: string
  url: string
  score: number
  source: string
}

interface RAGResponse {
  answer: string
  sources: RetrievalResult[]
  debug: {
    embeddingTime: number
    retrievalTime: number
  }
}

export const RAGPage: React.FC = () => {
  const [inputText, setInputText] = useState('')
  const [topK, setTopK] = useState(5)
  const [chunkSize, setChunkSize] = useState(1000)
  const [promptTemplate, setPromptTemplate] = useState('')
  const [model, setModel] = useState('gpt-3.5-turbo')
  const [results, setResults] = useState<RAGResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [selectedSources, setSelectedSources] = useState<string[]>([])

  const handleQuery = async () => {
    if (!inputText.trim()) {
      alert('Please enter a query')
      return
    }

    setLoading(true)
    try {
      const response = await api.post('/rag/query', {
        inputText,
        topK,
        chunkSize,
        promptTemplate: promptTemplate || undefined,
        model
      })
      setResults(response.data)
    } catch (error) {
      console.error('RAG query failed:', error)
      alert('Query failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const copyToManualEntry = (fieldName: string, value: string) => {
    // This would integrate with the manual entry page
    // For now, just copy to clipboard
    navigator.clipboard.writeText(value)
    alert(`Copied "${value}" to clipboard for ${fieldName} field`)
  }

  const toggleSource = (url: string) => {
    setSelectedSources(prev => 
      prev.includes(url) 
        ? prev.filter(s => s !== url)
        : [...prev, url]
    )
  }

  return (
    <div>
      <h1>RAG / QA</h1>
      
      <div className="grid-3">
        <div className="card">
          <div className="hd">Input & Configuration</div>
          <div className="bd">
            <div className="form-group">
              <label>Query</label>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask about GCC data, company information, or any related topic..."
                rows={4}
              />
            </div>

            <div className="form-group">
              <label>Top-K Results</label>
              <input
                type="number"
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value))}
                min={1}
                max={20}
              />
            </div>

            <div className="form-group">
              <label>Chunk Size</label>
              <input
                type="number"
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
                min={100}
                max={4000}
              />
            </div>

            <div className="form-group">
              <label>Model</label>
              <select value={model} onChange={(e) => setModel(e.target.value)}>
                <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                <option value="gpt-4">GPT-4</option>
                <option value="claude-3-sonnet">Claude 3 Sonnet</option>
              </select>
            </div>

            <div className="form-group">
              <label>Custom Prompt Template (Optional)</label>
              <textarea
                value={promptTemplate}
                onChange={(e) => setPromptTemplate(e.target.value)}
                placeholder="Override default prompt template..."
                rows={3}
              />
            </div>

            <button 
              className="btn primary" 
              onClick={handleQuery}
              disabled={loading}
            >
              {loading ? 'Searching...' : 'Search'}
            </button>
          </div>
        </div>

        <div className="card">
          <div className="hd">Retrieval Results</div>
          <div className="bd">
            {results ? (
              <div>
                <div className="muted" style={{ marginBottom: 12 }}>
                  Found {results.sources.length} sources in {results.debug.retrievalTime}ms
                </div>
                
                {results.sources.map((source, index) => (
                  <div 
                    key={index} 
                    className="mapping-item" 
                    style={{ 
                      marginBottom: 8, 
                      cursor: 'pointer',
                      backgroundColor: selectedSources.includes(source.url) ? 'var(--brand)' : undefined,
                      color: selectedSources.includes(source.url) ? 'white' : undefined
                    }}
                    onClick={() => toggleSource(source.url)}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: 4 }}>
                        Score: {source.score.toFixed(3)} | {source.source}
                      </div>
                      <div style={{ fontSize: '14px', marginBottom: 4 }}>
                        {source.snippet}
                      </div>
                      <a 
                        href={source.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ 
                          fontSize: '12px', 
                          color: 'var(--brand)',
                          textDecoration: 'none'
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {source.url}
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="muted">No results yet. Enter a query and click Search.</div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="hd">Generated Answer</div>
          <div className="bd">
            {results ? (
              <div>
                <div style={{ 
                  background: 'var(--code-bg)', 
                  padding: 12, 
                  borderRadius: 8, 
                  marginBottom: 12,
                  whiteSpace: 'pre-wrap'
                }}>
                  {results.answer}
                </div>
                
                <div className="muted" style={{ marginBottom: 12 }}>
                  Generated in {results.debug.embeddingTime + results.debug.retrievalTime}ms
                </div>

                <div className="form-group">
                  <label>Copy to Manual Entry</label>
                  <div className="controls">
                    <button 
                      className="btn small"
                      onClick={() => copyToManualEntry('industries', results.answer)}
                    >
                      Copy as Industries
                    </button>
                    <button 
                      className="btn small"
                      onClick={() => copyToManualEntry('gcc_functions', results.answer)}
                    >
                      Copy as Functions
                    </button>
                    <button 
                      className="btn small"
                      onClick={() => copyToManualEntry('city_others', results.answer)}
                    >
                      Copy as Other Cities
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label>Cited Sources</label>
                  <div style={{ fontSize: '12px' }}>
                    {results.sources.map((source, index) => (
                      <div key={index} style={{ marginBottom: 4 }}>
                        [{index + 1}] <a href={source.url} target="_blank" rel="noopener noreferrer">
                          {source.url}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="muted">Answer will appear here after searching.</div>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="hd">Context Sources</div>
        <div className="bd">
          <div className="form-group">
            <label>Available Data Sources</label>
            <div className="controls">
              <button className="btn small">Uploaded Template</button>
              <button className="btn small">Manual Entries</button>
              <button className="btn small">Previous Results</button>
              <button className="btn small">External Documents</button>
            </div>
          </div>
          
          <div className="form-group">
            <label>Upload Additional Documents</label>
            <input type="file" multiple accept=".pdf,.txt,.docx" />
            <div className="help">Upload PDFs, text files, or Word documents for additional context</div>
          </div>
        </div>
      </div>
    </div>
  )
}
