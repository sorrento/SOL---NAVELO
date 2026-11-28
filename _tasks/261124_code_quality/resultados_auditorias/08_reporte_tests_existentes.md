# Reporte de Auditoría: Tests Existentes

## 0. Estado de Reparación
- [x] `[TST-01]` Suite existente rota por resolución ESM sin extensión y ausencia de test runner (Crítico) — Vitest v2 configurado en `package.json` (`npm test`) y `tests/checklistService.test.ts` migrado.
- [x] `[TST-02]` Acoplamiento no aislado a `src/config/firebase` en tests de `checklistService` (Alto) — Frontera `../src/config/firebase` mockeada con `vi.mock`.
- [x] `[TST-03]` Casos borde sin cobertura en `checklistService.test.mjs` (Medio) — Cubiertos input vacío, HTTP no-ok, `tasks` vacío, error de red y límites de longitud/puntuación.
- [x] `[TST-04]` Brecha crítica de cobertura en lógica de negocio (`src/utils/*` y `src/services/*`) (Crítico) — Cubiertos 7 módulos de `src/utils/*` (`ticketFlow`, `slaUtils`, `peerBalanceCalculations`, `clarificationParser`, `inReviewTimeUtils`, `versionHelper`, `companyUtils`) y 3 servicios (`checklistService`, `ticketLocalStore`, `ticketInReviewService`), totalizando 63 tests en 10 archivos verificados con `npm test` y `npx tsc --noEmit`.

## 1. Alcance Auditado
- Archivos de test revisados: `tests/checklistService.test.mjs` (único archivo de test en el repositorio).
- Módulos de producción inspeccionados para contraste: `src/services/checklistService.ts`, `package.json`, `vite.config.ts`, `tsconfig.json`, `src/utils/*`, `src/services/*`.
- Resultado de ejecución actual:
  - Comando: `node --test tests/checklistService.test.mjs` (Node v24.4.1)
  - Resultado: **1 fallido, 0 pasados** (`ERR_MODULE_NOT_FOUND: Cannot find module '...\src\config\firebase' imported from '...\src\services\checklistService.ts'`).
  - `package.json` no define script `"test"` ni tiene instalado ningún runner (`vitest`, `jest`, etc.).

## 2. Resumen por Severidad
- Crítico: 2 | Alto: 1 | Medio: 1 | Bajo: 0

## 3. Hallazgos Detallados

### [TST-01] Suite existente rota por resolución ESM sin extensión y ausencia de test runner
- **Severidad:** Crítico
- **Tipo:** Flakey/No determinista (entorno roto) / Brecha crítica
- **Ubicación:** `tests/checklistService.test.mjs` (L1-L6), `package.json` (L6-L15)
- **Problema:** `tests/checklistService.test.mjs` usa `node:test` e importa directamente `../src/services/checklistService.ts`. Como el proyecto usa Vite/TypeScript con `"moduleResolution": "bundler"`, `checklistService.ts` importa `../config/firebase` sin extensión `.ts`. Node ESM nativo no resuelve imports sin extensión ni `import.meta.env`, por lo que el único test del repositorio falla al arrancar. Además, no existe script `npm test`.
- **Acción recomendada (para IA correctora):** Instalar `vitest` como `devDependency`, añadir `"test": "vitest run"` en `package.json` y migrar `tests/checklistService.test.mjs` a `tests/checklistService.test.ts` usando `describe`, `it`, `expect`, `vi` de `vitest`.
- **Criterio de verificación:** `npm test` ejecuta la suite sin errores de resolución de módulos y pasa de forma determinista.

### [TST-02] Acoplamiento no aislado a `src/config/firebase` en tests de `checklistService`
- **Severidad:** Alto
- **Tipo:** Acoplado a implementación / Flakey/No determinista
- **Ubicación:** `tests/checklistService.test.mjs` (L28-L59), `src/services/checklistService.ts` (L1-L3, L46)
- **Problema:** Aunque `generateChecklistTasks` acepta `fetchFn` por parámetro, el módulo importa `getApiAuthHeaders` y `getApiUrl` desde `../config/firebase` en el top-level. Sin mockear la frontera de `../config/firebase`, el test depende de la inicialización de Firebase SDK y de `import.meta.env`.
- **Acción recomendada (para IA correctora):** Mockear `../config/firebase` con `vi.mock('../src/config/firebase', ...)` en el test de `checklistService` para devolver headers deterministas y URL fija, aislando completamente el test unitario de Firebase y del entorno.
- **Criterio de verificación:** El test pasa sin inicializar Firebase ni depender de variables de entorno `.env`.

### [TST-03] Casos borde sin cobertura en `checklistService.test.mjs`
- **Severidad:** Medio
- **Tipo:** Brecha crítica
- **Ubicación:** `tests/checklistService.test.mjs` (L8-L59), `src/services/checklistService.ts` (L13-L69)
- **Problema:** Faltan escenarios clave:
  - `generateChecklistTasks('')` / espacios en blanco (no debe llamar a `fetchFn` y debe retornar `{ tasks: [], source: 'heuristic' }`).
  - `response.ok === false` (HTTP 500) activando el fallback heurístico.
  - `response.ok === true` con `tasks: []` o strings vacíos activando el fallback heurístico.
  - Límites exactos de longitud en `extractChecklistTasksHeuristically` (`length === 15` excluido vs `length === 16` incluido; `length === 179` incluido vs `length === 180` excluido) y división por fin de oración.
- **Acción recomendada (para IA correctora):** Añadir tests explícitos para cada uno de estos casos borde usando valores concretos.
- **Criterio de verificación:** Cada test falla si se altera la condición de longitud, el chequeo de `response.ok` o el cortocircuito de texto vacío.

### [TST-04] Brecha crítica de cobertura en lógica de negocio (`src/utils/*` y `src/services/*`)
- **Severidad:** Crítico
- **Tipo:** Brecha crítica
- **Ubicación:** `src/utils/*`, `src/services/*`
- **Problema:** Módulos con lógica crítica de negocio carecen totalmente de tests:
  - `src/utils/slaUtils.ts` (cálculo de SLAs, `formatDuration`, segmentos de propiedad dev/cliente).
  - `src/utils/ticketFlow.ts` (reglas de `waitingFor` según actor, rol y estado).
  - `src/utils/peerBalanceCalculations.ts` (netting multi-moneda EUR/CLP, perspectivas por entidad).
  - `src/utils/clarificationParser.ts` (extracción de entendimiento y preguntas desde Markdown).
  - `src/utils/htmlSanitizer.ts`, `src/utils/companyUtils.ts`, `src/utils/inReviewTimeUtils.ts`, `src/utils/versionHelper.ts`.
  - Servicios críticos en `src/services/*`.
- **Acción recomendada (para IA correctora):** Crear tests unitarios deterministas siguiendo `test_creation/01_instrucciones_crear_tests.md`, priorizando funciones puras en `src/utils/*` y luego servicios críticos mockeando solo fronteras de I/O.
- **Criterio de verificación:** Cada suite falla al romper una regla de negocio y pasa de forma determinista con relojes fijos y sin red real.

## 4. Priorización
1. Instalar `vitest` y reparar `checklistService.test` (`[TST-01]`, `[TST-02]`, `[TST-03]`).
2. Cubrir lógica pura crítica en `src/utils/*` (`slaUtils`, `ticketFlow`, `peerBalanceCalculations`, `clarificationParser`, etc.) (`[TST-04]`).
3. Cubrir servicios críticos en `src/services/*` mockeando fronteras Firebase/fetch (`[TST-04]`).
