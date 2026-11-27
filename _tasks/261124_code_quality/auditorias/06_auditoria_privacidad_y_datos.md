# 06. Auditoría de Privacidad y Protección de Datos (PII / GDPR)

> **Uso:** Pasa este documento a una IA para auditar **minimización, exposición, retención y flujo de datos personales o confidenciales** (incluyendo envío a terceros y LLMs).
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código fuente. NO modifiques código de la aplicación; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/06_reporte_privacidad_y_datos.md` para que otra IA lo corrija.

---

## 1. Objetivo de la Auditoría

Detectar riesgos de privacidad y cumplimiento:
- **Falta de minimización:** endpoints, queries o respuestas que devuelven objetos completos de usuario/cliente con campos sensibles innecesarios para la vista o acción.
- **Fugas de PII hacia logs, analytics o errores:** emails, teléfonos, documentos de identidad, tokens o direcciones IP registrados en logs o enviados a herramientas de tracking.
- **Envío de datos sensibles a terceros / LLMs:** prompts o payloads enviados a APIs externas sin anonimizar, filtrar o justificar.
- **Ciclo de vida y almacenamiento:** archivos subidos accesibles sin control de acceso estricto, datos en caché/localStorage sin limpieza al cerrar sesión, ausencia de borrado/anonimización cuando aplica.

---

## 2. Qué Debe Revisar la IA

1. **Respuestas de API y DTOs:**
   - ¿Se filtran los campos devueltos al frontend (proyecciones/DTOs explícitos) o se serializan modelos completos de BD?
2. **Logs, trazas y almacenamiento local:**
   - ¿Se loguean cuerpos de petición completos, headers, tokens o PII?
   - ¿Se guarda información sensible en `localStorage`, `sessionStorage` o cachés en disco sin cifrado ni expiración?
3. **Integraciones externas y LLMs:**
   - ¿Qué datos se envían a servicios externos? ¿Se envía PII que no es necesaria para la tarea?
4. **Acceso a archivos y documentos:**
   - ¿Las URLs de descarga o reglas de Storage validan pertenencia/permisos del usuario?

---

## 3. Reglas Estrictas para la IA Auditora

- **No imprimir datos personales reales** que puedas ver en fixtures o ejemplos; descríbelos por tipo de campo (`email`, `dni`, `phone`).
- **Citar archivo y líneas exactas** verificadas tras lectura.

---

## 4. Formato Obligatorio del Reporte de Salida

```markdown
# Reporte de Auditoría: Privacidad y Protección de Datos

## 0. Estado de Reparación
- [ ] `[PRV-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Directorios/archivos analizados: ...

## 2. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 3. Hallazgos Detallados

### [PRV-01] Título corto del problema
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Categoría:** Minimización | PII en logs | Fuga a terceros/LLM | Almacenamiento local | Acceso a archivos
- **Ubicación:** `ruta/al/archivo.ext` (L20-L45)
- **Riesgo:** Qué dato personal/confidencial queda expuesto y dónde.
- **Acción recomendada (para IA correctora):** Cómo restringir, anonimizar, filtrar (DTO) o limpiar el dato.
- **Criterio de verificación:** Qué comprobar para confirmar que el dato ya no se expone.

## 4. Plan de Remediación
- Ordenado por severidad (Crítico → Bajo).
```
