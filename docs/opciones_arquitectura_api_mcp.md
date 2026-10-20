# Análisis Comparativo de Arquitectura: API y Servidor MCP para Ticketator

Este documento desglosa en profundidad las **3 decisiones clave** que debes tomar para montar la API y el servidor MCP de Ticketator. Analizamos los pros, contras, costes operativos, complejidad de mantenimiento y la recomendación según el tipo de proyecto.

---

## Pregunta 1: ¿Dónde alojar y ejecutar la API principal?

### Opción A: Backend dedicado con Express / Fastify (Node.js + TypeScript)
Un servicio Node.js clásico que se ejecuta como un proceso continuo (en VPS, Railway, Render, Docker o servidor propio en local).

* **Ventajas**:
  - **Sin Cold Starts**: Responde de inmediato (latencias < 50ms), ideal si usas agentes de IA o integraciones continuas.
  - **Libertad absoluta**: Permite WebSockets (comunicación en tiempo real bidireccional), tareas en segundo plano en memoria, cron jobs propios y control total de middlewares y logs.
  - **Desarrollo y depuración local ultra rápida**: Ejecutas `npm run dev` y todo arranca al instante sin emuladores pesados.
  - **Ecosistema estándar**: Facilidad para usar librerías estándar de Express/Fastify (Swagger UI automático, Zod, rate limiting, etc.).
* **Inconvenientes / Consecuencias**:
  - Requiere un servidor o contenedor activo (coste mensual fijo de ~5€/mes en VPS o Railway si se sube a producción).
  - Tienes que gestionar tú el despliegue y reinicio del proceso (PM2, Docker, systemd).

---

### Opción B: Firebase Cloud Functions HTTP v2 (Serverless en Google Cloud)
Exponer los endpoints REST como funciones HTTPS dentro de la carpeta `functions/` que ya tiene tu proyecto.

* **Ventajas**:
  - **Coste cero en reposo**: Escala a 0 instancias; si nadie la usa, no pagas nada.
  - **Mismo ecosistema**: Ya tienes Firebase configurado, por lo que el despliegue se hace con `firebase deploy --only functions`.
  - **Sin gestión de servidores**: Google gestiona la infraestructura, parches y escalabilidad.
* **Inconvenientes / Consecuencias**:
  - **Cold Starts (Arranque en frío)**: Si la función pasa tiempo inactiva, la primera petición tardará de 2 a 5 segundos mientras Google levanta el contenedor. Esto puede ralentizar la experiencia de un agente de IA interactivo.
  - **Emuladores locales**: Para probar en local necesitas arrancar el Firebase Emulator Suite (`firebase emulators:start`), que suele ser más pesado y lento de configurar.
  - **Límites de ejecución**: Timeouts por petición (máximo 9 minutos, por defecto 1 minuto) y problemas si en el futuro necesitas WebSockets persistentes.

---

### Opción C: Servidor MCP directo con Firebase Admin (Sin API REST intermedia)
Saltarse por completo la API REST HTTP. El servidor MCP se comunica directamente con Firestore usando `firebase-admin`.

* **Ventajas**:
  - **Menos código y menos capas**: Un solo proyecto en vez de dos (API + MCP).
  - **Máxima velocidad para el agente de IA**: La IA ejecuta la herramienta MCP y esta consulta directamente a Firestore sin salto HTTP intermedio.
  - **Rápido de construir**: No necesitas diseñar endpoints REST, rutas ni controladores HTTP.
* **Inconvenientes / Consecuencias**:
  - **Pierdes la API para otros usos**: Si mañana quieres conectar una app móvil externa, un script en Python, Webhooks de GitHub o Zapier/Make, **no tendrás una API HTTP a la que llamar**.
  - Si quieres añadir reglas de negocio complejas (auditorías, validaciones), quedan encerradas dentro del servidor MCP en vez de estar centralizadas en una API reutilizable.

### Opción D: Google Cloud Run (Contenedor Serverless en Google Cloud)
Desarrollas una app tradicional Express / Fastify en Node.js empaquetada en un contenedor Docker y la despliegas en **Cloud Run**.

