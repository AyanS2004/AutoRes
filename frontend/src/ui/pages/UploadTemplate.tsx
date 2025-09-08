import React, { useState, useCallback } from 'react'
import * as XLSX from 'xlsx'
import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

interface ExcelData {
  headers: string[]
  rows: any[][]
}

interface ColumnMapping {
  [columnIndex: string]: string
}

// Extractor field definitions from the Python script
const EXTRACTOR_FIELDS = [
  { name: 'company_name', label: 'Company Name', type: 'text', required: true },
  { name: 'industries', label: 'Industries', type: 'text_list' },
  { name: 'revenue', label: 'Revenue (millions)', type: 'number' },
  { name: 'gbs', label: 'GBS (Y/N)', type: 'yes_no' },
  { name: 'global_gcc_units', label: 'Global GCC Units', type: 'number' },
  { name: 'global_gcc_locations', label: 'Global GCC Locations', type: 'text_list' },
  { name: 'global_gcc_headcount', label: 'Global GCC Headcount', type: 'number' },
  { name: 'india_gcc_units', label: 'India GCC Units', type: 'number' },
  { name: 'gcc_locations_india', label: 'GCC Locations India', type: 'text_list' },
  { name: 'city_bangalore', label: 'Bangalore', type: 'yes_no' },
  { name: 'city_hyderabad', label: 'Hyderabad', type: 'yes_no' },
  { name: 'city_pune', label: 'Pune', type: 'yes_no' },
  { name: 'city_chennai', label: 'Chennai', type: 'yes_no' },
  { name: 'city_mumbai', label: 'Mumbai', type: 'yes_no' },
  { name: 'city_delhi_ncr', label: 'Delhi NCR', type: 'yes_no' },
  { name: 'city_others', label: 'Other Cities', type: 'text_or_no' },
  { name: 'total_functions', label: 'Total Functions', type: 'number' },
  { name: 'gcc_functions', label: 'GCC Functions', type: 'text_list' },
  { name: 'function_finance', label: 'Finance & Accounting', type: 'yes_no' },
  { name: 'function_hr', label: 'HR', type: 'yes_no' },
  { name: 'function_it', label: 'IT', type: 'yes_no' },
  { name: 'function_procurement', label: 'Procurement', type: 'yes_no' },
  { name: 'function_operations', label: 'Operations', type: 'yes_no' },
  { name: 'function_rd', label: 'R&D', type: 'yes_no' },
  { name: 'function_technology', label: 'Technology', type: 'yes_no' },
  { name: 'function_marketing', label: 'Marketing & Sales', type: 'yes_no' },
  { name: 'function_others', label: 'Other Functions', type: 'text_or_no' },
  { name: 'total_india_headcount', label: 'Total India Headcount', type: 'number' },
]

const SKIP_COLUMNS = ['K4', 'U4', 'AF4'] // Temporary reference columns

