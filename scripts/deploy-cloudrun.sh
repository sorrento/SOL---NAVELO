#!/usr/bin/env bash
set -e

PROJECT="${1:-artbpo}"
REGION="${2:-us-central1}"

echo "================================================="
echo "🚀 TICKETATOR - DESPLIEGUE CLOUD RUN (BASH)"
echo "Proyecto: $PROJECT | Región: $REGION"
echo "================================================="

# Validar gcloud
if ! command -v gcloud &> /dev/null; then
    echo "❌ Error: gcloud CLI no está instalado."
    exit 1
fi

gcloud config set project "$PROJECT" --quiet
gcloud config set run/region "$REGION" --quiet

echo "🔌 Verificando servicios requeridos de Google Cloud..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --project "$PROJECT" --quiet

# 1. Desplegar API
echo ""
echo "📦 Desplegando API (ticketator-api)..."
cd api

# Cargar variables de entorno si existe .env
ENV_VARS="NODE_ENV=production,FIREBASE_PROJECT_ID=$PROJECT"
if [ -f .env ]; then
  while IFS='=' read -r key val || [ -n "$key" ]; do
    key=$(echo "$key" | tr -d '\r' | xargs)
    val=$(echo "$val" | tr -d '\r' | xargs)
    case "$key" in
      RESEND_API_KEY|GEMINI_API_KEY|GEMINI_MODEL|DEV_ADMIN_EMAIL)
        ENV_VARS="$ENV_VARS,$key=$val"
        ;;
    esac
  done < .env
fi

gcloud run deploy ticketator-api \
  --source . \
  --project "$PROJECT" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --set-env-vars "$ENV_VARS" \
  --quiet

API_URL=$(gcloud run services describe ticketator-api --project "$PROJECT" --region "$REGION" --format "value(status.url)")
echo "✅ API desplegada en: $API_URL"

cd ..

# 2. Desplegar MCP
echo ""
echo "🤖 Desplegando MCP Server (ticketator-mcp)..."
cd mcp-server

gcloud run deploy ticketator-mcp \
  --source . \
  --project "$PROJECT" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,MCP_TRANSPORT=sse,TICKETATOR_API_URL=$API_URL/api/v1" \
  --quiet

MCP_URL=$(gcloud run services describe ticketator-mcp --project "$PROJECT" --region "$REGION" --format "value(status.url)")
echo "✅ MCP Server desplegado en: $MCP_URL"
echo "📡 Endpoint SSE: $MCP_URL/sse"

cd ..

echo ""
echo "🎉 ¡Despliegue finalizado exitosamente!"
