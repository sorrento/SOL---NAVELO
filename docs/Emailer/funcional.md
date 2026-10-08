# Especificación Funcional: Módulo Emailer (Reportes Semanales con IA)

## 1. Resumen Ejecutivo y Objetivo
El módulo **Emailer** es una herramienta interna y exclusiva diseñada para que el equipo directivo de NPR (`brain@npr.cl`, `bladerunner@npr.cl`, `boss@npr.cl`) genere reportes semanales de estado para clientes de forma ágil, consistente y estandarizada.
Permite ingresar notas mediante dictado por voz en tiempo real (Web Speech API) o texto manual, estructurar automáticamente las secciones mediante Inteligencia Artificial (Gemini), visualizar el resultado en una plantilla HTML/CSS moderna y copiar el correo formateado (Rich HTML) directamente al portapapeles para pegarlo en Gmail con un solo clic.

---

## 2. Control de Acceso y Seguridad (Whitelist)
El acceso al módulo y a sus componentes está restringido exclusivamente a las siguientes cuentas:
- `brain@npr.cl`
- `bladerunner@npr.cl`
- `boss@npr.cl`

> **Regla de negocio:** Cualquier otro usuario (incluyendo usuarios normales con cuenta aprobada en Ticketator) no verá el botón del módulo en el Header/Sidebar y tendrá el acceso bloqueado a nivel de enrutamiento y servicio.

---

## 3. Requerimientos Funcionales (User Stories)

### RF-01: Gestión de Empresas y Clientes
- **RF-01.1**: El usuario podrá dar de alta, editar y listar empresas cliente.
- **RF-01.2**: Datos mínimos por cliente:
  - Nombre de la Empresa / Cuenta.
  - Nombre del Contacto / Cliente principal.
  - Correo(s) electrónico(s) de destino.
  - Contexto general del proyecto (opcional).
- **RF-01.3**: Al seleccionar una empresa:
  - Se visualiza la **fecha del último reporte enviado**.
  - Se muestra un contador de **días transcurridos desde el último envío** (ej: *"Hace 6 días"*).
  - Se ofrece un panel o pestaña con el **contenido del último email enviado** para referencia rápida.

### RF-02: Entrada de Datos (Dictado por Voz y Edición Manual)
- **RF-02.1**: **Entrada por Audio (Dictado en vivo):**
  - Integración con `Web Speech API` en el navegador.
  - Controles para iniciar, pausar y detener dictado.
  - Transcripción acumulativa e inmediata en el cuadro de texto.
- **RF-02.2**: **Entrada y Edición de Texto:**
  - Área de notas libres donde el usuario puede añadir apuntes rápidos en viñetas o corregir la transcripción antes de generar el reporte.
- **RF-02.3**: Opción de cargar el reporte anterior como punto de partida.

### RF-03: Generación Inteligente de Secciones con IA (Gemini)
El motor de IA procesa las notas y produce obligatoriamente las siguientes secciones estandarizadas:

1. **Título Estandarizado:**
   - Formato: `[Reporte NPR] [Semáforo: Rojo / Amarillo / Verde] [Mensaje]`
   - Ejemplos de mensaje: *"Todo OK"*, *"Poner atención"*, *"Atención requerida"*.
2. **Abstract / Resumen:**
   - Un solo párrafo conciso para lectura ejecutiva rápida de una sola pasada.
3. **Status:**
   - Formato de bullets numerados (`1.`, `2.`, `3.`), con **Título en Negrita** y breve descripción.
4. **Acciones Esperadas por Ellos y Fechas:**
   - Tareas o decisiones pendientes del lado del cliente con fechas o compromisos.
5. **Bloqueantes (Blockers):**
   - Obstáculos técnicos, dependencias o temas críticos que requieren desbloqueo.
6. **Trabajo de la Semana Pasada:**
   - Entregables, hitos completados y avances logrados.
7. **Trabajo de la Próxima Semana:**
   - Próximos pasos programados y prioridades inmediatas.
8. **Desviaciones respecto a la Planificación:**
   - Diferencias respecto al cronograma o scope original y medidas adoptadas.

### RF-04: Editor y Vista Previa del Reporte
- **RF-04.1**: Visualización dual:
  - **Modo Edición:** Permite ajustar cada sección individualmente antes de copiar.
  - **Modo Vista Previa:** Renderizado de la plantilla HTML final con estilo de email corporativo.
- **RF-04.2**: Selección o ajuste del semáforo visual (Verde, Amarillo, Rojo).

### RF-05: Plantilla de Correo HTML & Copiado a Gmail (Rich Text)
- **RF-05.1**: Plantilla HTML/CSS profesional, sobria, con estética premium de NPR (colores sobrios, tipografía nítida, compatible con Gmail y clientes de correo modernos).
- **RF-05.2**: Botón destacado **"Copiar para Gmail"** (`Clipboard API` con formato `text/html` y fallback `text/plain`):
  - Al hacer clic, copia el contenido con todo su estilo visual (negritas, semáforos, colores y tablas/bloques).
  - Al pegar con `Ctrl+V` dentro de Gmail, se conserva intacto el formato.
- **RF-05.3**: Registro del envío en el historial: al copiar o marcar como enviado, se guarda en Firestore actualizando la fecha y contenido de último envío de la empresa.

---

## 4. Modelo de Datos Firestore

### Colección: `emailer_clients`
```typescript
export interface EmailerClient {
  id: string; // Document ID
  companyName: string;
  clientName: string;
  recipientEmails: string[]; // ['cliente@empresa.com']
  lastReportSentAt?: string; // ISO String
  lastReportSubject?: string;
  lastReportContentHtml?: string;
  lastReportSections?: EmailerReportSections;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}
```

### Colección: `emailer_reports` (Historial de Reportes)
```typescript
export interface EmailerReportSections {
  statusLight: 'green' | 'yellow' | 'red';
  statusMessage: 'Todo OK' | 'Poner atención' | 'Atención requerida' | string;
  subject: string;
  abstract: string;
  statusBullets: Array<{ title: string; description: string }>;
  expectedActions: Array<{ action: string; dueDate?: string }>;
  blockers: string[];
  pastWeekWork: string[];
  nextWeekWork: string[];
  scheduleDeviations: string[];
}

export interface EmailerReport {
  id: string;
  clientId: string;
  companyName: string;
  clientName: string;
  recipientEmails: string[];
  sections: EmailerReportSections;
  htmlContent: string;
  rawInputNotes?: string;
  sentBy: string; // Email del autor (brain@npr.cl, etc.)
  createdAt: string;
}
```

---

## 5. Criterios de Aceptación
1. Solo los usuarios con correos en la lista autorizada pueden acceder al módulo.
2. La transcripción por voz en vivo mediante Web Speech API funciona fluidamente en el navegador.
3. La generación con Gemini entrega con precisión los 8 bloques requeridos.
4. El botón de copia Rich HTML permite pegar el correo directamente en Gmail manteniendo el diseño.
5. El sistema actualiza en tiempo real los días transcurridos y el último correo de cada cliente.
