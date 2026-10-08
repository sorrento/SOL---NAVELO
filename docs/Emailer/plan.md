# Plan de Implementación: Módulo Emailer (Reportes Semanales con IA)

Este documento describe la arquitectura técnica, componentes, servicios y fases de desarrollo para implementar el generador de reportes semanales en Ticketator.

---

## 1. Arquitectura del Módulo

```mermaid
flowchart TD
    A["Usuario Autenticado (brain@npr.cl / bladerunner / boss)"] --> B{"Control de Acceso Emailer"}
    B -- No autorizado --> C["Acceso denegado / Oculto"]
    B -- Autorizado --> D["Vista Principal Emailer (/emailer)"]

    D --> E["Selector de Cliente / Alta de Cliente"]
    E --> F["Panel Contexto: Días desde último envío & Último Reporte"]

    D --> G["Entrada de Datos"]
    G --> H["Dictado por Voz en Tiempo Real (Web Speech API)"]
    G --> I["Editor de Texto / Notas Libres"]

    H & I --> J["Generador IA (Cloud Function / Gemini API)"]
    J --> K["Estructuración de Secciones (8 Bloques Estándar)"]

    K --> L["Editor de Secciones & Semáforo"]
    L --> M["Generador de Plantilla HTML / CSS"]

    M --> N["Vista Previa del Email"]
    N --> O["Botón: Copiar para Gmail (Rich Text Clipboard API)"]
    N --> P["Guardar en Firestore (emailer_reports y emailer_clients)"]
```

---

## 2. Componentes y Estructura de Archivos

```text
src/
├── types/
│   └── emailer.ts                      # Interfaces TypeScript para Clientes, Reportes y Secciones
├── services/
│   └── emailerService.ts               # CRUD Firestore (emailer_clients, emailer_reports) y llamadas IA
├── hooks/
│   ├── useVoiceDictation.ts            # Hook reutilizable para Web Speech API
│   └── useRichClipboard.ts             # Hook para copiar HTML enriquecido a Gmail
├── utils/
│   └── emailerHtmlTemplate.ts          # Generador del HTML inline/CSS para clientes de correo
├── components/
│   └── emailer/
│       ├── EmailerMainView.tsx         # Contenedor principal del módulo
│       ├── ClientSelectorDrawer.tsx    # Gestión y selección de clientes con historial y contador de días
│       ├── DictationInputBox.tsx       # Área de notas con botón de micrófono y transcripción en vivo
│       ├── ReportSectionsEditor.tsx    # Editor interactivo de las 8 secciones y semáforo
│       ├── EmailPreviewCard.tsx        # Previsualización del correo con renderizado exacto
│       └── ClientModal.tsx             # Modal para crear/editar datos del cliente (nombre, empresa, emails)
functions/
└── src/
    ├── emailer_service.ts              # Endpoint/Función para estructurar reportes con Gemini
    └── emailer_prompt.ts               # Prompt optimizado para el formato de reporte semanal NPR
```

---

## 3. Fases de Desarrollo

### Fase 1: Modelo de Datos, Tipos y Servicios
- Definir interfaces en [types/emailer.ts](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/types/emailer.ts).
- Implementar métodos CRUD en [services/emailerService.ts](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/services/emailerService.ts) para `emailer_clients` y `emailer_reports`.
- Configurar regla de acceso estricta para correos autorizados (`brain@npr.cl`, `bladerunner@npr.cl`, `boss@npr.cl`).

### Fase 2: Entrada de Voz y Notas (Web Speech API)
- Crear hook [useVoiceDictation.ts](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/hooks/useVoiceDictation.ts) con soporte para transcripción continua en español e inglés.
- Construir componente [DictationInputBox.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/components/emailer/DictationInputBox.tsx) con indicadores visuales de grabación y edición en vivo.

### Fase 3: Integración con IA (Gemini)
- Crear prompt de estructuración para forzar la salida JSON con los 8 bloques requeridos:
  - Título con formato estándar y semáforo.
  - Abstract de 1 párrafo.
  - Bullets numerados con negritas.
  - Acciones esperadas y fechas.
  - Bloqueantes.
  - Trabajo de semana pasada y próxima semana.
  - Desviaciones de planificación.
- Integrar función de backend/Cloud Function con fallback directo para desarrollo.

### Fase 4: Plantilla HTML & Copiado a Gmail (Rich Text Clipboard)
- Diseñar la plantilla en [utils/emailerHtmlTemplate.ts](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/utils/emailerHtmlTemplate.ts) con HTML inline compatible con Gmail (estilo NPR, tarjetas limpias, tipografía moderna, badges de estado).
- Implementar la función de copiado con `navigator.clipboard.write([new ClipboardItem({ 'text/html': ... })])`.

### Fase 5: UI/UX, Historial de Clientes e Integración en Header
- Panel lateral o selector con lista de clientes, indicador de días transcurridos desde el último envío y preview del último reporte.
- Incorporar acceso al módulo en el [Header.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/components/header/Header.tsx) exclusivo para los correos autorizados.

---

## 4. Plan de Pruebas y Validación

1. **Prueba de Permisos:**
   - Iniciar sesión con `brain@npr.cl` -> Módulo visible y accesible.
   - Iniciar sesión con usuario regular -> Módulo oculto e inaccesible.
2. **Prueba de Dictado por Voz:**
   - Grabar 30 segundos de notas dictadas -> Verificar transcripción fluida en el cuadro de texto.
3. **Prueba de Estructuración IA:**
   - Generar reporte a partir de notas no estructuradas -> Comprobar que Gemini devuelva exactamente los 8 campos sin perder datos clave.
4. **Prueba de Copiado a Gmail:**
   - Hacer clic en "Copiar para Gmail" -> Pegar en `mail.google.com` -> Verificar que se conserven negritas, semáforo de color y diseño sin romperse.
5. **Prueba de Historial y Contador de Días:**
   - Guardar un reporte -> Verificar que la empresa actualice su fecha de último envío y el contador de días refleje el nuevo estado.
