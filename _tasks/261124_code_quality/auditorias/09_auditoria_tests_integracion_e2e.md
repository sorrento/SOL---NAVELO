# 09. Auditoría y Propuesta de Tests de Integración y E2E

> **Uso:** Pasa este documento a una IA para relevar los **flujos críticos del proyecto** y diseñar un catálogo concreto de **tests de integración y End-to-End (E2E)** que convendría montar (complementa a `08_auditoria_tests_existentes.md` y `test_creation/01_instrucciones_crear_tests.md`).
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código, rutas, reglas y servicios. NO modifiques código ni instales dependencias; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/09_reporte_tests_integracion_e2e.md`.

---

## 1. Objetivo de la Auditoría

Identificar los flujos de negocio de punta a punta y contratos entre capas que **no quedan cubiertos por tests unitarios**, proponiendo escenarios concretos de:
- **Tests de Integración (Backend / Reglas / Persistencia):**
  - Reglas de seguridad de Firestore y Storage (`firestore.rules`, `storage.rules`) frente a distintos roles (`user`, `dev`, `admin`, no autenticado).
  - Endpoints HTTP de `api/` y `functions/` (autenticación, validación de payloads, códigos HTTP, manejo de errores y webhooks/emails).
  - Ciclos CRUD completos contra **Firebase Emulator Suite** (crear -> leer -> actualizar -> cambiar estado -> auditar) sin mocks internos.
  - Integración con servicios externos (IA/Gemini, Resend, OCR/extracción, MCP server) definiendo qué se prueba con emulador/stub y qué requiere proyecto de staging.
- **Tests End-to-End (E2E en navegador real, ej. Playwright):**
  - Flujos críticos de usuario desde la UI hasta la persistencia y recarga de página (login/aprobación, creación de ticket con adjuntos/grabación, transición de estados en Kanban, aclaraciones/cuestionarios, emailer, peer-balance y time-tracking).

---

## 2. Qué Debe Revisar la IA

1. **Puntos de entrada y rutas:** `src/App.tsx`, vistas principales en `src/components/*`, servicios en `src/services/*`, `api/`, `functions/` y `mcp-server/`.
2. **Reglas y contratos:** `firestore.rules`, `storage.rules`, `firebase.json` y esquemas/tipos en `src/types/*`.
3. **Dependencias externas y aislamiento de datos:** identificar qué requiere **Firebase Emulator Suite**, qué requiere **BD/proyecto de test (staging)** con limpieza automática y qué fronteras externas conviene stubbear en E2E (ej. envío real de emails o LLMs de pago) para no generar costos ni spam.
4. **Cobertura actual:** evitar proponer tests para lógica pura ya cubierta por unitarios (`tests/utils/*`) y centrarse en **interacciones entre capas**.

---

## 3. Reglas Estrictas para la IA Auditora

- **Solo lectura:** no modifiques archivos fuente, `package.json` ni `tests/`.
- **Citar rutas y símbolos reales** observados en el repositorio (componentes, servicios, endpoints, colecciones o reglas).
- **No inventar flujos ni endpoints** que no hayas leído en el código.
- **Definir estrategia de datos de prueba** en cada caso (emulador local vs proyecto staging, nunca producción).

---

## 4. Formato Obligatorio del Reporte de Salida

```markdown
# Reporte de Propuesta: Tests de Integración y E2E

## 0. Estado de Implementación
- [ ] `[INT-01]` Título corto del test de integración (Prioridad)
- [ ] `[E2E-01]` Título corto del flujo E2E (Prioridad)

## 1. Alcance Auditado
- Capas, rutas, servicios y reglas revisadas: ...
- Stack recomendado para integración y E2E (ej. Firebase Emulator Suite, Supertest/Vitest, Playwright): ...

## 2. Estrategia de Entorno y Aislamiento de Datos
- Qué corre con **emuladores locales** (Firestore/Auth/Functions/Storage): ...
- Qué requiere **entorno de test/staging** o stubs de frontera (emails, Gemini/IA, OCR): ...
- Política de limpieza y datos semilla (*seed*): ...

## 3. Resumen por Prioridad
- Crítica: X | Alta: X | Media: X | Baja: X

## 4. Catálogo de Tests Propuestos

### [INT-01] Título corto del test de integración
- **Prioridad:** Crítica | Alta | Media | Baja
- **Tipo:** Integración (Firestore Rules | API/Functions | Persistencia | MCP)
- **Módulos / Archivos involucrados:** `ruta/al/archivo.ts`
- **Entorno de datos:** Emulador local | BD de test (staging) + limpieza | Stub externo
- **Escenario (Given / When / Then):**
  - **Given:** estado inicial y rol/usuario.
  - **When:** acción o petición ejecutada.
  - **Then:** resultado observable en BD, status HTTP o respuesta.
- **Criterio de verificación:** Qué fallo real detectaría este test si se rompe el código o las reglas.

### [E2E-01] Título corto del flujo E2E
- **Prioridad:** Crítica | Alta | Media | Baja
- **Tipo:** E2E (UI + Persistencia)
- **Flujo / Vistas involucradas:** `src/components/...` -> `src/services/...`
- **Entorno de datos:** Emulador local | Staging + limpieza
- **Pasos del usuario:**
  1. ...
  2. ...
- **Resultado esperado tras recargar/persistir:** ...
- **Criterio de verificación:** Qué regresión funcional de punta a punta impide.

## 5. Hoja de Ruta Sugerida (por Fases)
1. Fase 1 (Smoke / Críticos): ...
2. Fase 2 (Reglas de seguridad y API): ...
3. Fase 3 (Flujos secundarios y regresiones): ...
```
