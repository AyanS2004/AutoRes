import subprocess
import threading
import time
import os
import json
import sqlite3
from pathlib import Path
from typing import Optional, List, Dict, Any
from datetime import datetime


class ExtractorProcessManager:
    """
    Manages the lifecycle of the gcc_copilot.py extractor as a subprocess.
    Captures stdout/stderr to an in-memory ring buffer and a log file for UI consumption.
    """

    def __init__(self, project_root: Path) -> None:
        self.project_root = project_root
        self.proc: Optional[subprocess.Popen] = None
        self._stdout_thread: Optional[threading.Thread] = None
        self._stderr_thread: Optional[threading.Thread] = None
        self._log_lock = threading.Lock()
        self._logs: List[str] = []
        self._max_lines = 10000
        self._start_time: Optional[float] = None
        self._exit_code: Optional[int] = None
        self._log_file_path: Optional[Path] = None
        self._current_job_id: Optional[str] = None
        self._job_results: List[Dict[str, Any]] = []
        self._job_lock = threading.Lock()

        logs_dir = self.project_root / "server_logs"
        logs_dir.mkdir(exist_ok=True)
        self.logs_dir = logs_dir
        
        # Initialize job tracking database
        self._init_job_db()

    def _find_chrome_path(self) -> str:
        """Best-effort detection of Chrome/Edge on Windows; fallback to 'chrome' on PATH."""
        candidates = [
            os.path.expandvars(r"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\\Google\\Chrome Beta\\Application\\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\\Google\\Chrome Dev\\Application\\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\\Google\\Chrome SxS\\Application\\chrome.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"),
            os.path.expandvars(r"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"),
            os.path.expandvars(r"%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe"),
        ]
        for p in candidates:
            if p and os.path.isfile(p):
                return p
        return "chrome"

    def _start_chrome_debug(self, port: int = 9222) -> None:
        """Launch a separate Chrome instance with remote debugging.
        Uses a dedicated user data dir to avoid attaching to an existing session that ignores the flag.
        """
        try:
            chrome = self._find_chrome_path()
            creationflags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
            user_data_dir = self.project_root / ".chrome_debug"
            user_data_dir.mkdir(exist_ok=True)
            args = [
                chrome,
                f"--remote-debugging-port={port}",
                f"--user-data-dir={str(user_data_dir)}",
                "--no-first-run",
                "--no-default-browser-check",
                "--new-window",
            ]
            subprocess.Popen(
                args,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=creationflags,
            )
        except Exception:
            # Non-fatal; continue without Chrome if it fails
            pass

    def _append_log(self, line: str) -> None:
        with self._log_lock:
            self._logs.append(line)
            if len(self._logs) > self._max_lines:
                # keep last N lines only
                self._logs = self._logs[-self._max_lines :]
            if self._log_file_path:
                try:
                    with self._log_file_path.open("a", encoding="utf-8", errors="ignore") as f:
                        f.write(line)
                except Exception:
                    pass

    def _reader(self, pipe, prefix: str) -> None:
        for raw in iter(pipe.readline, b""):
            try:
                text = raw.decode("utf-8", errors="replace")
            except Exception:
                try:
                    text = raw.decode(errors="replace")
                except Exception:
                    text = str(raw)
            timestamp = time.strftime("%Y-%m-%d %H:%M:%S")
            self._append_log(f"[{timestamp}] {prefix} {text}")
        pipe.close()

    def start(self) -> Dict:
        if self.proc and self.proc.poll() is None:
            return {"started": False, "reason": "already_running"}

        self._logs = []
        self._exit_code = None
        self._start_time = time.time()
        filename = time.strftime("run_%Y%m%d_%H%M%S.log")
        self._log_file_path = self.logs_dir / filename

        # Chrome auto-launch removed per request

        env = os.environ.copy()
        # Ensure unbuffered output for real-time logs
        cmd = [
            self._python_executable(),
            "-u",
            "gcc_copilot.py",
        ]

        try:
            self.proc = subprocess.Popen(
                cmd,
                cwd=str(self.project_root),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                bufsize=1,
            )
        except FileNotFoundError:
            return {"started": False, "reason": "python_not_found"}
        except Exception as e:
            return {"started": False, "reason": "spawn_failed", "error": str(e)}

        # Reader threads
        assert self.proc.stdout is not None
        assert self.proc.stderr is not None

        self._stdout_thread = threading.Thread(target=self._reader, args=(self.proc.stdout, "[OUT]"), daemon=True)
        self._stderr_thread = threading.Thread(target=self._reader, args=(self.proc.stderr, "[ERR]"), daemon=True)
        self._stdout_thread.start()
        self._stderr_thread.start()

        def _waiter():
            code = self.proc.wait()
            self._exit_code = code
            # Give readers a moment to drain
            time.sleep(0.2)

        threading.Thread(target=_waiter, daemon=True).start()

        return {"started": True, "pid": self.proc.pid, "log_file": str(self._log_file_path)}

    def stop(self) -> Dict:
        if not self.proc or self.proc.poll() is not None:
            return {"stopped": False, "reason": "not_running"}
        try:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        finally:
            code = self.proc.poll()
            self._exit_code = code
        return {"stopped": True, "exit_code": self._exit_code}

    def status(self) -> Dict:
        running = self.proc is not None and self.proc.poll() is None
        elapsed = time.time() - self._start_time if self._start_time else None
        return {
            "running": running,
            "pid": self.proc.pid if running else None,
            "started_at": self._start_time,
            "elapsed_sec": elapsed,
            "exit_code": self._exit_code,
            "log_file": str(self._log_file_path) if self._log_file_path else None,
        }

    def tail_logs(self, lines: int = 500) -> str:
        with self._log_lock:
            if lines <= 0:
                snapshot = self._logs[:]
            else:
                snapshot = self._logs[-lines:]
        return "".join(snapshot)

    def _python_executable(self) -> str:
        # Prefer current interpreter
        return os.environ.get("PYTHON", "python")

    def _init_job_db(self) -> None:
        """Initialize job tracking database"""
        db_path = self.project_root / "jobs.db"
        self.job_db_path = db_path
        
        conn = sqlite3.connect(str(db_path))
        cursor = conn.cursor()
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                status TEXT,
                mode TEXT,
                mapping TEXT,
                rows TEXT,
                start_time TEXT,
                end_time TEXT,
                progress REAL DEFAULT 0,
                total_batches INTEGER DEFAULT 0,
                completed_batches INTEGER DEFAULT 0,
                results TEXT
            )
        ''')
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS batch_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id TEXT,
                batch_num INTEGER,
                company TEXT,
                status TEXT,
                output TEXT,
                log TEXT,
                timestamp TEXT,
                FOREIGN KEY (job_id) REFERENCES jobs (id)
            )
        ''')
        
        conn.commit()
        conn.close()

    def create_job(self, mode: str, mapping: Dict = None, rows: List = None) -> str:
        """Create a new job and return job ID"""
        import uuid
        job_id = str(uuid.uuid4())
        
        conn = sqlite3.connect(str(self.job_db_path))
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO jobs (id, status, mode, mapping, rows, start_time, progress)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (
            job_id,
            'created',
            mode,
            json.dumps(mapping or {}),
            json.dumps(rows or []),
            datetime.now().isoformat(),
            0.0
        ))
        
        conn.commit()
        conn.close()
        
        return job_id

    def get_job_status(self, job_id: str) -> Optional[Dict[str, Any]]:
        """Get job status and results"""
        conn = sqlite3.connect(str(self.job_db_path))
        cursor = conn.cursor()
        
        cursor.execute('SELECT * FROM jobs WHERE id = ?', (job_id,))
        job_row = cursor.fetchone()
        
        if not job_row:
            conn.close()
            return None
        
        # Get column names
        cursor.execute('PRAGMA table_info(jobs)')
        columns = [col[1] for col in cursor.fetchall()]
        
        job_data = dict(zip(columns, job_row))
        
        # Parse JSON fields
        job_data['mapping'] = json.loads(job_data.get('mapping', '{}'))
        job_data['rows'] = json.loads(job_data.get('rows', '[]'))
        job_data['results'] = json.loads(job_data.get('results', '[]'))
        
        # Get batch results
        cursor.execute('''
            SELECT * FROM batch_results 
            WHERE job_id = ? 
            ORDER BY batch_num, timestamp
        ''', (job_id,))
        
        batch_columns = ['id', 'job_id', 'batch_num', 'company', 'status', 'output', 'log', 'timestamp']
        batch_results = []
        
        for row in cursor.fetchall():
            batch_data = dict(zip(batch_columns, row))
            if batch_data['output']:
                batch_data['output'] = json.loads(batch_data['output'])
            batch_results.append(batch_data)
        
        job_data['batch_results'] = batch_results
        
        conn.close()
        return job_data

    def update_job_progress(self, job_id: str, progress: float, status: str = None) -> None:
        """Update job progress"""
        conn = sqlite3.connect(str(self.job_db_path))
        cursor = conn.cursor()
        
        if status:
            cursor.execute('''
                UPDATE jobs 
                SET progress = ?, status = ?, end_time = ?
                WHERE id = ?
            ''', (progress, status, datetime.now().isoformat() if status in ['completed', 'failed'] else None, job_id))
        else:
            cursor.execute('UPDATE jobs SET progress = ? WHERE id = ?', (progress, job_id))
        
        conn.commit()
        conn.close()

    def add_batch_result(self, job_id: str, batch_num: int, company: str, status: str, output: Dict = None, log: str = None) -> None:
        """Add batch result"""
        conn = sqlite3.connect(str(self.job_db_path))
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO batch_results (job_id, batch_num, company, status, output, log, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (
            job_id,
            batch_num,
            company,
            status,
            json.dumps(output) if output else None,
            log,
            datetime.now().isoformat()
        ))
        
        conn.commit()
        conn.close()

    def get_all_jobs(self) -> List[Dict[str, Any]]:
        """Get all jobs"""
        conn = sqlite3.connect(str(self.job_db_path))
        cursor = conn.cursor()
        
        cursor.execute('SELECT * FROM jobs ORDER BY start_time DESC')
        jobs = []
        
        for row in cursor.fetchall():
            cursor.execute('PRAGMA table_info(jobs)')
            columns = [col[1] for col in cursor.fetchall()]
            job_data = dict(zip(columns, row))
            job_data['mapping'] = json.loads(job_data.get('mapping', '{}'))
            job_data['rows'] = json.loads(job_data.get('rows', '[]'))
            jobs.append(job_data)
        
        conn.close()
        return jobs


