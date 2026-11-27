# 07. Auditoría de Rendimiento, Concurrencia y Recursos

> **Uso:** Pasa este documento a una IA para detectar **cuellos de botella reales, fugas de recursos y problemas de concurrencia o resiliencia de red**.
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código fuente. NO modifiques código de la aplicación; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/07_reporte_rendimiento_y_recursos.md` para que otra IA lo corrija.

---

## 1. Objetivo de la Auditoría

Detectar problemas de rendimiento y uso de recursos que degradan la app bajo carga o uso prolongado (evitando micro-optimizaciones prematuras):
- **Consultas N+1 y falta de paginación:** llamadas a BD o API dentro de bucles `for` / `.map()`, o endpoints/listados que cargan colecciones enteras sin límite (`limit`).
- **Llamadas secuenciales innecesarias:** operaciones `async` independientes ejecutadas con `await` una tras otra en lugar de en paralelo (`Promise.all` / `asyncio.gather`).
- **Falta de `timeout` o control en integraciones:** peticiones HTTP o procesos externos sin timeout definido que pueden dejar hilos/conexiones colgadas.
- **Fugas de memoria y recursos:** listeners, timers (`setInterval`), suscripciones o descriptores de archivo abiertos sin `cleanup` / `close` / `finally`.
- **Re-renders o bloqueos evidentes:** cálculos pesados en cada render sin memoización cuando manejan grandes volúmenes, o código síncrono bloqueante en el hilo de un servidor async.

---

## 2. Qué Debe Revisar la IA

1. **Acceso a datos y bucles:**
   - Buscar queries/requests dentro de bucles (`for`, `while`, `Promise` secuencial).
   - Revisar listados que traen todos los documentos/filas sin paginación ni filtros en servidor.
2. **Asincronía y red:**
   - `await` en serie sobre tareas independientes.
   - Clientes HTTP (`fetch`, `requests`, `httpx`, `axios`) sin `timeout`.
3. **Ciclo de vida de recursos:**
   - `useEffect` en React con listeners/timers/suscripciones sin función de limpieza.
   - Archivos o streams abiertos sin `with` / `try-finally`.

---

## 3. Reglas Estrictas para la IA Auditora

- **No recomendar micro-optimizaciones prematuras:** no pidas cambiar un `.filter().map()` sobre 20 elementos por un bucle `for` imperativo. Enfócate en N+1, I/O bloqueante, falta de paginación, timeouts y fugas de memoria.
- **Citar archivo y líneas exactas** verificadas tras lectura.

---

## 4. Formato Obligatorio del Reporte de Salida

```markdown
# Reporte de Auditoría: Rendimiento y Recursos

## 0. Estado de Reparación
- [ ] `[PRF-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Directorios/archivos analizados: ...

## 2. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 3. Hallazgos Detallados

### [PRF-01] Título corto del problema
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Tipo:** N+1 | Sin paginación | Secuencial innecesario | Sin timeout | Memory leak | Bloqueo async
- **Ubicación:** `ruta/al/archivo.ext` (L40-L72)
- **Impacto:** Qué ocurre cuando crecen los datos o la concurrencia.
- **Acción recomendada (para IA correctora):** Solución concreta (ej. batch query, paginación, `Promise.all`, `timeout=15`, cleanup en `useEffect`).
- **Criterio de verificación:** Cómo validar la mejora sin romper funcionalidad.

## 4. Priorización
- Ordenado por impacto en latencia, estabilidad y memoria.
```
