# 08. Auditoría de Tests Existentes

> **Uso:** Pasa este documento a una IA para auditar la **calidad, honestidad y determinismo de los tests actuales** del proyecto (complementa a `test_creation/01_instrucciones_crear_tests.md`).
> **Regla de ejecución:** Esta es una auditoría de **solo lectura** sobre el código y los tests. NO modifiques código ni tests; guarda únicamente el reporte generado en `_tasks/261124_code_quality/resultados_auditorias/08_reporte_tests_existentes.md` para que otra IA lo corrija.

---

## 1. Objetivo de la Auditoría

Detectar tests que dan una **falsa sensación de seguridad** o que frenan el mantenimiento:
- **Tests tautológicos:** mockean el mismo módulo/función que dicen probar, o duplican la lógica de producción para calcular el valor esperado.
- **Assertions débiles o ausentes:** tests sin `expect`/`assert`, o con comprobaciones triviales (`toBeDefined()`, `toBeTruthy()`) que pasan aunque el resultado sea erróneo.
- **Tests *flakey* / no deterministas:** dependen de la hora actual sin mockear, `Math.random()`, orden de ejecución, estado global compartido sin reset, `sleep` arbitrarios o red/servicios reales.
- **Acoplamiento a implementación interna:** tests frágiles que verifican detalles privados o secuencias exactas de llamadas internas irrelevantes en lugar del comportamiento observable.
- **Tests desactivados o ignorados:** `skip`, `xit`, `@pytest.mark.skip` sin justificación ni fecha, o casos críticos de negocio sin cobertura.

---

## 2. Qué Debe Revisar la IA

1. **Validez de las assertions:** ¿Cada test comprueba valores concretos y comportamiento observable?
2. **Uso de mocks:** ¿Se mockea solo en las fronteras de I/O o se está mockeando el propio sistema bajo prueba?
3. **Determinismo y aislamiento:** ¿Hay estado compartido, reloj real, `sleep` o llamadas externas?
4. **Brechas críticas:** Comparar las reglas/servicios críticos del proyecto con los tests existentes para detectar módulos clave sin ninguna cobertura (especialmente manejo de errores y casos borde).

---

## 3. Reglas Estrictas para la IA Auditora

- **Si ejecutas la suite para comprobar estado actual**, reporta el comando exacto y el resultado sin modificar ningún archivo.
- **Citar archivo y líneas exactas** de cada test problemático.

---

## 4. Formato Obligatorio del Reporte de Salida

```markdown
# Reporte de Auditoría: Tests Existentes

## 0. Estado de Reparación
- [ ] `[TST-01]` Título corto del problema (Severidad)

## 1. Alcance Auditado
- Archivos de test y módulos revisados: ...
- Resultado de ejecución actual (si se ejecutó): ...

## 2. Resumen por Severidad
- Crítico: X | Alto: X | Medio: X | Bajo: X

## 3. Hallazgos Detallados

### [TST-01] Título corto del problema
- **Severidad:** Crítico | Alto | Medio | Bajo
- **Tipo:** Test tautológico | Assertion débil | Flakey/No determinista | Acoplado a implementación | Skip sin motivo | Brecha crítica
- **Ubicación:** `ruta/al/test.ext` (L10-L35)
- **Problema:** Por qué este test no protege el código o es frágil.
- **Acción recomendada (para IA correctora):** Cómo reescribirlo o qué caso crítico cubrir siguiendo `test_creation/01_instrucciones_crear_tests.md`.
- **Criterio de verificación:** El test falla si se rompe la lógica bajo prueba y pasa de forma determinista al restaurarla.

## 4. Priorización
- Empezar por tests rotos/tautológicos y brechas en lógica crítica de negocio.
```
