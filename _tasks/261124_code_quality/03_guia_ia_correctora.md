# 03. Guía para la IA Correctora (Ejecución de Reportes de Auditoría)

> **Uso:** Pasa este documento a la **segunda IA** junto con un reporte de `resultados_auditorias/`, [01_consideraciones_buen_codigo.md](./01_consideraciones_buen_codigo.md) y [01_instrucciones_crear_tests.md](./test_creation/01_instrucciones_crear_tests.md) para aplicar las correcciones de forma segura.

---

## 1. Principios de Ejecución

1. **Trabajar por lotes pequeños y ordenados:**
   - No intentes resolver 20 hallazgos en un solo paso gigante. Agrupa por archivo o por lote lógico (ej. `ARQ-01` y `ARQ-02`, o un módulo completo) y verifica antes de seguir.
2. **Respetar estrictamente el alcance del hallazgo:**
   - Corrige **únicamente** los IDs del reporte asignados. No hagas refactors cosméticos ni cambios no solicitados en archivos ajenos.
3. **Verificar el código actual antes de editar:**
   - Lee siempre las líneas reales del archivo antes de aplicar la solución sugerida en el reporte (el código pudo haber cambiado desde la auditoría).

---

## 2. Reglas de Calidad al Corregir

- **Sin fallbacks silenciosos:** Al corregir errores o refactorizar, nunca introduzcas `catch { return default }` ni valores por defecto que oculten fallos.
- **Sin sobreingeniería:** La corrección debe dejar el código **más simple y claro**, no más enrevesado.
- **Tests antes o junto al cambio:**
  - Si vas a refactorizar lógica crítica sin tests previos, escribe primero un test de comportamiento siguiendo [01_instrucciones_crear_tests.md](./test_creation/01_instrucciones_crear_tests.md) para asegurar que no hay regresiones.
  - Si corriges un bug o fallback silencioso, añade un test que verifique el comportamiento esperado ante el fallo.

---

## 3. Verificación Obligatoria tras Cada Lote

Después de aplicar un lote de correcciones:
1. **Ejecutar compilación / typecheck / linter** del proyecto (ej. `tsc --noEmit`, `npm run build`, `ruff` / `pytest`, etc.).
2. **Ejecutar los tests relevantes** tras la última edición (nunca asumir que pasan sin correrlos).
3. **Comprobar el criterio de verificación** definido en cada hallazgo del reporte (`[ID]`).

---

## 4. Cierre y Trazabilidad

Al terminar un lote o el reporte completo:
1. **Reportar con honestidad:** lista los IDs corregidos, los archivos modificados, el comando exacto de verificación ejecutado y su resultado real (y si algún ID quedó pendiente o bloqueado, explicar por qué).
2. **Actualizar el reporte y el inventario:**
   - Marca `[x]` en la sección `## 0. Estado de Reparación` del reporte correspondiente para cada `[ID]` ya corregido y verificado.
   - Tras **cada lote**, actualiza la fila correspondiente en [02_inventario_auditorias.md](./02_inventario_auditorias.md): asegura `[x]` en **Auditoría realizada** y registra el avance en **Fecha / Notas** (fecha, lote e IDs completados y pendientes).
   - Cuando se completen todos los hallazgos del reporte (o si el usuario lo indica), marca `[x]` en **Medidas tomadas** en [02_inventario_auditorias.md](./02_inventario_auditorias.md) anotando la fecha y observaciones breves.
