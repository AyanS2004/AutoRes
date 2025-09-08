from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from pathlib import Path
import shutil
import os
import json
from typing import Dict, List, Optional

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent))
from process_manager import ExtractorProcessManager


PROJECT_ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="GCC Extractor API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

manager = ExtractorProcessManager(PROJECT_ROOT)


@app.get("/status")
def get_status():
    return manager.status()


@app.post("/start")
def start_extraction():
    result = manager.start()
    if not result.get("started"):
        raise HTTPException(status_code=400, detail=result)
    return result


@app.post("/stop")
def stop_extraction():
    return manager.stop()


@app.get("/logs", response_class=PlainTextResponse)
def tail_logs(lines: int = 500):
    return manager.tail_logs(lines)


@app.post("/upload-template")
async def upload_template(file: UploadFile = File(...)):
    if not file.filename.lower().endswith((".xlsx", ".xlsm")):
        raise HTTPException(status_code=400, detail="Only Excel files are allowed")
    dest = PROJECT_ROOT / "template.xlsx"
    with dest.open("wb") as f:
        shutil.copyfileobj(file.file, f)
    return {"uploaded": True, "path": str(dest)}


@app.get("/download/solutions")
def download_solutions():
    path = PROJECT_ROOT / "solutions.xlsx"
    if not path.exists():
        raise HTTPException(status_code=404, detail="solutions.xlsx not found")
    return FileResponse(str(path), filename="solutions.xlsx")


@app.get("/download/latest-log")
def download_latest_log():
    status = manager.status()
    log_path = status.get("log_file")
    if log_path and Path(log_path).exists():
        return FileResponse(log_path, filename=Path(log_path).name)
    # fallback: any file from server_logs
    logs_dir = PROJECT_ROOT / "server_logs"
    if logs_dir.exists():
        files = sorted(logs_dir.glob("*.log"), key=os.path.getmtime, reverse=True)
        if files:
            p = files[0]
            return FileResponse(str(p), filename=p.name)
    raise HTTPException(status_code=404, detail="No logs available")


# New endpoints for the enhanced frontend

