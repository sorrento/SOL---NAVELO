# 01. Auditoría de Arquitectura, Estructura y Separación por Capas

> **Uso:** Pasa este documento a una IA para auditar **exclusivamente** la estructura del proyecto, la separación de responsabilidades y el acoplamiento entre capas.
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código fuente. NO modifiques código de la aplicación; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/01_reporte_arquitectura_y_capas.md` para que otra IA pueda ejecutar las correcciones.

---

## 1. Objetivo de la Auditoría

Detectar problemas estructurales que encarecen el mantenimiento:
- Lógica de negocio mezclada con UI (componentes visuales haciendo `fetch`, SQL o reglas complejas) o con infraestructura.
- Capas mal definidas o dependencias invertidas (ej. dominio importando de UI o de detalles de un SDK concreto).
- Archivos o clases/componentes monolíticos (*God Objects / God Components*) que concentran demasiadas responsabilidades.
- Dependencias circulares entre módulos.
- Organización de carpetas confusa o inconsistente (archivos huérfanos, utilidades cajón de sastre tipo `utils.ts` gigante).

---

## 2. Qué Debe Revisar la IA

1. **Mapa de carpetas y fronteras:**
   - Identificar las capas reales del proyecto (Presentación/UI, Aplicación/Casos de uso, Dominio/Lógica pura, Infraestructura/APIs/BD).
   - Comprobar si la estructura de directorios refleja el dominio o si mezcla responsabilidades sin criterio.
2. **Dirección de dependencias:**
   - ¿La UI llama directamente a clientes HTTP/BD/SDKs externos o pasa por servicios/hooks/casos de uso?
   - ¿La lógica de negocio pura depende de frameworks (React, FastAPI, Express) cuando podría ser independiente?
   - ¿Existen imports circulares entre módulos?
3. **Cohesión y tamaño de módulos:**
   - Detectar archivos excesivamente largos (>300-400 líneas) o con múltiples responsabilidades no relacionadas.
   - Detectar archivos `helpers` / `utils` / `common` que acumulan funciones sin relación entre sí.
4. **Acoplamiento entre features:**
   - ¿Cambiar una feature obliga a tocar archivos internos de otras features (*Shotgun Surgery*)?
   - ¿Hay estado global mutado desde múltiples sitios sin control?

---

## 3. Reglas Estrictas para la IA Auditora

- **Solo reportar lo verificado:** Cita siempre ruta de archivo y rango de líneas exacto tras haberlo leído. No supongas ni extrapoles.
- **Priorizar impacto real:** No propongas reescribir toda la arquitectura si basta con extraer un servicio o mover 2 archivos.
- **No mezclar temas:** Si ves un bug de seguridad o un fallback silencioso, no lo metas aquí (hay auditorías dedicadas para eso), salvo que sea consecuencia directa de una mezcla de capas.

---

## 4. Formato Obligatorio del Reporte de Salida

Genera el reporte en Markdown con esta estructura exacta (pensada para que otra IA lo ejecute):

```markdown
# Reporte de Auditoría: Arquitectura y Capas

## 0. Estado de Reparación
- [ ] `[ARQ-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Directorios/archivos analizados: ...
- Excluidos (ej. node_modules, dist, build): ...

## 2. Mapa Actual de Capas (Resumen Breve)
- Cómo está organizado hoy el proyecto y dónde están las fronteras reales.

## 3. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 4. Hallazgos Detallados

### [ARQ-01] Título corto del problema
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Ubicación:** `ruta/al/archivo.ext` (L10-L85)
- **Problema:** Qué responsabilidades están mezcladas o qué frontera se rompe.
- **Impacto en mantenibilidad:** Por qué dificulta cambios o tests.
- **Acción recomendada (para IA correctora):** Pasos concretos (ej. "Extraer lógica X a `services/x.ts` y dejar solo renderizado en el componente").
- **Criterio de verificación:** Cómo comprobar que quedó bien (ej. el componente ya no importa `fetch`/SDK y los tests/build pasan).

## 5. Plan de Ejecución Sugerido (Lotes)
- Orden recomendado de refactorización de menor a mayor riesgo para no romper el proyecto en un solo cambio masivo.
```