* **Cómo funciona**:
  - A diferencia de Firebase Functions (que suele pensarse función por función), en Cloud Run despliegas **tu servidor Express completo como una sola unidad**.
  - **Escala a 0 instancias**: Si nadie llama a la API, no hay contenedores corriendo y el coste es **0 €**.
  - En cuanto entra una petición HTTP, Cloud Run levanta el contenedor automáticamente.
  - Con la opción *min-instances: 1* (opcional) puedes evitar por completo el cold start si se requiere respuesta instantánea.
* **Ventajas**:
  - Código 100% estándar de Node.js / Express (no estás atado a la sintaxis ni librerías de Firebase Functions).
  - En local lo ejecutas con un simple `npm run dev` sin emuladores de Firebase.
  - Compatible de forma nativa con las credenciales y el proyecto de Google Cloud / Firebase donde ya vive Ticketator.
* **Consecuencias**:
  - Requiere un `Dockerfile` sencillo para compilar la app.

---

## Pregunta 2: ¿Qué esquema de autenticación y seguridad elegir?

### Opción A: API Keys Personales Vinculadas a Usuario ("On-Behalf-Of" / En su nombre)
Cada usuario (o administrador para un agente) puede generar una **Personal API Key** (ej: `tk_live_9f8a...`) desde la app o consola.

* **Cómo funciona**:
  - En Firestore se guarda un documento en `api_keys`:
    ```json
    {
      "keyHash": "hash_sha256...",
      "userId": "usr_juan_perez",
      "userEmail": "juan@empresa.com",
      "role": "tecnico",
      "permissions": ["tickets:read", "tickets:write", "comments:create"],
      "isActive": true
    }
    ```
  - Cuando el Agente de IA o el servidor MCP hace una llamada con la cabecera `X-API-Key: tk_live_...`, el middleware de la API identifica al usuario:
    - **Sabe exactamente quién es**: Asigna `req.user = { id: "usr_juan_perez", role: "tecnico" }`.
    - **Aplica sus mismos permisos**: Si Juan es *técnico*, el agente **solo puede hacer lo que Juan puede hacer**. No podrá acceder a facturación ni borrar tickets si Juan no tiene ese permiso.
    - **Trazabilidad total**: En los comentarios o cambios de estado queda registrado: *"Modificado por Juan Pérez (vía Agente IA)"*.
* **Ventajas**:
  - Resuelve el problema de la expiración de tokens (no expira a los 60 min como el JWT de Firebase).
  - Seguridad granular: si revocas la API Key de Juan, su agente deja de tener acceso sin afectar su login web.
* **Inconvenientes / Consecuencias**:
  - Necesita la colección `api_keys` en Firestore y una pantalla/comando sencillo para generarlas.

---

### Opción A: Híbrido (API Key para M2M/MCP + Firebase Auth JWT para Usuarios)
Permite que una petición se autentique tanto con una cabecera `X-API-Key: sec_...` como con `Authorization: Bearer <token_de_usuario>`.

* **Ventajas**:
  - **Lo mejor de ambos mundos**: El servidor MCP, scripts de integración o n8n/Zapier usan una API Key fija sin preocuparse por refrescar tokens cada hora.
  - El frontend web o clientes con login pueden usar su token de usuario Firebase habitual, respetando automáticamente quién realiza cada acción.
  - Permite crear API Keys con permisos específicos (ej: solo lectura, o solo para el proyecto X).
* **Inconvenientes / Consecuencias**:
  - Requiere programar un middleware que revise ambas opciones y una colección en Firestore (`api_keys`) para almacenar las claves válidas (hasheadas).

---

### Opción B: Solo Firebase Auth Bearer Tokens (JWT del usuario)
Cualquier cliente debe iniciar sesión en Firebase con usuario/contraseña o email y enviar su token JWT efímero.

* **Ventajas**:
  - Trazabilidad perfecta: Cada operación sabe exactamente qué usuario (`uid`, `email`) la hizo.
  - No necesitas inventar un sistema de API Keys propio.
* **Inconvenientes / Consecuencias**:
  - **Muy incómodo para el servidor MCP**: Los tokens de Firebase expiran en 60 minutos. El servidor MCP o cualquier script automatizado tendría que implementar un flujo para loguearse con email/contraseña y renovar el token periódicamente.

