@echo off
chcp 65001 >nul
echo ============================================
echo   KHT LAPTOP STORE - KHOI DONG HE THONG
echo ============================================
if not exist node_modules (
  echo [1/2] Dang cai dat thu vien Node.js...
  call npm install --no-audit --no-fund
)
echo [2/2] Dang khoi dong may chu tai http://localhost:3000 ...
start "" http://localhost:3000
node src/server.js
