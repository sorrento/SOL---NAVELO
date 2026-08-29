# 🎬 Ticketator

Plataforma moderna y ágil de reporte y gestión de tickets técnicos con **grabación rápida de clips de pantalla de 10 segundos**, widget flotante **Always-on-Top (Document Picture-in-Picture)**, **tablero Kanban interactivo**, comentarios en **Markdown** y notificaciones por email vía **Resend**.

---

## 🌟 Características Principales

1. **🎬 Grabación Rápida de Clips (10s Máx)**:
   - Captura persistente de pantalla (solicita permiso solo la primera vez).
   - Audio opcional con micrófono y vúmetro de intensidad en tiempo real.
   - Parada automática a los 10 segundos y preview inmediata del clip de vídeo WebM.

2. **🪟 Control Flotante Always-on-Top (Document PiP)**:
   - Ventana flotante que permanece visible sobre cualquier otra pestaña o aplicación.
   - Renderizada directamente con **React Portals** manteniendo sincronización de estado en tiempo real.
   - Permite crear tickets consecutivos sin salir de la pantalla donde ocurre el error.

3. **👥 Sistema Multi-Rol Simulado**:
   - **👤 Usuario 1 (Ana García - Finanzas)**: Solo ve y gestiona sus propios tickets reportados.
   - **👤 Usuario 2 (Carlos Ruiz - Ventas)**: Solo ve y gestiona sus propios tickets reportados.
   - **🛠️ Desarrollador (Dev Team)**: Visualiza la totalidad de los tickets con acceso a herramientas técnicas y cambio de estados.

4. **📋 Tablero Kanban para Desarrolladores**:
   - Soporte **Drag & Drop** ágil entre los 6 estados del ciclo de vida:
     - 📥 **Abierto**
     - 🔍 **En Revisión**
     - ❓ **Requiere Más Info**
     - 🧪 **Validar Usuario**
     - ✅ **Resuelto**
     - 📁 **Cerrado**
   - Alternador entre vista **Tablero Kanban** y **Lista Completa**.

5. **💬 Comentarios en Tiempo Real con Markdown**:
   - Modal de detalle con reproductor del clip de evidencia.
   - Editor con soporte completo de Markdown (**negrita**, `código`, listas, citas) y pestaña de **Vista Previa**.
   - Registro automático en el timeline ante cualquier cambio de estado.

6. **📧 Notificaciones por Email (Resend) & Cloud Functions**:
   - Despacho automático de emails ante creación de ticket, actualización de estado y comentarios.
   - **Gemini Ready**: Módulo backend (`functions/src/gemini_service.ts`) preparado para análisis inteligente y auto-resúmenes con Google Gen AI.

---

## 🏗️ Configuración de Producción en Firebase (`artbpo`)

Este proyecto está configurado para convivir de forma **completamente aislada** dentro del proyecto Firebase `artbpo` mediante multisitio y codebase propio:

- **Proyecto Firebase**: `artbpo`
- **Hosting Site**: `ticketator`
- **Firestore Database**: `ticketator` (Base de datos nombrada)
- **Storage Bucket**: `ticketator` (o `gs://ticketator`)
- **Functions Codebase**: `ticketator-codebase` (prefijadas como `ticketator_*`)

---

## 🔑 Variables de Entorno y Credenciales

Crea un archivo `.env` en la raíz del proyecto para conectar el frontend con tus credenciales de Firebase Console (*Configuración del Proyecto -> General -> Tus apps -> SDK de configuración*):

```env
# .env (Frontend)
VITE_FIREBASE_API_KEY=tu_api_key_aqui
VITE_FIREBASE_AUTH_DOMAIN=artbpo.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=artbpo
VITE_FIREBASE_STORAGE_BUCKET=ticketator
VITE_FIREBASE_MESSAGING_SENDER_ID=tu_sender_id
VITE_FIREBASE_APP_ID=tu_app_id

# Opcional para llamadas directas a Resend desde cliente (si no se usan Functions)
VITE_RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx
```

> **Nota:** Si ejecutas el frontend sin `.env`, la aplicación incluye un mecanismo automático de fallback offline sincronizado en local para que puedas probar la interfaz, el grabador de pantalla y el Kanban inmediatamente.

---

## 🔐 Secretos para Cloud Functions (Backend)

Para que las Cloud Functions despachen emails con Resend o analicen con Gemini, configura los secretos en Firebase CLI:

```bash
# Configurar API Key de Resend
firebase functions:secrets:set RESEND_API_KEY

# Configurar API Key de Gemini (opcional)
firebase functions:secrets:set GEMINI_API_KEY
```

---

## 🚀 Despliegue Automatizado con Script

Hemos incluido un script PowerShell [`deploy.ps1`](./deploy.ps1) que compila el frontend, compila las Cloud Functions de Ticketator y despliega de forma **100% aislada** (sin tocar otras functions de `artbpo`):

### 1. Despliegue Completo (Hosting + Reglas + Functions)
```powershell
.\deploy.ps1
```

### 2. Primera vez con subida automática de Secretos (Resend / Gemini)
```powershell
.\deploy.ps1 -SetSecrets
```

### 3. Desplegar solo Hosting o solo Functions
```powershell
.\deploy.ps1 -OnlyHosting
.\deploy.ps1 -OnlyFunctions
```


---

## 💻 Desarrollo Local (Frontend + Cloud Functions con IA)

Puedes ejecutar el proyecto en local de dos formas:

### Opción A: Solo Frontend (Modo Rápido con Fallback)
```bash
# Iniciar frontend en http://localhost:5173
npm run dev
```

---

### Opción B: Frontend + Emulador de Cloud Functions (Resend & Gemini en Local)

Para probar los triggers de Firestore, el procesamiento automático con **Gemini 3.5** y el envío de emails con **Resend** en tu máquina:

#### 1. Preparar dependencias y variables de backend
Asegúrate de tener instalado el archivo `functions/.env` con tus claves:
```env
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx
GEMINI_API_KEY=AIzaSyxxxxxxxxxxxxxxxxxx
```

#### 2. Terminal 1: Iniciar Emulador de Firebase (Functions + Firestore)
```bash
# Para que las functions capturen los eventos de Firestore en local:
firebase emulators:start --only functions,firestore --project artbpo
```
*Las funciones se levantarán y se conectarán al emulador de Firestore.*


#### 3. Terminal 2: Iniciar Servidor Frontend Vite
```bash
# En la raíz de SOL - TICKETATOR
npm run dev
```

---

## 🛠️ Script de Despliegue a Producción

Para desplegar tanto el frontend como las Cloud Functions aisladas a `artbpo`:

```powershell
.\deploy.ps1
```

