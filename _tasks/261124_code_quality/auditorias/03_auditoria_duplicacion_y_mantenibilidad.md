# 03. Auditoría de Código Duplicado, Tipado y Mantenibilidad

> **Uso:** Pasa este documento a una IA para auditar **duplicación de lógica, debilidad en tipos/contratos y deuda de mantenibilidad** en el código.
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código fuente. NO modifiques código de la aplicación; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/03_reporte_duplicacion_y_mantenibilidad.md` para que otra IA lo corrija.

---

## 1. Objetivo de la Auditoría

Detectar focos donde un cambio futuro obligará a editar múltiples sitios o generará errores en tiempo de ejecución:
- **Duplicación real (violación de DRY):** lógica de negocio, validaciones, formateos, llamadas API o componentes casi idénticos copiados en varios lugares.
- **Tipado débil y contratos difusos:** abuso de `any`, `as unknown as`, `dict[str, Any]` sin esquema, ausencia de validación en fronteras.
- **Literales mágicos:** números o strings sueltos (`status === 3`, `"pending_v2"`, timeouts repetidos) sin constantes compartidas o enums.
- **Datos hardcodeados o de demo en producción:** arrays/objetos dummy, usuarios o emails ficticios, IDs fijos, URLs/puertos locales hardcodeados, flags `IS_DEMO` o datos de prueba/semilla importados en código productivo.
- **Nombres engañosos o inconsistentes:** funciones cuyo nombre no coincide con lo que hacen, o dos nombres distintos para el mismo concepto de negocio.

---

## 2. Qué Debe Revisar la IA

1. **Lógica duplicada:**
   - Bloques repetidos en distintos archivos o dentro del mismo archivo (especialmente reglas de negocio, cálculos, parsers, filtros).
   - Distinguir **duplicación accidental** (dos cosas que hoy se parecen pero evolucionan distinto — NO unificar) de **duplicación real de regla de negocio** (SÍ unificar).
2. **Contratos y Tipado:**
   - Uso de `any` / casts inseguros en TypeScript o diccionarios sin modelo (`Pydantic` / `TypedDict` / `dataclass`) en Python.
   - Estructuras de datos definidas por duplicado en distintos archivos en lugar de compartir un tipo único.
3. **Constantes, configuración y datos hardcodeados:**
   - Strings o números mágicos repetidos que deberían ser constantes o enums.
   - Datos de demo, *mocks*, semillas o valores fijos (emails, IDs, URLs locales, listas de ejemplo) incrustados en código de producción o devueltos por defecto.
4. **Legibilidad y documentación:**
   - Nombres crípticos o engañosos.
   - Comentarios obsoletos que contradicen el código actual.

---

## 3. Reglas Estrictas para la IA Auditora

- **No recomendar abstracciones absurdas:** Si dos bloques solo comparten 2 líneas triviales pero tienen propósitos distintos, NO los marques como duplicación.
- **Verificar todas las ocurrencias:** Al reportar duplicación o un literal mágico, lista **todas** las ubicaciones donde aparece.

---

## 4. Formato Obligatorio del Reporte de Salida

```markdown
# Reporte de Auditoría: Duplicación, Contratos y Mantenibilidad

## 0. Estado de Reparación
- [ ] `[MNT-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Directorios/archivos analizados: ...

## 2. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 3. Hallazgos Detallados

### [MNT-01] Título corto del problema
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Categoría:** Duplicación | Tipado débil | Magic literal | Datos hardcodeados/demo | Contrato difuso | Nomenclatura
- **Ubicaciones afectadas:**
  - `ruta/archivo1.ext` (L20-L45)
  - `ruta/archivo2.ext` (L80-L105)
- **Problema:** Por qué supone riesgo al mantener o evolucionar el código.
- **Acción recomendada (para IA correctora):** Dónde extraer el helper/tipo/constante compartido y cómo reemplazar las ocurrencias.
- **Criterio de verificación:** Qué comprobar (ej. `tsc --noEmit`, tests existentes, búsqueda de `any`).

## 4. Orden Sugerido de Corrección
- Lista priorizada por impacto en reglas críticas del negocio.
```
