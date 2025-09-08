$ErrorActionPreference = "Stop"
python -m pip install -r requirements.txt | Write-Host
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