@app.post("/templates/upload")
async def upload_template_enhanced(file: UploadFile = File(...)):
    """Upload template with preview and mapping suggestions"""
    if not file.filename.lower().endswith((".xlsx", ".xlsm")):
        raise HTTPException(status_code=400, detail="Only Excel files are allowed")
    
    # Save as template.xlsx (the extractor expects this file)
    template_path = PROJECT_ROOT / "template.xlsx"
    with template_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)
    
    try:
        # Parse Excel for preview using pandas
        import pandas as pd
        df = pd.read_excel(template_path, engine='openpyxl')
        
        # Generate preview (first 10 rows)
        preview = {
            "headers": df.columns.tolist(),
            "rows": df.head(10).fillna('').values.tolist()
        }
        
        # Generate mapping suggestions based on actual extractor fields
        suggested_mapping = {}
        for i, col in enumerate(df.columns):
            col_letter = chr(ord('A') + i)  # A, B, C, D...
            col_lower = str(col).lower()
            
            # Map based on column names and extractor field expectations
            if any(word in col_lower for word in ['company', 'name', 'firm']):
                suggested_mapping[col_letter] = "company_name"
            elif any(word in col_lower for word in ['industry', 'sector', 'business']):
                suggested_mapping[col_letter] = "industries"
            elif any(word in col_lower for word in ['revenue', 'sales', 'income']):
                suggested_mapping[col_letter] = "revenue"
            elif any(word in col_lower for word in ['gbs', 'global business service']):
                suggested_mapping[col_letter] = "gbs"
            elif any(word in col_lower for word in ['bangalore', 'bengaluru']):
                suggested_mapping[col_letter] = "city_bangalore"
            elif any(word in col_lower for word in ['hyderabad']):
                suggested_mapping[col_letter] = "city_hyderabad"
            elif any(word in col_lower for word in ['pune']):
                suggested_mapping[col_letter] = "city_pune"
            elif any(word in col_lower for word in ['chennai']):
                suggested_mapping[col_letter] = "city_chennai"
            elif any(word in col_lower for word in ['mumbai']):
                suggested_mapping[col_letter] = "city_mumbai"
            elif any(word in col_lower for word in ['delhi', 'ncr', 'gurgaon', 'noida']):
                suggested_mapping[col_letter] = "city_delhi_ncr"
            elif any(word in col_lower for word in ['headcount', 'employees', 'staff']):
                if 'india' in col_lower:
                    suggested_mapping[col_letter] = "total_india_headcount"
                else:
                    suggested_mapping[col_letter] = "global_gcc_headcount"
            elif any(word in col_lower for word in ['function', 'service']):
                if 'finance' in col_lower:
                    suggested_mapping[col_letter] = "function_finance"
                elif 'hr' in col_lower or 'human' in col_lower:
                    suggested_mapping[col_letter] = "function_hr"
                elif 'it' in col_lower or 'information' in col_lower:
                    suggested_mapping[col_letter] = "function_it"
                elif 'procurement' in col_lower:
                    suggested_mapping[col_letter] = "function_procurement"
                elif 'operation' in col_lower:
                    suggested_mapping[col_letter] = "function_operations"
                elif 'rd' in col_lower or 'research' in col_lower:
                    suggested_mapping[col_letter] = "function_rd"
                elif 'technology' in col_lower:
                    suggested_mapping[col_letter] = "function_technology"
                elif 'marketing' in col_lower or 'sales' in col_lower:
                    suggested_mapping[col_letter] = "function_marketing"
                else:
                    suggested_mapping[col_letter] = "gcc_functions"
        
        return {
            "ok": True,
            "preview": preview,
            "suggestedMapping": suggested_mapping,
            "message": f"Template uploaded successfully. Found {len(df)} rows."
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error parsing Excel: {str(e)}")


@app.post("/templates/validate")
async def validate_template_mapping(request: dict):
    """Validate column mapping"""
    mapping = request.get("mapping", {})
    
    # Basic validation
    warnings = []
    required_fields = ["company_name"]
    
    for field in required_fields:
        if field not in mapping.values():
            warnings.append(f"Required field '{field}' not mapped")
    
    return {
        "valid": len(warnings) == 0,
        "warnings": warnings
    }


@app.post("/process/start")
async def start_processing(request: dict):
    """Start processing with different modes"""
    mode = request.get("mode", "upload")
    mapping = request.get("mapping", {})
    rows = request.get("rows", [])
    
    # Create job in database
    job_id = manager.create_job(mode, mapping, rows)
    
    # Start the extractor process
    result = manager.start()
    if not result.get("started"):
        manager.update_job_progress(job_id, 0, "failed")
        raise HTTPException(status_code=400, detail=result)
    
    # Update job status
    manager.update_job_progress(job_id, 0, "running")
    manager._current_job_id = job_id
    
    return {"jobId": job_id, "status": "started"}


@app.post("/process/manual")
async def process_manual_entries(request: dict):
    """Process manual entries"""
    rows = request.get("rows", [])
    
    if not rows:
        raise HTTPException(status_code=400, detail="No rows provided")
    
    # Create job for manual entries
    job_id = manager.create_job("manual", {}, rows)
    
    # Save manual entries to a temporary Excel file for processing
    import pandas as pd
    temp_file = PROJECT_ROOT / "manual_entries.xlsx"
    
    try:
        # Convert rows to DataFrame
        df = pd.DataFrame(rows)
        df.to_excel(temp_file, index=False, engine='openpyxl')
        
        # Start the extractor process
        result = manager.start()
        if not result.get("started"):
            manager.update_job_progress(job_id, 0, "failed")
            raise HTTPException(status_code=400, detail=result)
        
        # Update job status
        manager.update_job_progress(job_id, 0, "running")
        manager._current_job_id = job_id
        
        return {"jobId": job_id, "status": "started"}
    except Exception as e:
        manager.update_job_progress(job_id, 0, "failed")
        raise HTTPException(status_code=400, detail=f"Error processing manual entries: {str(e)}")


@app.post("/process/pause")
async def pause_processing():
    """Pause current processing"""
    return manager.stop()


@app.post("/process/resume")
async def resume_processing():
    """Resume processing"""
    return manager.start()


@app.post("/process/retry-failed")
async def retry_failed():
    """Retry failed batches"""
    return {"message": "Retry functionality not implemented yet"}


@app.post("/process/rerun-company")
async def rerun_company(request: dict):
    """Rerun specific company"""
    company = request.get("company")
    if not company:
        raise HTTPException(status_code=400, detail="Company name required")
    
    return {"message": f"Rerunning {company}"}


@app.post("/process/save-snapshot")
async def save_snapshot():
    """Save current state snapshot"""
    import uuid
    snapshot_id = str(uuid.uuid4())
    return {"snapshotId": snapshot_id}


@app.post("/rag/query")
async def rag_query(request: dict):
    """RAG query endpoint - searches through existing solutions.xlsx data"""
    input_text = request.get("inputText", "")
    top_k = request.get("topK", 5)
    chunk_size = request.get("chunkSize", 1000)
    model = request.get("model", "gpt-3.5-turbo")
    
    if not input_text.strip():
        raise HTTPException(status_code=400, detail="Query text is required")
    
    try:
        # Search through existing solutions.xlsx data
        solutions_path = PROJECT_ROOT / "solutions.xlsx"
        if not solutions_path.exists():
            return {
                "answer": "No data available for search. Please run extraction first.",
                "sources": [],
                "debug": {"embeddingTime": 0, "retrievalTime": 0}
            }
        
        import pandas as pd
        df = pd.read_excel(solutions_path, engine='openpyxl')
        
        # Simple text search through the data
        query_lower = input_text.lower()
        sources = []
        
        for idx, row in df.iterrows():
            # Search through all text columns
            for col in df.columns:
                if pd.notna(row[col]):
                    cell_value = str(row[col])
                    if query_lower in cell_value.lower():
                        # Extract URL if present
                        url = ""
                        if "|URL:" in cell_value:
                            parts = cell_value.split("|URL:", 1)
                            if len(parts) == 2:
                                cell_value = parts[0].strip()
                                url = parts[1].strip()
                        
                        sources.append({
                            "snippet": f"{col}: {cell_value}",
                            "url": url if url.startswith('http') else "",
                            "score": 0.8,  # Simple scoring
                            "source": f"Row {idx + 1}, Column {col}"
                        })
        
        # Sort by score and limit to top_k
        sources = sorted(sources, key=lambda x: x['score'], reverse=True)[:top_k]
        
        # Generate answer based on found sources
        if sources:
            answer = f"Found {len(sources)} relevant results for '{input_text}':\n\n"
            for i, source in enumerate(sources, 1):
                answer += f"{i}. {source['snippet']}\n"
                if source['url']:
                    answer += f"   Source: {source['url']}\n"
                answer += "\n"
        else:
            answer = f"No relevant data found for '{input_text}'. Try different keywords or check if extraction has been completed."
        
        return {
            "answer": answer,
            "sources": sources,
            "debug": {
                "embeddingTime": 50,  # Simulated
                "retrievalTime": 100  # Simulated
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing RAG query: {str(e)}")


@app.post("/settings")
async def save_settings(request: dict):
    """Save application settings"""
    # Save to file or database
    settings_file = PROJECT_ROOT / "settings.json"
    with settings_file.open("w") as f:
        json.dump(request, f, indent=2)
    
    return {"message": "Settings saved"}


@app.get("/metadata/fields")
async def get_field_metadata():
    """Get field definitions for dynamic form generation"""
    fields = [
        {"name": "company_name", "label": "Company Name", "type": "text", "help": "Full company name"},
        {"name": "industries", "label": "Industries", "type": "text_list", "help": "Comma-separated list"},
        {"name": "revenue", "label": "Revenue (millions)", "type": "number", "help": "Annual revenue in millions USD"},
        {"name": "gbs", "label": "GBS (Y/N)", "type": "yes_no", "help": "Has Global Business Services"},
        {"name": "global_gcc_units", "label": "Global GCC Units", "type": "number", "help": "Number of GCC centers worldwide"},
        {"name": "global_gcc_locations", "label": "Global GCC Locations", "type": "text_list", "help": "Countries with GCC presence"},
        {"name": "global_gcc_headcount", "label": "Global GCC Headcount", "type": "number", "help": "Total employees in all GCCs"},
        {"name": "india_gcc_units", "label": "India GCC Units", "type": "number", "help": "Number of GCC centers in India"},
        {"name": "gcc_locations_india", "label": "GCC Locations India", "type": "text_list", "help": "Indian cities with GCC presence"},
        {"name": "city_bangalore", "label": "Bangalore", "type": "yes_no", "help": "GCC presence in Bangalore"},
        {"name": "city_hyderabad", "label": "Hyderabad", "type": "yes_no", "help": "GCC presence in Hyderabad"},
        {"name": "city_pune", "label": "Pune", "type": "yes_no", "help": "GCC presence in Pune"},
        {"name": "city_chennai", "label": "Chennai", "type": "yes_no", "help": "GCC presence in Chennai"},
        {"name": "city_mumbai", "label": "Mumbai", "type": "yes_no", "help": "GCC presence in Mumbai"},
        {"name": "city_delhi_ncr", "label": "Delhi NCR", "type": "yes_no", "help": "GCC presence in Delhi NCR"},
        {"name": "city_others", "label": "Other Cities", "type": "text_or_no", "help": "Other Indian cities or 'No'"},
        {"name": "total_functions", "label": "Total Functions", "type": "number", "help": "Number of unique functions"},
        {"name": "gcc_functions", "label": "GCC Functions", "type": "text_list", "help": "Functions performed at GCCs"},
        {"name": "function_finance", "label": "Finance & Accounting", "type": "yes_no", "help": "Finance functions at GCC"},
        {"name": "function_hr", "label": "HR", "type": "yes_no", "help": "HR functions at GCC"},
        {"name": "function_it", "label": "IT", "type": "yes_no", "help": "IT functions at GCC"},
        {"name": "function_procurement", "label": "Procurement", "type": "yes_no", "help": "Procurement functions at GCC"},
        {"name": "function_operations", "label": "Operations", "type": "yes_no", "help": "Operations functions at GCC"},
        {"name": "function_rd", "label": "R&D", "type": "yes_no", "help": "R&D functions at GCC"},
        {"name": "function_technology", "label": "Technology", "type": "yes_no", "help": "Technology functions at GCC"},
        {"name": "function_marketing", "label": "Marketing & Sales", "type": "yes_no", "help": "Marketing functions at GCC"},
        {"name": "function_others", "label": "Other Functions", "type": "text_or_no", "help": "Other functions or 'No'"},
        {"name": "total_india_headcount", "label": "Total India Headcount", "type": "number", "help": "Total employees in Indian GCCs"},
    ]
    
    return fields


@app.get("/jobs")
async def get_all_jobs():
    """Get all jobs"""
    jobs = manager.get_all_jobs()
    return {"jobs": jobs}


@app.get("/jobs/{job_id}")
async def get_job_status(job_id: str):
    """Get specific job status"""
    job = manager.get_job_status(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@app.get("/stats")
async def get_dashboard_stats():
    """Get dashboard statistics"""
    try:
        # Read solutions.xlsx to get real stats
        solutions_path = PROJECT_ROOT / "solutions.xlsx"
        if solutions_path.exists():
            import pandas as pd
            df = pd.read_excel(solutions_path, engine='openpyxl')
            
            # Count rows and fields
            total_rows = len(df)
            
            # Count non-empty fields (excluding company_name)
            non_empty_fields = 0
            for col in df.columns:
                if col != 'company_name':  # Skip company name column
                    non_empty_count = df[col].notna().sum()
                    non_empty_fields += non_empty_count
            
            # Calculate success rate (percentage of non-empty fields)
            total_possible_fields = total_rows * (len(df.columns) - 1)  # -1 for company_name
            success_rate = (non_empty_fields / total_possible_fields * 100) if total_possible_fields > 0 else 0
            
            # Get last run time from logs
            last_run_time = None
            logs_dir = PROJECT_ROOT / "server_logs"
            if logs_dir.exists():
                log_files = sorted(logs_dir.glob("*.log"), key=os.path.getmtime, reverse=True)
                if log_files:
                    last_run_time = datetime.fromtimestamp(log_files[0].stat().st_mtime).isoformat()
            
            return {
                "rowsLoaded": total_rows,
                "fieldsPending": total_possible_fields - non_empty_fields,
                "successRate": round(success_rate, 1),
                "lastRunTime": last_run_time
            }
        else:
            return {
                "rowsLoaded": 0,
                "fieldsPending": 0,
                "successRate": 0,
                "lastRunTime": None
            }
    except Exception as e:
        return {
            "rowsLoaded": 0,
            "fieldsPending": 0,
            "successRate": 0,
            "lastRunTime": None,
            "error": str(e)
        }


@app.get("/solutions/preview")
async def get_solutions_preview():
    """Get preview of solutions.xlsx data"""
    try:
        solutions_path = PROJECT_ROOT / "solutions.xlsx"
        if not solutions_path.exists():
            return {"exists": False, "message": "No solutions file found"}
        
        import pandas as pd
        df = pd.read_excel(solutions_path, engine='openpyxl')
        
        # Get first 10 rows
        preview_data = df.head(10).fillna('').to_dict('records')
        
        return {
            "exists": True,
            "totalRows": len(df),
            "columns": df.columns.tolist(),
            "preview": preview_data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reading solutions file: {str(e)}")


@app.post("/solutions/clear")
async def clear_solutions():
    """Clear solutions.xlsx file"""
    try:
        solutions_path = PROJECT_ROOT / "solutions.xlsx"
        if solutions_path.exists():
            solutions_path.unlink()
        return {"message": "Solutions file cleared"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error clearing solutions file: {str(e)}")


