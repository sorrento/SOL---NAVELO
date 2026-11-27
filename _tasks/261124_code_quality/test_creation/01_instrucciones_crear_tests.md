# 01. Instrucciones para Crear Tests (Guía Agnóstica para IA)

> **Propósito:** Servir como conjunto de instrucciones reutilizables para que una IA (o desarrollador) cree tests **útiles, mantenibles, deterministas y honestos** en cualquier proyecto y lenguaje.

---

## 1. Principio Rector

Un buen test verifica **comportamiento observable** (qué hace el sistema ante unas entradas y condiciones), no cómo está escrito por dentro. Su objetivo es dar confianza para cambiar y refactorizar código sin miedo a romper funcionalidades existentes, no inflar un porcentaje de cobertura.

---

## 2. Paso Previo Obligatorio: Inspeccionar el Proyecto

Antes de crear cualquier test, la IA debe:
1. **Detectar el stack y el runner existente** (ej. Vitest, Jest, Pytest, unittest, Go test, JUnit, etc.) revisando archivos de configuración (`package.json`, `pyproject.toml`, `pytest.ini`, etc.).
2. **Seguir las convenciones del repositorio:** ubicación de archivos (`__tests__/`, `tests/`, `*.test.ts`, `test_*.py`), helpers/fixtures existentes y estilo de assertions.
3. **No introducir frameworks ni dependencias nuevas** salvo que el proyecto no tenga ninguno y el usuario lo apruebe explícitamente.

---

## 3. Qué Testear y Qué NO Testear

### Prioridad alta (Testear siempre)
- **Lógica de negocio y cálculos puros:** reglas, validaciones, transformaciones, máquinas de estado, permisos.
- **Casos borde (*edge cases*) y errores:** `null`/`None`, strings vacíos, listas vacías, ceros, negativos, límites de rango, formatos corruptos, timeouts/fallos de red.
- **Contratos en fronteras:** serialización/deserialización, validación de esquemas, respuestas HTTP (status codes y payloads).
- **Bugs corregidos (regresión):** todo bug reportado debe tener un test que lo reproduzca antes de corregirlo.

### Evitar (No aporta valor y cuesta mantener)
- **Getters/setters triviales o código sin lógica** (solo asignación directa).
- **Librerías de terceros o el propio lenguaje** (no testear que `Array.sort` o `Pydantic` funcionan, sino tus reglas sobre ellos).
- **Detalles internos privados:** estado interno no expuesto, nombres de métodos privados o secuencias exactas de llamadas internas irrelevantes para el resultado.

---

## 4. Anatomía de un Buen Test

### Patrón AAA (*Arrange - Act - Assert*)
Estructura cada test en tres bloques visuales claros:
1. **Arrange:** preparar entradas, estado inicial y dobles de prueba mínimos necesarios.
2. **Act:** ejecutar la única acción o función bajo prueba.
3. **Assert:** comprobar el resultado observable o efecto esperado.

### Nombres que documentan el comportamiento
El nombre del test debe explicar **qué se prueba, bajo qué condición y qué se espera** (sin depender de leer el cuerpo para entenderlo):
- ✅ `retorna_error_400_si_falta_el_campo_obligatorio`
- ✅ `aplica_descuento_del_20_por_ciento_a_clientes_vip`
- ❌ `test_1`, `test_calculate`, `works_correctly`

### Independencia y tamaño
- Un test debe validar **un único comportamiento lógico** (puede tener varios `expect`/`assert` si verifican distintas propiedades del mismo resultado).
- Cada test debe poder ejecutarse **solo o en cualquier orden** sin depender de otro test previo.

---

## 5. Reglas Estrictas para la IA: Los SÍ y los NO

### ✅ SÍ
- **Separar lógica pura de I/O cuando sea posible:** si una función mezcla cálculo con llamadas a red/BD, prioriza extraer o testear la lógica pura directamente y cubrir la integración en las fronteras.
- **Usar datos de prueba mínimos y explícitos:** incluye solo los campos relevantes para el escenario; evita fixtures gigantes donde no se sabe qué campo hace pasar el test.
- **Verificar fallos explícitos:** comprueba que ante entradas inválidas o fallos externos el código lanza el error esperado o devuelve el estado de error correcto (no un fallback silencioso).
- **Comprobar que el test puede fallar:** si cambias mentalmente (o temporalmente) la condición bajo prueba, el test debe ponerse en rojo.

