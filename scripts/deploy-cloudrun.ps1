<#
.SYNOPSIS
  Despliega Navelo API y MCP Server en Google Cloud Run.
.DESCRIPTION
  - Construye y despliega la API en Cloud Run usando Cloud Build / Source Deploy.
  - Obtiene la URL de la API desplegada.
  - Inyecta la URL publica de la API en el servicio MCP.
  - Construye y despliega el MCP Server (en modo SSE) en Cloud Run.
  - Soporta banderas para desplegar solo la API (-OnlyApi) o solo el MCP (-OnlyMcp).
.PARAMETER Project
  ID del proyecto de GCP (Por defecto: artbpo).
.PARAMETER Region
  Region de Cloud Run (Por defecto: us-central1).
.PARAMETER AllowUnauthenticated
  Permite invocacion publica (true por defecto para acceso SSE / API Keys).
#>

param(
  [string]$Project = "artbpo",
  [string]$Region = "us-central1",
  [switch]$OnlyApi,
  [switch]$OnlyMcp,
  [switch]$NoAllowUnauthenticated
)

$ErrorActionPreference = "Stop"

Write-Host "=================================================" -ForegroundColor Cyan
Write-Host " NAVELO - DESPLIEGUE CLOUD RUN (GCLOUD)" -ForegroundColor Cyan
Write-Host "Proyecto: $Project | Region: $Region" -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Cyan

# Comprobar gcloud instalado
if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  Write-Host "❌ Error: Google Cloud SDK (gcloud) no esta instalado o no esta en el PATH." -ForegroundColor Red
  exit 1
}

# Configurar proyecto y region por defecto en gcloud
Write-Host "`n Configurando contexto de gcloud..." -ForegroundColor Yellow
gcloud config set project $Project --quiet
gcloud config set run/region $Region --quiet

$authFlag = "--allow-unauthenticated"
if ($NoAllowUnauthenticated) {
  $authFlag = "--no-allow-unauthenticated"
}

# 1. Habilitar APIs necesarias en GCP (si no lo estan ya)
Write-Host "`n Verificando servicios de GCP (Cloud Run, Artifact Registry, Cloud Build, Secret Manager)..." -ForegroundColor Yellow
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com --project $Project --quiet

$apiUrl = ""

# 2. Despliegue de la API
if (-not $OnlyMcp) {
  Write-Host "`n=========================================" -ForegroundColor Magenta
  Write-Host " 1/2: Desplegando Navelo API a Cloud Run..." -ForegroundColor Magenta
  Write-Host "=========================================" -ForegroundColor Magenta

  Push-Location "api"
  try {
    # Leer variables desde api/.env si existen para inyectarlas de forma segura
    $envArgs = @(
      "^;^NODE_ENV=production",
      "FIREBASE_PROJECT_ID=$Project",
      "FIRESTORE_DATABASE=navelo",
      "FIREBASE_STORAGE_BUCKET=navelo1"
    )

    if (Test-Path ".env") {
      Get-Content ".env" | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
          $parts = $line -split "=", 2
          $key = $parts[0].Trim()
          $val = $parts[1].Trim()
          if ($key -in @("GEMINI_MODEL", "DEV_ADMIN_EMAIL", "CORS_ALLOWED_ORIGINS")) {
            $envArgs += "$key=$val"
          }
        }
      }
    }

    $setEnvString = $envArgs -join ";"
    $secretsFlag = "RESEND_API_KEY=RESEND_API_KEY:latest,GEMINI_API_KEY=GEMINI_API_KEY:latest"

    Write-Host "Subiendo codigo y compilando imagen para 'navelo-api'..." -ForegroundColor DarkYellow
    gcloud run deploy navelo-api `
      --source . `
      --project $Project `
      --region $Region `
      --platform managed `
      $authFlag `
      --set-env-vars "$setEnvString" `
      --set-secrets "$secretsFlag" `
      --quiet

    if ($LASTEXITCODE -ne 0) {
      Write-Host "❌ Error al desplegar la API en Cloud Run." -ForegroundColor Red
      exit 1
    }

    $apiUrl = (gcloud run services describe navelo-api --project $Project --region $Region --format "value(status.url)").Trim()
    Write-Host "✅ Navelo API desplegada con exito:" -ForegroundColor Green
    Write-Host "    URL: $apiUrl" -ForegroundColor Cyan
    Write-Host "   🩺 Health Check: $apiUrl/health" -ForegroundColor Cyan
  } finally {
    Pop-Location
  }
}

# Si solo desplegamos MCP y no la API, intentamos obtener la URL de la API existente
if ($OnlyMcp -and -not $apiUrl) {
  try {
    $apiUrl = (gcloud run services describe navelo-api --project $Project --region $Region --format "value(status.url)" 2>$null).Trim()
  } catch {
    $apiUrl = ""
  }
}

# 3. Despliegue del MCP Server
if (-not $OnlyApi) {
  Write-Host "`n=========================================" -ForegroundColor Magenta
  Write-Host " 2/2: Desplegando Navelo MCP Server (SSE) a Cloud Run..." -ForegroundColor Magenta
  Write-Host "=========================================" -ForegroundColor Magenta

  Push-Location "mcp-server"
  try {
    $mcpApiUrl = if ($apiUrl) { "$apiUrl/api/v1" } else { "https://navelo-api-xxxx.run.app/api/v1" }
    
    $mcpEnvArgs = @(
      "^;^NODE_ENV=production",
      "MCP_TRANSPORT=sse",
      "TICKETATOR_API_URL=$mcpApiUrl"
    )

    $mcpSetEnvString = $mcpEnvArgs -join ";"

    Write-Host "Subiendo codigo y compilando contenedor para 'navelo-mcp'..." -ForegroundColor DarkYellow
    Write-Host "Inyectando TICKETATOR_API_URL: $mcpApiUrl" -ForegroundColor Gray

    gcloud run deploy navelo-mcp `
      --source . `
      --project $Project `
      --region $Region `
      --platform managed `
      $authFlag `
      --set-env-vars "$mcpSetEnvString" `
      --quiet

    if ($LASTEXITCODE -ne 0) {
      Write-Host "❌ Error al desplegar el servidor MCP en Cloud Run." -ForegroundColor Red
      exit 1
    }

    $mcpUrl = (gcloud run services describe navelo-mcp --project $Project --region $Region --format "value(status.url)").Trim()
    Write-Host "✅ Navelo MCP Server desplegado con exito:" -ForegroundColor Green
    Write-Host "    URL Base: $mcpUrl" -ForegroundColor Cyan
    Write-Host "    Endpoint SSE: $mcpUrl/sse" -ForegroundColor Cyan
    Write-Host "   🩺 Health Check: $mcpUrl/health" -ForegroundColor Cyan
  } finally {
    Pop-Location
  }
}

Write-Host "`n ¡TODOS LOS SERVICIOS SOLICITADOS SE HAN DESPLEGADO!" -ForegroundColor Green
Write-Host "=================================================" -ForegroundColor Cyan
