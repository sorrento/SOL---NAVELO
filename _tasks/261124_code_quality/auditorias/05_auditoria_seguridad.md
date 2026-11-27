# 05. Auditoría de Seguridad por Diseño

> **Uso:** Pasa este documento a una IA para auditar vulnerabilidades, exposición de secretos, validación de entradas y controles de acceso.
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código fuente. NO modifiques código de la aplicación; NO imprimas secretos reales completos en el reporte (enmascáralos si encuentras alguno). Guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/05_reporte_seguridad.md` para que otra IA lo corrija.

---

## 1. Objetivo de la Auditoría

Identificar riesgos de seguridad antes de que lleguen a producción:
- Secretos, API keys, tokens o credenciales hardcodeadas en código, scripts o archivos de configuración versionados.
- Entradas no validadas o sin sanitizar (APIs, uploads, rutas de archivos, prompts/respuestas externas).
- Riesgos de inyección (SQL, comandos shell, *Path Traversal*, XSS con `dangerouslySetInnerHTML` / `innerHTML`).
- Autorización o validación crítica confiada únicamente al Frontend.
- Exposición de datos sensibles (PII, tokens, headers `Authorization`) en logs o respuestas de error al cliente.
- Configuraciones inseguras (CORS `*` en endpoints autenticados, reglas de BD/Storage permisivas, `eval`/`exec`).

---

## 2. Qué Debe Revisar la IA

1. **Gestión de secretos y configuración:**
   - Buscar claves hardcodeadas, fallbacks de secretos (`os.getenv("SECRET", "dev-secret")`) y archivos `.env` trackeados.
2. **Fronteras de entrada (Backend y Frontend):**
   - Validación de tipos, tamaños, extensiones de archivo y rutas (`os.path.join` / `path.resolve` con input de usuario sin comprobar prefijo).
   - Uso de `eval()`, `exec()`, `subprocess` con `shell=True`, `dangerouslySetInnerHTML`.
3. **Autenticación y Autorización:**
   - Endpoints o acciones sin verificación de sesión/rol/pertenencia del recurso (IDOR).
   - Reglas de acceso que solo existen en la UI.
4. **Logs y respuestas de error:**
   - Stack traces, queries o tokens devueltos al cliente en producción o escritos en logs.

---

## 3. Reglas Estrictas para la IA Auditora

- **No exponer secretos en el reporte:** Si detectas una clave real, indica archivo, línea y nombre de variable, pero enmascara el valor (`sk-...XXXX`).
- **Distinguir riesgo real de teórico:** Evalúa si el código es alcanzable desde entradas externas o usuarios reales.

---

## 4. Formato Obligatorio del Reporte de Salida

```markdown
# Reporte de Auditoría: Seguridad

## 0. Estado de Reparación
- [ ] `[SEC-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Directorios/archivos analizados: ...

## 2. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 3. Hallazgos Detallados

### [SEC-01] Título corto de la vulnerabilidad
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Categoría:** Secretos | Validación/Inyección | Auth/Authz | Path Traversal | XSS | Logs sensibles | Configuración
- **Ubicación:** `ruta/al/archivo.ext` (L12-L28)
- **Riesgo:** Cómo podría explotarse o qué dato queda expuesto.
- **Acción recomendada (para IA correctora):** Solución concreta y segura.
- **Criterio de verificación:** Cómo probar que la vulnerabilidad quedó cerrada.

## 4. Plan de Remediación
- Ordenado estrictamente por severidad (Crítico → Alto → Medio → Bajo).
```
