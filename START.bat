@echo off
setlocal
cd /d "%~dp0"
if not exist ".env.local" (
  copy /y ".env.example" ".env.local" >nul
  echo Criei .env.local com campos de exemplo. Preencha Discord e API para ativar login e dados reais.
)
if not exist "node_modules" (
  echo Instalando dependencias do site...
  call npm install
  if errorlevel 1 goto :error
)
echo Iniciando o site em http://localhost:3001
call npm run dev -- --port 3001
exit /b %errorlevel%

:error
echo Nao foi possivel instalar as dependencias.
pause
exit /b 1
