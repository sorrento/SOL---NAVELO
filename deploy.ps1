<#
.SYNOPSIS
  Script de despliegue simplificado para Ticketator (Frontend + Cloud Functions)
.DESCRIPTION
  - Compila el frontend (Vite + React + TS).
  - Compila el backend (Cloud Functions).
  - Despliega hosting 'ticketator', reglas y 'ticketator-codebase' usando functions/.env directamente.
#>

param(
  [switch]$OnlyHosting,
  [switch]$OnlyFunctions,
  [switch]$SkipTests
)

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "🎬 TICKETATOR - DESPLIEGUE A FIREBASE" -ForegroundColor Cyan
Write-Host "Proyecto: artbpo | Sitio: ticketator" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# 0. Ejecutar Tests Unitarios
if (-not $SkipTests) {
  Write-Host "`n🧪 Ejecutando suite de tests (npm test)..." -ForegroundColor Yellow
  npm test
  if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Los tests fallaron. Despliegue abortado." -ForegroundColor Red
    exit 1
  }
  Write-Host "✅ Tests aprobados" -ForegroundColor Green
}

# Limpiar variable GOOGLE_APPLICATION_CREDENTIALS si apunta a un archivo que ya no existe
if ($env:GOOGLE_APPLICATION_CREDENTIALS -and -not (Test-Path $env:GOOGLE_APPLICATION_CREDENTIALS)) {
  Write-Host "⚠️ Limpiando GOOGLE_APPLICATION_CREDENTIALS rota ($env:GOOGLE_APPLICATION_CREDENTIALS)..." -ForegroundColor DarkYellow
  $env:GOOGLE_APPLICATION_CREDENTIALS = ""
}

# 1. Compilar Frontend
if (-not $OnlyFunctions) {
  Write-Host "`n📦 Compilando Frontend (Vite + React + TS)..." -ForegroundColor Yellow
  npm run build
  if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error en la compilación del frontend." -ForegroundColor Red
    exit 1
  }
  Write-Host "✅ Frontend compilado en /dist" -ForegroundColor Green
}

# 2. Compilar Backend Functions
if (-not $OnlyHosting) {
  Write-Host "`n⚙️ Compilando Cloud Functions de Ticketator..." -ForegroundColor Yellow
  Push-Location functions
  try {
    if (-not (Test-Path "node_modules")) {
      Write-Host "Instalando dependencias de functions..." -ForegroundColor DarkYellow
      npm install
    }
    npm run build
    if ($LASTEXITCODE -ne 0) {
      Write-Host "❌ Error en la compilación de functions." -ForegroundColor Red
      exit 1
    }
  } finally {
    Pop-Location
  }
  Write-Host "✅ Functions compiladas en functions/lib" -ForegroundColor Green
}

# 3. Despliegue Aislado a Firebase (Las functions leen automáticamente functions/.env)
Write-Host "`n🚀 Desplegando en Firebase (artbpo)..." -ForegroundColor Yellow

$env:FUNCTIONS_DISCOVERY_TIMEOUT_TICKETS = "60000"
$env:FIREBASE_FUNCTIONS_DISCOVERY_TIMEOUT = "60000"

if ($OnlyHosting) {
  firebase deploy --only hosting:ticketator --project artbpo
} elseif ($OnlyFunctions) {
  firebase deploy --only functions:ticketator-codebase --project artbpo
} else {
  firebase deploy --only hosting:ticketator,firestore,storage,functions:ticketator-codebase --project artbpo
}

if ($LASTEXITCODE -eq 0) {
  $appVersion = "v" + (Get-Content -Raw "package.json" | ConvertFrom-Json).version
  Write-Host "`n🎉 ¡DESPLIEGUE COMPLETADO CON ÉXITO!" -ForegroundColor Green
  Write-Host "🏷️  Versión Desplegada: $appVersion" -ForegroundColor Magenta
  Write-Host "🌐 URL de Producción: https://ticketator.web.app" -ForegroundColor Cyan
} else {
  Write-Host "`n❌ Ocurrió un problema durante el despliegue." -ForegroundColor Red
}