---

### Opción C: Solo API Key Estática / Master Secret (Uso interno privado)
Una única variable de entorno `API_SECRET_KEY=clave_secreta_123` en el `.env`. Si la petición trae esa clave, entra; si no, se rechaza.

* **Ventajas**:
  - **Extremadamente simple**: Se programa en 10 líneas de código.
  - No añade consultas a base de datos para validar la clave.
* **Inconvenientes / Consecuencias**:
  - Todas las peticiones entran con permisos de superadministrador.
  - Si la clave se compromete, debes cambiar la variable de entorno y reiniciar el servicio.
  - No hay trazabilidad de qué agente o usuario ejecutó la acción.

---

## Pregunta 3: ¿Cómo estructurar el Servidor MCP?

### Opción A: Servidor MCP desacoplado que consume la API REST (Vía HTTP)
El servidor MCP es un cliente ligero. Cuando la IA pide `create_ticket`, el MCP hace un `fetch("http://localhost:4000/api/v1/tickets", ...)` enviando la API Key.

* **Ventajas**:
  - **Arquitectura limpia y modular**: La API REST es la única dueña de la lógica de negocio, validaciones y permisos. El MCP solo es un "traductor" entre el protocolo de IA y la API.
  - Si cambias algo en la base de datos o en el envío de emails, solo tocas la API; el MCP ni se entera.
  - El servidor MCP puede ejecutarse en la máquina local del usuario mientras la API corre en un servidor remoto.
* **Inconvenientes / Consecuencias**:
  - Hay un salto de red adicional (MCP -> HTTP -> API -> Firestore). En local el impacto es insignificante (< 5ms), pero existe.
  - Para usar el MCP necesitas tener la API levantada y corriendo.

---

### Opción B: Servidor MCP autocontenido con acceso directo a Firebase Admin
El servidor MCP importa `firebase-admin` directamente y realiza las lecturas y escrituras en Firestore sin pasar por ninguna API REST.

* **Ventajas**:
  - Una sola pieza de software que arrancar: el servidor MCP contiene todo.
  - Cero latencia de red intermedia.
* **Inconvenientes / Consecuencias**:
  - Duplicación de lógica: Si después decides hacer la API REST, tendrás que volver a programar las mismas validaciones y operaciones.
  - La credencial de servicio (`serviceAccountKey.json`) debe estar accesible para el proceso del servidor MCP.

---

## Tabla Resumen de Enfoques Recomendados

| Escenario / Objetivo | Arquitectura API (P1) | Autenticación (P2) | Servidor MCP (P3) |
| :--- | :--- | :--- | :--- |
| **Opción Recomendada (Profesional & Escalable)**<br>*Para tener una API reutilizable por cualquier herramienta y un MCP limpio.* | **A: Express / TS dedicado** | **A: Híbrido (API Key + JWT)** | **A: MCP conectado a API REST** |
| **Opción Rápida / Minimalista**<br>*Si tu prioridad única es controlar el sistema con Claude/Antigravity ya mismo.* | *Ninguna (Omitir API)* | **C: Master Secret local** | **B: MCP directo con Firebase Admin** |
| **Opción Serverless Google**<br>*Si quieres desplegar todo dentro de la nube de Firebase sin pagar hosting fijo.* | **B: Firebase Functions v2** | **A: Híbrido** | **A: MCP conectado a Functions** |

---

## Preguntas para definir tu camino definitivo:

1. **¿Vas a necesitar la API HTTP para otras cosas además del MCP?** (ej: integraciones futuras con Zapier, webhooks de terceros, scripts externos o un dashboard secundario).
   - *Si la respuesta es SÍ*: Mantén la **API REST desacoplada**.
   - *Si la respuesta es NO (solo quieres controlar Ticketator desde el chat de IA)*: El **MCP directo a Firebase** te ahorrará tiempo y capas.

2. **¿Dónde va a correr el servidor?**
   - Si lo vas a usar solo en tu ordenador local mientras programas: **Express local** o **MCP directo** es lo más cómodo y rápido.
   - Si quieres que esté disponible 24/7 en internet para cualquier integración: un servicio Node.js (Railway/Render) o **Firebase Cloud Functions**.