### ❌ NO (Prohibiciones críticas)
- **NUNCA relajar o borrar assertions para hacer pasar un test:** si un test falla, investiga si el bug está en el código o si el requisito cambió; nunca debilites el `expect` (`toBeTruthy()` en vez de comprobar el valor exacto) solo para que salga en verde.
- **NUNCA escribir tests tautológicos:**
  - No mockees la función o clase que estás testeando.
  - No copies la misma fórmula de producción dentro del test para calcular el valor esperado (`expect(calc(x)).toBe(calcFormulaCopiada(x))`). Usa valores esperados concretos y calculados a mano.
- **NUNCA validar un fallback silencioso como si fuera éxito:** si una operación falla y activa un fallback, el test debe verificar que se registra el aviso/metadato (`isFallback: true`, `warning`, log) o que falla explícitamente si no debía haber fallback.
- **NUNCA depender de factores no deterministas en unit tests:** nada de reloj real (`Date.now()` / `datetime.now()`), `Math.random()`, red real, sistema de archivos compartido sin aislamiento ni `sleep(N)` arbitrarios para esperar asincronía.
- **NUNCA compartir estado mutable entre tests** sin resetearlo en `beforeEach` / `setup` / `fixture`.

---

## 6. Mocks, Stubs y Fakes: Uso Responsable

| Doble de prueba | Cuándo usarlo | Precaución |
| :--- | :--- | :--- |
| **Sin mocks (ideal)** | Funciones puras, validadores, transformadores | Siempre es la opción más robusta y rápida |
| **Fake (implementación ligera)** | Repositorios en memoria, reloj fijo, filesystem temporal | Mantiene comportamiento realista sin acoplar a llamadas internas |
| **Stub / Mock** | Fronteras externas (APIs HTTP, LLM, email, pagos) | Mockea solo la frontera, nunca el módulo bajo prueba; restaura/limpia tras cada test |

- **Regla de oro:** si un test necesita 8 mocks distintos para preparar el escenario, es una señal de que el código de producción está demasiado acoplado; repórtalo o refactoriza antes de seguir añadiendo mocks frágiles.

---

## 7. Flujo para Tests de Regresión (Bugfixing)

Cuando la tarea sea corregir un bug:
1. **Escribe primero el test** que reproduce exactamente el bug con las entradas reales que lo provocan.
2. **Ejecútalo y confirma que FALLA** por la razón esperada.
3. **Aplica el fix** en el código de producción.
4. **Vuelve a ejecutar el test** (y la suite relacionada) y confirma que PASA.

---

## 8. Ejecución y Reporte Honesto

Al terminar de escribir o modificar tests, la IA debe:
1. **Ejecutar los tests realmente** después de la última edición (no asumir que pasan por inspección visual).
2. **Reportar con precisión el alcance:**
   - Comando exacto ejecutado.
   - Número de tests que pasaron, fallaron o se saltaron (*skipped*).
   - Si fue una ejecución parcial/filtrada (un archivo concreto) o con mocks de servicios externos, indicarlo explícitamente en lugar de decir "todas las pruebas del sistema pasan".

---

## 9. Checklist Rápida de Calidad de Tests

1. **Convención:** ¿Usa el framework, carpeta y nomenclatura del proyecto?
2. **Claridad:** ¿Se entiende qué comportamiento valida solo leyendo el nombre y el bloque AAA?
3. **Cobertura útil:** ¿Incluye caso feliz, casos borde y casos de error?
4. **No tautología:** ¿Los valores esperados son concretos y no copian la lógica de producción?
5. **Determinismo:** ¿Pasa siempre igual sin depender de red, reloj real, orden ni `sleep`?
6. **Aislamiento:** ¿Limpia mocks y estado compartido entre ejecuciones?
7. **Verificación real:** ¿Se ejecutó tras el último cambio y pasaron todas las assertions sin relajarlas?
