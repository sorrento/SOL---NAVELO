# 02. Auditoría de Complejidad Innecesaria y Sobreingeniería

> **Uso:** Pasa este documento a una IA para detectar si el código (especialmente código generado por IA) es **innecesariamente complejo**, rebuscado o sobre-abstraído.
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código fuente. NO modifiques código de la aplicación; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/02_reporte_complejidad_y_sobreingenieria.md` para que otra IA lo simplifique.

---

## 1. Objetivo de la Auditoría

Identificar todo aquello que añade **carga cognitiva sin aportar valor real**:
- **Sobreingeniería (YAGNI):** interfaces, fábricas, patrones Strategy/Adapter o capas extra creadas para "un futuro hipotético" cuando solo hay una implementación.
- **Abstracciones prematuras:** funciones o componentes hiper-parametrizados con múltiples flags booleanos (`isX`, `skipY`, `fromZ`) para cubrir casos que deberían estar separados.
- **Indirección innecesaria:** funciones *pass-through* que solo llaman a otra función con los mismos argumentos, o cadenas de wrappers sin transformación útil.
- **Complejidad accidental en flujo:** anidamiento profundo (>3 niveles), condiciones booleanas enrevesadas, *clever code* difícil de leer, funciones monolíticas (>60-80 líneas haciendo muchas cosas).
- **Código muerto o especulativo:** funciones exportadas sin uso, parámetros que nunca se leen, ramas `else` inalcanzables, comentarios de código antiguo.

---

## 2. Qué Debe Revisar la IA

1. **Complejidad de funciones y flujo de control:**
   - Funciones largas que mezclan varios pasos secuenciales sin extraer subfunciones claras.
   - Anidamiento profundo por no usar *early returns* (cláusulas de guarda).
   - Expresiones ternarias anidadas o condiciones lógicas difíciles de leer.
2. **Sobre-abstracción y patrones injustificados:**
   - Clases/interfaces/generics complejos con una sola implementación real.
   - Configuraciones dinámicas o meta-programación donde un `if` o un mapa simple sería más claro.
   - Funciones genéricas llenas de flags booleanos de comportamiento.
3. **Indirección y ruido:**
   - Wrappers que no añaden validación, adaptación ni manejo de errores.
   - Variables intermedias innecesarias o transformaciones redundantes (ej. convertir A → B → A).
4. **Código muerto y especulativo:**
   - Símbolos, archivos, imports, props o argumentos que no se usan en ningún sitio.

---

## 3. Reglas Estrictas para la IA Auditora

- **Simplificar ≠ romper contratos:** Antes de marcar algo como "sin uso", verifica todas sus referencias en el repo (incluyendo tests, scripts y exports públicos).
- **Proponer la alternativa simple:** Cada hallazgo debe explicar *cómo se vería simplificado* (menos líneas, menos indirección o flujo plano), no solo quejarse de que es complejo.
- **Solo evidencia verificada:** Cita archivos y líneas exactas leídas.

---

## 4. Formato Obligatorio del Reporte de Salida

Genera el reporte en Markdown con esta estructura exacta (pensada para que otra IA lo ejecute):

```markdown
# Reporte de Auditoría: Complejidad Innecesaria y Sobreingeniería

## 0. Estado de Reparación
- [ ] `[CMP-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Directorios/archivos analizados: ...

## 2. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 3. Hallazgos Detallados

### [CMP-01] Título corto del problema
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Tipo:** Sobreingeniería | Anidamiento profundo | Indirección | Función monolítica | Código muerto
- **Ubicación:** `ruta/al/archivo.ext` (L15-L90)
- **Qué hace innecesariamente complejo el código:** Descripción concreta.
- **Propuesta de simplificación (para IA correctora):** Cómo reescribirlo más simple (ej. usar guard clauses, eliminar wrapper X, reemplazar abstracción por función directa).
- **Criterio de verificación:** Qué comportamiento debe mantenerse intacto tras simplificar.

## 4. Priorización de Limpieza
- Lista ordenada de mayor reducción de complejidad con menor riesgo.
```
