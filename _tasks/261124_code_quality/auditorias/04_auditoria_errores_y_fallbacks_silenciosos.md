# 04. Auditoría de Manejo de Errores y Fallbacks Silenciosos

> **Uso:** Pasa este documento a una IA para cazar **errores silenciados y fallbacks invisibles** (código que oculta fallos devolviendo datos falsos o por defecto sin avisar).
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código fuente. NO modifiques código de la aplicación; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/04_reporte_errores_y_fallbacks_silenciosos.md` para que otra IA lo corrija.

---

## 1. Objetivo de la Auditoría

Eliminar los **errores invisibles** donde el sistema parece funcionar pero está mostrando, calculando o guardando datos incorrectos o degradados sin trazabilidad:
- Bloques `try/catch` o `except` vacíos o que solo hacen `console.log` y devuelven un valor como si nada hubiera pasado.
- Fallbacks silenciosos (`return 0`, `return []`, `return ""`, `|| default`, `except: return fallback`) en operaciones de negocio, parseo, extracción o APIs.
- Operadores `||` en JS/TS sobre valores donde `0`, `false` o `""` son válidos.
- Pérdida de contexto al re-lanzar o capturar errores (devolver `"Error"` genérico sin causa raíz ni identificador).

---

## 2. Qué Debe Revisar la IA

1. **Bloques `try / catch` y `try / except`:**
   - ¿Alguno captura `Exception` / `unknown` y devuelve un dato por defecto sin marcarlo como fallback ni propagar el fallo?
   - ¿Alguno traga el error silenciosamente (`pass`, `{}`)?
2. **Valores por defecto y operadores de coalescencia (`||`, `??`, `or`, `.get(k, default)`):**
   - Distinguir defaults legítimos de dominio (ej. `page ?? 1`) de defaults peligrosos que tapan datos corruptos o fallos de integración (ej. `rate ?? 1.0`, `items || []` tras fallo de red).
3. **Promesas / async sin manejo de rechazo:**
   - Operaciones asíncronas sin `await` o sin `.catch()` / manejo de error en el caller.
4. **Observabilidad de fallbacks legítimos:**
   - Si existe un fallback aprobado por negocio (modo degradado), ¿queda registrado en logs (`warn`/`error`), en el payload (`isFallback: true` / `warning`) y visible en la UI?

---

## 3. Reglas Estrictas para la IA Auditora

- **Clasificar claramente:** Indica en cada hallazgo si el fallback debe **eliminarse** (fallar explícitamente) o **hacerse visible** (log + metadato + aviso en UI si es un modo degradado válido).
- **Citar líneas exactas:** Muestra el bloque `catch`/`except` o expresión exacta.

---

## 4. Formato Obligatorio del Reporte de Salida

```markdown
# Reporte de Auditoría: Errores y Fallbacks Silenciosos

## 0. Estado de Reparación
- [ ] `[ERR-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Directorios/archivos analizados: ...

## 2. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 3. Hallazgos Detallados

### [ERR-01] Título corto del problema
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Tipo:** Fallback silencioso | Catch vacío | Operador || inseguro | Pérdida de contexto | Async sin control
- **Ubicación:** `ruta/al/archivo.ext` (L30-L42)
- **Qué ocurre actualmente:** Qué fallo se oculta y qué dato falso/degradado produce.
- **Acción recomendada (para IA correctora):** Elegir una:
  - *Opción A (Eliminar fallback):* Propagar error explícito / devolver estado de fallo.
  - *Opción B (Hacer observable):* Añadir log `warn`, flag `isFallback: true` + `warning` en respuesta y aviso en UI.
- **Criterio de verificación:** Test o escenario que confirme que ante el fallo ya no pasa desapercibido.

## 4. Priorización
- Empezar por los fallbacks que afectan dinero, cálculos críticos, permisos o datos persistidos.
```
