import React, { useState, useEffect } from 'react'
import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

// Field definitions from the extractor
const FIELD_DEFINITIONS = [
  { name: 'company_name', label: 'Company Name', type: 'text', required: true, help: 'Full company name' },
  { name: 'industries', label: 'Industries', type: 'text_list', help: 'Comma-separated list of industries' },
  { name: 'revenue', label: 'Revenue (millions)', type: 'number', help: 'Annual revenue in millions USD' },
  { name: 'gbs', label: 'GBS (Y/N)', type: 'yes_no', help: 'Has Global Business Services' },
  { name: 'global_gcc_units', label: 'Global GCC Units', type: 'number', help: 'Number of GCC centers worldwide' },
  { name: 'global_gcc_locations', label: 'Global GCC Locations', type: 'text_list', help: 'Countries with GCC presence' },
  { name: 'global_gcc_headcount', label: 'Global GCC Headcount', type: 'number', help: 'Total employees in all GCCs' },
  { name: 'india_gcc_units', label: 'India GCC Units', type: 'number', help: 'Number of GCC centers in India' },
  { name: 'gcc_locations_india', label: 'GCC Locations India', type: 'text_list', help: 'Indian cities with GCC presence' },
  { name: 'city_bangalore', label: 'Bangalore', type: 'yes_no', help: 'GCC presence in Bangalore' },
  { name: 'city_hyderabad', label: 'Hyderabad', type: 'yes_no', help: 'GCC presence in Hyderabad' },
  { name: 'city_pune', label: 'Pune', type: 'yes_no', help: 'GCC presence in Pune' },
  { name: 'city_chennai', label: 'Chennai', type: 'yes_no', help: 'GCC presence in Chennai' },
  { name: 'city_mumbai', label: 'Mumbai', type: 'yes_no', help: 'GCC presence in Mumbai' },
  { name: 'city_delhi_ncr', label: 'Delhi NCR', type: 'yes_no', help: 'GCC presence in Delhi NCR' },
  { name: 'city_others', label: 'Other Cities', type: 'text_or_no', help: 'Other Indian cities or "No"' },
  { name: 'total_functions', label: 'Total Functions', type: 'number', help: 'Number of unique functions' },
  { name: 'gcc_functions', label: 'GCC Functions', type: 'text_list', help: 'Functions performed at GCCs' },
  { name: 'function_finance', label: 'Finance & Accounting', type: 'yes_no', help: 'Finance functions at GCC' },
  { name: 'function_hr', label: 'HR', type: 'yes_no', help: 'HR functions at GCC' },
  { name: 'function_it', label: 'IT', type: 'yes_no', help: 'IT functions at GCC' },
  { name: 'function_procurement', label: 'Procurement', type: 'yes_no', help: 'Procurement functions at GCC' },
  { name: 'function_operations', label: 'Operations', type: 'yes_no', help: 'Operations functions at GCC' },
  { name: 'function_rd', label: 'R&D', type: 'yes_no', help: 'R&D functions at GCC' },
  { name: 'function_technology', label: 'Technology', type: 'yes_no', help: 'Technology functions at GCC' },
  { name: 'function_marketing', label: 'Marketing & Sales', type: 'yes_no', help: 'Marketing functions at GCC' },
  { name: 'function_others', label: 'Other Functions', type: 'text_or_no', help: 'Other functions or "No"' },
  { name: 'total_india_headcount', label: 'Total India Headcount', type: 'number', help: 'Total employees in Indian GCCs' },
]

// Group fields for better organization
const FIELD_GROUPS = [
  {
    title: 'Basic Information',
    fields: ['company_name', 'industries', 'revenue', 'gbs']
  },
  {
    title: 'Global GCC Information',
    fields: ['global_gcc_units', 'global_gcc_locations', 'global_gcc_headcount']
  },
  {
    title: 'India GCC Information',
    fields: ['india_gcc_units', 'gcc_locations_india']
  },
  {
    title: 'City Presence',
    fields: ['city_bangalore', 'city_hyderabad', 'city_pune', 'city_chennai', 'city_mumbai', 'city_delhi_ncr', 'city_others']
  },
  {
    title: 'Function Information',
    fields: ['total_functions', 'gcc_functions']
  },
  {
    title: 'Individual Functions',
    fields: ['function_finance', 'function_hr', 'function_it', 'function_procurement', 'function_operations', 'function_rd', 'function_technology', 'function_marketing', 'function_others']
  },
  {
    title: 'India Headcount',
    fields: ['total_india_headcount']
  }
]

interface FormData {
  [key: string]: string
}

interface RowData extends FormData {
  id: string
}

const FIELD_RENDERERS = {
  text: (name: string, value: string, onChange: (value: string) => void, help?: string) => (
    <div className="form-group">
      <input
        type="text"
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter text..."
      />
      {help && <div className="help">{help}</div>}
    </div>
  ),
  
  number: (name: string, value: string, onChange: (value: string) => void, help?: string) => (
    <div className="form-group">
      <input
        type="number"
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        min="0"
        placeholder="Enter number..."
      />
      {help && <div className="help">{help}</div>}
    </div>
  ),
  
  yes_no: (name: string, value: string, onChange: (value: string) => void, help?: string) => (
    <div className="form-group">
      <div className="radio-group">
        <label>
          <input
            type="radio"
            name={name}
            value="Yes"
            checked={value === 'Yes'}
            onChange={(e) => onChange(e.target.value)}
          />
          Yes
        </label>
        <label>
          <input
            type="radio"
            name={name}
            value="No"
            checked={value === 'No'}
            onChange={(e) => onChange(e.target.value)}
          />
          No
        </label>
      </div>
      {help && <div className="help">{help}</div>}
    </div>
  ),
  
  text_list: (name: string, value: string, onChange: (value: string) => void, help?: string) => (
    <div className="form-group">
      <textarea
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter comma-separated values..."
        rows={2}
      />
      {help && <div className="help">{help}</div>}
    </div>
  ),
  
  text_or_no: (name: string, value: string, onChange: (value: string) => void, help?: string) => (
    <div className="form-group">
      <input
        type="text"
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter text or 'No'..."
      />
      {help && <div className="help">{help}</div>}
    </div>
  )
}

