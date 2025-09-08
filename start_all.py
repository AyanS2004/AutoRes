import os
import sys
import subprocess
import time
import signal
from pathlib import Path
import threading
import socket


PROJECT_ROOT = Path(__file__).resolve().parent
FRONTEND_DIR = PROJECT_ROOT / "frontend"


def find_chrome_path() -> str:
	"""Best-effort detection of Chrome/Chromium on Windows."""
	common_paths = [
		# Standard Google Chrome
		os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
		os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
		os.path.expandvars(r"%LocalAppData%\Google\Chrome\Application\chrome.exe"),
		# Chrome Beta/Dev/Canary
		os.path.expandvars(r"%LocalAppData%\Google\Chrome Beta\Application\chrome.exe"),
		os.path.expandvars(r"%LocalAppData%\Google\Chrome Dev\Application\chrome.exe"),
		os.path.expandvars(r"%LocalAppData%\Google\Chrome SxS\Application\chrome.exe"),
		# Microsoft Edge as fallback (Chromium-based)
		os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
		os.path.expandvars(r"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
		os.path.expandvars(r"%LocalAppData%\Microsoft\Edge\Application\msedge.exe"),
	]
	for p in common_paths:
		if p and os.path.isfile(p):
			return p
	# Last resort: rely on PATH
	return "chrome"


def start_chrome_debug(port: int = 9222) -> subprocess.Popen:
	chrome_path = find_chrome_path()
	user_data_dir = PROJECT_ROOT / ".chrome_debug"
	user_data_dir.mkdir(exist_ok=True)
	args = [
		chrome_path,
		f"--remote-debugging-port={port}",
		f"--user-data-dir={str(user_data_dir)}",
		"--no-first-run",
		"--no-default-browser-check",
		"--new-window",
		"https://www.perplexity.ai/",
	]
	creationflags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
	return subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=creationflags)


def start_backend(port: int = 8000) -> subprocess.Popen:
	cmd = [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", str(port)]
	creationflags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
	return subprocess.Popen(cmd, cwd=str(PROJECT_ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, creationflags=creationflags)


def start_frontend(port: int = 5174, api_url: str | None = None) -> subprocess.Popen:
	# On Windows, npm is invoked via npm.cmd
	npm_exe = "npm.cmd" if os.name == "nt" else "npm"
	cmd = [npm_exe, "run", "dev", "--", "--port", str(port)]
	creationflags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
	try:
		env = os.environ.copy()
		if api_url:
			env["VITE_API_URL"] = api_url
		return subprocess.Popen(
			cmd,
			cwd=str(FRONTEND_DIR),
			stdout=subprocess.PIPE,
			stderr=subprocess.STDOUT,
			text=True,
			creationflags=creationflags,
			env=env,
		)
	except FileNotFoundError as e:
		raise FileNotFoundError(
			"Failed to start frontend: 'npm' not found on PATH. Install Node.js and ensure npm is available, then run 'npm install' in the frontend directory."
		) from e


def find_free_port(preferred: int, max_tries: int = 10) -> int:
	port = preferred
	for _ in range(max_tries):
		with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
			s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
			try:
				s.bind(("0.0.0.0", port))
				return port
			except OSError:
				port += 1
	# Fallback to OS-chosen port
	with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
		s.bind(("0.0.0.0", 0))
		return s.getsockname()[1]


def stream_output(prefix: str, process: subprocess.Popen):
	try:
		assert process.stdout is not None
		for line in process.stdout:
			print(f"[{prefix}] {line}", end="")
	except Exception:
		pass


def terminate_process(p: subprocess.Popen):
	if p is None:
		return
	try:
		if os.name == "nt":
			# Send CTRL-BREAK to the group if possible, else kill
			try:
				p.send_signal(signal.CTRL_BREAK_EVENT)
				time.sleep(0.5)
			except Exception:
				pass
			p.terminate()
			time.sleep(1)
			if p.poll() is None:
				p.kill()
		else:
			p.terminate()
			time.sleep(1)
			if p.poll() is None:
				p.kill()
	except Exception:
		pass


def main():
	chrome_port = 9222
	api_port = find_free_port(8000)
	web_port = 5174

	print("Starting Chrome with remote debugging...")
	chrome = start_chrome_debug(chrome_port)
	# Wait briefly for DevTools endpoint to be ready
	def _devtools_ready(timeout_s: float = 8.0) -> bool:
		deadline = time.time() + timeout_s
		while time.time() < deadline:
			with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
				s.settimeout(0.5)
				try:
					s.connect(("127.0.0.1", chrome_port))
					return True
				except Exception:
					time.sleep(0.25)
		return False
	if not _devtools_ready():
		print(f"Warning: Chrome DevTools not reachable on 127.0.0.1:{chrome_port} yet. Selenium may fail to attach.")

	print("Starting backend (uvicorn)...")
	backend = start_backend(api_port)
	backend_thread = threading.Thread(target=stream_output, args=("backend", backend), daemon=True)
	backend_thread.start()

	print("Starting frontend (Vite)...")
	frontend = start_frontend(web_port, api_url=f"http://localhost:{api_port}")
	frontend_thread = threading.Thread(target=stream_output, args=("frontend", frontend), daemon=True)
	frontend_thread.start()

	# Give services a moment to boot
	time.sleep(2)
	print(f"\nServices launched:")
	print(f"- Chrome DevTools: http://localhost:{chrome_port}")
	print(f"- Backend API:    http://localhost:{api_port}")
	print(f"- Frontend:       http://localhost:{web_port}\n")

	try:
		# Simple output loop; stream child outputs
		while True:
			if backend.poll() is not None:
				print(f"Backend process exited with code {backend.returncode}.")
				break
			if frontend.poll() is not None:
				print(f"Frontend process exited with code {frontend.returncode}.")
				break
			# Non-blocking small sleep
			time.sleep(0.5)
	except KeyboardInterrupt:
		print("\nShutting down...")
	finally:
		terminate_process(frontend)
		terminate_process(backend)
		terminate_process(chrome)
		print("All processes terminated.")


if __name__ == "__main__":
	main()


