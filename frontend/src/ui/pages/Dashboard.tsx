import React, { useState, useEffect } from 'react'
import { 
  Download, 
  Upload, 
  Activity,
  Database,
  FileText,
  AlertCircle,
  CheckCircle,
  BookOpen,
  Play,
  Users,
  Edit,
  Terminal
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Progress } from '../../components/ui/Progress'
import { Badge } from '../../components/ui/Badge'
import { formatDate, formatNumber } from '../../lib/utils'
import { cn } from '../../lib/utils'
import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

interface DashboardProps {
  status?: any
}

export default function Dashboard({ status }: DashboardProps) {
  const [health, setHealth] = useState<any>(null)
  const [documents, setDocuments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState({
    rowsLoaded: 0,
    fieldsPending: 0,
    successRate: 0,
    lastRunTime: null
  })

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError(null)
        
        // Fetch stats from backend
        try {
          const response = await api.get('/stats')
          setStats(response.data)
        } catch (error) {
          console.error('Failed to fetch stats:', error)
          setStats({
            rowsLoaded: 0,
            fieldsPending: 0,
            successRate: 0,
            lastRunTime: null
          })
        }
        
        // Mock health data
        setHealth({
          status: status?.running ? 'healthy' : 'idle',
          uptime: 86400,
          memory_usage: { percent: 45 },
          model_status: { available: true }
        })
        
        // Mock documents data
        setDocuments([
          {
            id: 1,
            file_name: 'Q4_Report.xlsx',
            file_type: 'Excel',
            chunk_count: stats.rowsLoaded || 25,
            upload_date: stats.lastRunTime || new Date().toISOString()
          }
        ])
      } catch (e) {
        setError('Failed to load dashboard data')
      } finally {
        setLoading(false)
      }
    }
    load()
    const interval = setInterval(load, 30000)
    return () => clearInterval(interval)
  }, [status])

  const systemStatus = status?.running ? 'healthy' : 'idle'
  const uptimeSeconds = health?.uptime || 0
  const uptime = `${Math.floor(uptimeSeconds / 3600)}h ${Math.floor((uptimeSeconds % 3600) / 60)}m`
  const docCount = documents.length

  const handleStartExtraction = async () => {
    try {
      await api.post('/start')
      window.location.reload()
    } catch (error) {
      console.error('Failed to start extraction:', error)
    }
  }

  const handleStopExtraction = async () => {
    try {
      await api.post('/stop')
      window.location.reload()
    } catch (error) {
      console.error('Failed to stop extraction:', error)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Monitor your GCC data extraction progress and system status</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={() => window.location.reload()}>Refresh</Button>
          <Button variant="outline">
            <Upload className="w-4 h-4 mr-2" />
            Upload Template
          </Button>
        </div>
      </div>

      {error && (
        <Card>
          <CardContent>
            <div className="text-red-600 text-sm">{error}</div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">{status?.running ? 'Active' : 'Idle'}</div>
            <p className="text-xs text-muted-foreground">
              {status?.running ? 'Processing' : 'Ready'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rows Loaded</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(stats.rowsLoaded)}</div>
            <p className="text-xs text-muted-foreground">
              {stats.rowsLoaded > 0 ? 'Data available' : 'No data yet'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.successRate}%</div>
            <p className="text-xs text-muted-foreground">
              {stats.successRate >= 80 ? 'Excellent' : stats.successRate >= 50 ? 'Good' : 'Needs attention'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fields Pending</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.fieldsPending}</div>
            <p className="text-xs text-muted-foreground">
              {stats.fieldsPending === 0 ? 'All complete' : 'In progress'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Processing Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Status</span>
                <Badge variant={status?.running ? "default" : "secondary"}>
                  {status?.running ? 'Running' : 'Stopped'}
                </Badge>
              </div>
              
              {status?.running && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Process ID</span>
                    <span className="text-sm">{status.pid}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Elapsed Time</span>
                    <span className="text-sm">
                      {status.elapsed_sec ? `${Math.floor(status.elapsed_sec / 60)}m ${status.elapsed_sec % 60}s` : '0s'}
                    </span>
                  </div>
                </>
              )}
              
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Last Run</span>
                <span className="text-sm">
                  {stats.lastRunTime ? new Date(stats.lastRunTime).toLocaleString() : 'Never'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button 
                className="w-full" 
                onClick={handleStartExtraction}
                disabled={status?.running}
              >
                <Play className="w-4 h-4 mr-2" />
                {status?.running ? 'Processing...' : 'Start Extraction'}
              </Button>
              
              <Button 
                variant="outline" 
                className="w-full"
                onClick={handleStopExtraction}
                disabled={!status?.running}
              >
                Stop Extraction
              </Button>
              
              <div className="flex space-x-2 pt-2">
                <Button variant="outline" size="sm" asChild>
                  <a href="/api/download/solutions">
                    <Download className="w-4 h-4 mr-1" />
                    Solutions
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a href="/api/download/latest-log">
                    <Download className="w-4 h-4 mr-1" />
                    Logs
                  </a>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Getting Started Guide */}
      {stats.rowsLoaded === 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              🚀 Getting Started with GCC Extractor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 border border-border rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Upload className="w-4 h-4 text-blue-500" />
                  <span className="font-medium">1. Upload Template</span>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  Upload your Excel template file to start extracting GCC data.
                </p>
                <Button size="sm" variant="outline" onClick={() => window.location.href = '/upload'}>
                  Upload File
                </Button>
              </div>
              
              <div className="p-4 border border-border rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Edit className="w-4 h-4 text-green-500" />
                  <span className="font-medium">2. Manual Entry</span>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  Enter data manually or configure extraction parameters.
                </p>
                <Button size="sm" variant="outline" onClick={() => window.location.href = '/manual'}>
                  Manual Entry
                </Button>
              </div>
              
              <div className="p-4 border border-border rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Terminal className="w-4 h-4 text-purple-500" />
                  <span className="font-medium">3. Process Data</span>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  Monitor and control the data extraction process.
                </p>
                <Button size="sm" variant="outline" onClick={() => window.location.href = '/console'}>
                  Processing Console
                </Button>
              </div>
            </div>
            
            <div className="mt-4 p-4 bg-muted rounded-lg">
              <h4 className="font-medium mb-2">💡 Quick Tips:</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Supported formats: Excel (.xlsx), CSV (.csv)</li>
                <li>• Maximum file size: 50MB per template</li>
                <li>• Use the RAG/QA feature for intelligent data queries</li>
                <li>• Monitor processing logs for detailed extraction info</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}