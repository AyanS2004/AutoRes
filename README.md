# GCC Data Extractor - Production Ready

A professional Python-based web scraping tool for extracting Global Capability Center (GCC) data from company websites, with a modern React frontend for monitoring and control.

## 🚀 Features

- **Automated Data Extraction**: Scrapes company websites for GCC information
- **Excel Integration**: Reads from `template.xlsx` and writes to `solutions.xlsx`
- **Modern Web Interface**: React frontend with professional design
- **Real-time Monitoring**: Live log streaming and progress tracking
- **Manual Data Entry**: Dynamic forms for manual data input
- **RAG/QA System**: Search and query extracted data
- **Resume Capability**: Can resume from specific companies if interrupted
- **Job Tracking**: SQLite database for persistent job management

## 📋 Quick Start (For Presentation)

### 1. Start Chrome with debugging enabled
```bash
chrome --remote-debugging-port=9222
```

### 2. Start the backend API server
```bash
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

### 3. Start the frontend development server
```bash
cd frontend
npm run dev -- --port 5174
```

### 4. Access the application
- **Frontend**: http://localhost:5174
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

## 🎯 Presentation Demo Flow

1. **Dashboard**: Shows real-time statistics and system status
2. **Upload Template**: Upload Excel file with company data
3. **Manual Entry**: Add companies manually using dynamic forms
4. **RAG/QA**: Search through extracted data
5. **Processing Console**: Monitor extraction progress
6. **Settings**: Configure system parameters
7. **Logs**: View detailed extraction logs

## 📊 Sample Data Included

The system comes with sample data for demonstration:
- `template.xlsx`: Sample input with 5 major tech companies
- `solutions.xlsx`: Sample processed output data

## 🏗️ Architecture

```
AcadProj1/
├── gcc_copilot.py          # Main extraction script
├── template.xlsx           # Input Excel file (sample included)
├── solutions.xlsx          # Output Excel file (sample included)
├── jobs.db                 # SQLite database for job tracking
├── backend/
│   ├── main.py            # FastAPI server with real endpoints
│   └── process_manager.py # Process management with job tracking
├── frontend/
│   ├── src/
│   │   ├── ui/
│   │   │   ├── App.tsx
│   │   │   ├── pages/     # All pages with real functionality
│   │   │   └── components/
│   │   └── styles.css     # Professional design system
│   └── package.json
└── requirements.txt
```

## 🔧 API Endpoints (All Real)

### Core Operations
- `GET /status` - Get extractor status
- `POST /start` - Start extraction
- `POST /stop` - Stop extraction
- `GET /logs` - Get extraction logs

### Template Management
- `POST /templates/upload` - Upload Excel template
- `POST /templates/validate` - Validate column mapping

### Processing
- `POST /process/start` - Start processing with job tracking
- `POST /process/manual` - Process manual entries
- `POST /process/pause` - Pause processing
- `POST /process/resume` - Resume processing

### Data & Analytics
- `GET /stats` - Get dashboard statistics
- `GET /solutions/preview` - Preview processed data
- `POST /rag/query` - Search extracted data
- `GET /metadata/fields` - Get field definitions

### Job Management
- `GET /jobs` - Get all jobs
- `GET /jobs/{job_id}` - Get specific job status

## 🎨 Design System

- **8px Grid System**: Consistent spacing throughout
- **Typography Scale**: Professional font hierarchy
- **Color System**: Modern dark/light theme support
- **Component Library**: Reusable UI components
- **Responsive Design**: Works on all screen sizes

## 🔒 Production Ready Features

- **Real Data Processing**: No mock data, all endpoints functional
- **Error Handling**: Comprehensive error handling and user feedback
- **Job Persistence**: SQLite database for job tracking
- **File Management**: Proper file upload and processing
- **Log Management**: Structured logging with filtering
- **Settings Persistence**: User preferences saved to localStorage

## 🚀 For Your Presentation Tomorrow

1. **Start all services** using the Quick Start commands above
2. **Navigate to Dashboard** to show real-time statistics
3. **Upload Template** to demonstrate Excel file processing
4. **Use Manual Entry** to show dynamic form generation
5. **Try RAG/QA** to search through sample data
6. **Monitor Processing** in the console
7. **Show Settings** for configuration options

The application is fully functional with real data processing capabilities and professional UI design.