export const UploadTemplate: React.FC = () => {
  const [excelData, setExcelData] = useState<ExcelData | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>({})
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const handleFile = useCallback((file: File) => {
    setSelectedFile(file)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        
        // Convert to array of arrays
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' })
        
        if (jsonData.length === 0) {
          alert('Excel file appears to be empty')
          return
        }

        const headers = jsonData[0] as string[]
        const rows = jsonData.slice(1, 11) // First 10 rows for preview
        
        setExcelData({ headers, rows })
        
        // Auto-map columns based on header names
        const autoMapping: ColumnMapping = {}
        headers.forEach((header, index) => {
          const columnLetter = XLSX.utils.encode_col(index)
          const lowerHeader = header.toLowerCase()
          
          // Simple heuristic matching
          if (lowerHeader.includes('company') || lowerHeader.includes('name')) {
            autoMapping[columnLetter] = 'company_name'
          } else if (lowerHeader.includes('industry')) {
            autoMapping[columnLetter] = 'industries'
          } else if (lowerHeader.includes('revenue')) {
            autoMapping[columnLetter] = 'revenue'
          } else if (lowerHeader.includes('gbs')) {
            autoMapping[columnLetter] = 'gbs'
          } else if (lowerHeader.includes('bangalore') || lowerHeader.includes('bengaluru')) {
            autoMapping[columnLetter] = 'city_bangalore'
          } else if (lowerHeader.includes('hyderabad')) {
            autoMapping[columnLetter] = 'city_hyderabad'
          } else if (lowerHeader.includes('pune')) {
            autoMapping[columnLetter] = 'city_pune'
          } else if (lowerHeader.includes('chennai')) {
            autoMapping[columnLetter] = 'city_chennai'
          } else if (lowerHeader.includes('mumbai')) {
            autoMapping[columnLetter] = 'city_mumbai'
          } else if (lowerHeader.includes('delhi') || lowerHeader.includes('ncr')) {
            autoMapping[columnLetter] = 'city_delhi_ncr'
          }
        })
        
        setMapping(autoMapping)
      } catch (error) {
        console.error('Error parsing Excel file:', error)
        alert('Error parsing Excel file. Please ensure it\'s a valid .xlsx file.')
      }
    }
    reader.readAsArrayBuffer(file)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    
    const files = Array.from(e.dataTransfer.files)
    const excelFile = files.find(file => 
      file.name.toLowerCase().endsWith('.xlsx') || 
      file.name.toLowerCase().endsWith('.xlsm')
    )
    
    if (excelFile) {
      handleFile(excelFile)
    } else {
      alert('Please upload an Excel file (.xlsx or .xlsm)')
    }
  }, [handleFile])

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFile(file)
    }
  }

  const updateMapping = (columnIndex: string, fieldName: string) => {
    setMapping(prev => ({
      ...prev,
      [columnIndex]: fieldName
    }))
  }

  const validateMapping = async () => {
    try {
      const response = await api.post('/templates/validate', { mapping })
      if (response.data.valid) {
        alert('Mapping is valid!')
      } else {
        alert(`Validation warnings: ${response.data.warnings.join(', ')}`)
      }
    } catch (error) {
      console.error('Validation failed:', error)
      alert('Validation failed. Please check your mapping.')
    }
  }

  const startProcessing = async () => {
    setUploading(true)
    try {
      if (!selectedFile) {
        alert('Please select an Excel file first')
        setUploading(false)
        return
      }

      const formData = new FormData()
      formData.append('file', selectedFile)
      await api.post('/templates/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      const response = await api.post('/process/start', {
        mode: 'upload',
        mapping
      })
      alert(`Processing started with job ID: ${response.data.jobId}`)
    } catch (error) {
      console.error('Failed to start processing:', error)
      alert('Failed to start processing')
    } finally {
      setUploading(false)
    }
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
          Upload Template
        </h1>
        <p style={{ 
          color: 'var(--text-secondary)', 
          margin: '0', 
          fontSize: 'var(--text-lg)',
          lineHeight: 'var(--leading-relaxed)'
        }}>
          Upload your Excel template and map columns to extractor fields
        </p>
      </div>
      
      <div className="card">
        <div className="hd">Upload Excel File</div>
        <div className="bd">
          <div 
            className={`file-drop ${dragOver ? 'dragover' : ''}`}
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onClick={() => document.getElementById('file-input')?.click()}
          >
            <div>📁</div>
            <div>Drop Excel file here or click to browse</div>
            <div className="muted">Supports .xlsx and .xlsm files</div>
            <input
              id="file-input"
              type="file"
              accept=".xlsx,.xlsm"
              onChange={handleFileInput}
              style={{ display: 'none' }}
            />
          </div>
        </div>
      </div>

      {excelData && (
        <>
          <div className="card">
            <div className="hd">Excel Preview (First 10 rows)</div>
            <div className="bd">
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      {excelData.headers.map((header, index) => {
                        const columnLetter = XLSX.utils.encode_col(index)
                        const isSkipColumn = SKIP_COLUMNS.includes(columnLetter + '4')
                        return (
                          <th key={index} style={{ 
                            backgroundColor: isSkipColumn ? 'var(--muted)' : undefined,
                            opacity: isSkipColumn ? 0.5 : 1
                          }}>
                            {columnLetter}4: {header}
                            {isSkipColumn && <div className="muted">(Skip)</div>}
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {excelData.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="hd">Column Mapping</div>
            <div className="bd">
              <div className="mapping-editor">
                <div>
                  <h4>Excel Columns</h4>
                  {excelData.headers.map((header, index) => {
                    const columnLetter = XLSX.utils.encode_col(index)
                    const isSkipColumn = SKIP_COLUMNS.includes(columnLetter + '4')
                    return (
                      <div key={index} className="mapping-item" style={{ 
                        opacity: isSkipColumn ? 0.5 : 1 
                      }}>
                        <span className="column">{columnLetter}4</span>
                        <span>{header}</span>
                        {isSkipColumn && <span className="muted">(Skip)</span>}
                      </div>
                    )
                  })}
                </div>
                
                <div>
                  <h4>Extractor Fields</h4>
                  {EXTRACTOR_FIELDS.map((field) => (
                    <div key={field.name} className="mapping-item">
                      <span>{field.label}</span>
                      <select
                        value={Object.keys(mapping).find(key => mapping[key] === field.name) || ''}
                        onChange={(e) => {
                          const columnIndex = e.target.value
                          if (columnIndex) {
                            updateMapping(columnIndex, field.name)
                          } else {
                            // Remove mapping
                            setMapping(prev => {
                              const newMapping = { ...prev }
                              delete newMapping[Object.keys(prev).find(key => prev[key] === field.name) || '']
                              return newMapping
                            })
                          }
                        }}
                      >
                        <option value="">-- Select Column --</option>
                        {excelData.headers.map((_, index) => {
                          const columnLetter = XLSX.utils.encode_col(index)
                          const isSkipColumn = SKIP_COLUMNS.includes(columnLetter + '4')
                          return (
                            <option 
                              key={index} 
                              value={columnLetter}
                              disabled={isSkipColumn}
                            >
                              {columnLetter}4: {excelData.headers[index]}
                            </option>
                          )
                        })}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="controls" style={{ marginTop: 16 }}>
                <button className="btn" onClick={validateMapping}>
                  Validate Mapping
                </button>
                <button 
                  className="btn primary" 
                  onClick={startProcessing}
                  disabled={uploading}
                >
                  {uploading ? 'Starting...' : 'Start Processing'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
