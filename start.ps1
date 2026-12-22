# 백엔드(8000)와 프론트엔드(5173)를 각각 새 창에서 실행한다.
$root = $PSScriptRoot
Start-Process powershell -WorkingDirectory $root -ArgumentList '-NoExit', '-Command', 'backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --port 8000'
Start-Process powershell -WorkingDirectory "$root\frontend" -ArgumentList '-NoExit', '-Command', 'npm run dev -- --port 5173 --open'