export const ManualEntry: React.FC = () => {
  const [rows, setRows] = useState<RowData[]>([])
  const [currentRow, setCurrentRow] = useState<FormData>({})
  const [bulkInput, setBulkInput] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const addRow = () => {
    const newRow: RowData = {
      id: Date.now().toString(),
      ...currentRow
    }
    setRows(prev => [...prev, newRow])
    setCurrentRow({})
  }

  const removeRow = (id: string) => {
    setRows(prev => prev.filter(row => row.id !== id))
  }

  const updateCurrentRow = (field: string, value: string) => {
    setCurrentRow(prev => ({ ...prev, [field]: value }))
  }

  const parseBulkCSV = () => {
    try {
      const lines = bulkInput.trim().split('\n')
      if (lines.length < 2) {
        alert('Please provide at least a header row and one data row')
        return
      }

      const headers = lines[0].split(',').map(h => h.trim())
      const newRows: RowData[] = []

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim())
        const rowData: RowData = { id: Date.now().toString() + i }
        
        headers.forEach((header, index) => {
          const fieldName = FIELD_DEFINITIONS.find(f => 
            f.label.toLowerCase().includes(header.toLowerCase()) ||
            f.name.toLowerCase().includes(header.toLowerCase())
          )?.name
          
          if (fieldName && values[index]) {
            rowData[fieldName] = values[index]
          }
        })
        
        newRows.push(rowData)
      }

      setRows(prev => [...prev, ...newRows])
      setBulkInput('')
      alert(`Added ${newRows.length} rows from CSV`)
    } catch (error) {
      alert('Error parsing CSV. Please check the format.')
    }
  }

  const submitRows = async () => {
    if (rows.length === 0) {
      alert('Please add at least one row')
      return
    }

    setSubmitting(true)
    try {
      const response = await api.post('/process/manual', { rows })
      alert(`Processing started with job ID: ${response.data.jobId}`)
      setRows([])
    } catch (error) {
      console.error('Failed to submit rows:', error)
      alert('Failed to submit rows for processing')
    } finally {
      setSubmitting(false)
    }
  }

  const renderFieldGroup = (group: typeof FIELD_GROUPS[0]) => {
    const fields = group.fields.map(fieldName => 
      FIELD_DEFINITIONS.find(f => f.name === fieldName)
    ).filter(Boolean)

    return (
      <div key={group.title} className="card">
        <div className="hd">{group.title}</div>
        <div className="bd">
          {fields.map(field => {
            const renderer = FIELD_RENDERERS[field?.type as keyof typeof FIELD_RENDERERS] || FIELD_RENDERERS.text
            return (
              <div key={field?.name}>
                <label>{field?.label} {field?.required && <span style={{ color: 'var(--danger)' }}>*</span>}</label>
                {renderer(
                  field?.name || '',
                  currentRow[field?.name || ''] || '',
                  (value) => updateCurrentRow(field?.name || '', value),
                  field?.help
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div>
      <h1>Manual Entry</h1>
      
      <div className="grid">
        <div>
          <h3>Add New Row</h3>
          {FIELD_GROUPS.map(renderFieldGroup)}
          
          <div className="controls" style={{ marginTop: 16 }}>
            <button className="btn primary" onClick={addRow}>
              Add Row
            </button>
            <button className="btn" onClick={() => setCurrentRow({})}>
              Clear Form
            </button>
          </div>
        </div>

        <div>
          <div className="card">
            <div className="hd">Bulk Import (CSV)</div>
            <div className="bd">
              <div className="form-group">
                <label>CSV Data</label>
                <textarea
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder="Paste CSV data here (header row + data rows)..."
                  rows={6}
                />
                <div className="help">
                  First row should contain headers matching field names. 
                  Example: company_name,industries,revenue,gbs
                </div>
              </div>
              <button className="btn" onClick={parseBulkCSV}>
                Parse & Add Rows
              </button>
            </div>
          </div>

          <div className="card">
            <div className="hd">Saved Rows ({rows.length})</div>
            <div className="bd">
              {rows.length === 0 ? (
                <div className="muted">No rows added yet</div>
              ) : (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Company</th>
                        <th>Industries</th>
                        <th>Revenue</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(row => (
                        <tr key={row.id}>
                          <td>{row.company_name || '-'}</td>
                          <td>{row.industries || '-'}</td>
                          <td>{row.revenue || '-'}</td>
                          <td>
                            <button 
                              className="btn small" 
                              onClick={() => removeRow(row.id)}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              
              {rows.length > 0 && (
                <div className="controls" style={{ marginTop: 16 }}>
                  <button 
                    className="btn primary" 
                    onClick={submitRows}
                    disabled={submitting}
                  >
                    {submitting ? 'Submitting...' : `Submit ${rows.length} Rows`}
                  </button>
                  <button className="btn" onClick={() => setRows([])}>
                    Clear All
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
