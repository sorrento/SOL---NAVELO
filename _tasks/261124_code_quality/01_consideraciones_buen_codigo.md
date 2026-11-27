# 01. Consideraciones para un Buen Código: Los SÍ y los NO

> **Propósito:** Definir una guía práctica y accionable sobre qué hace que el código sea **mantenible, seguro, legible y fácil de evolucionar**. Este documento sirve como referencia base para desarrollo y revisión de código (*Code Review*) en el proyecto.

---

## 1. Mantenibilidad: El Principio Rector

El código se escribe una vez, pero se lee, depura y modifica decenas de veces. Un código es **mantenible** cuando cualquier persona del equipo (o tú mismo dentro de 6 meses) puede entenderlo, modificarlo y probarlo con bajo riesgo de romper otra cosa.

### ✅ SÍ
- **Optimizar para la lectura, no para la escritura:** Prioriza la claridad sobre el ingenio (*clever code*). Si un truco de una línea requiere 30 segundos para descifrarse, es peor que 5 líneas claras.
- **Alta cohesión y bajo acoplamiento:** Agrupa lo que cambia junto y mantén fronteras limpias entre módulos (UI, lógica de negocio, acceso a datos/APIs).
- **Aplicar la regla del Boy Scout:** Deja cada archivo que toques un poco más limpio de como lo encontraste (sin mezclar grandes refactors no relacionados en un PR de bugfix).
- **Mantener cambios locales y acotados:** Un cambio en una funcionalidad debería requerir tocar el menor número posible de archivos.

### ❌ NO
- **No escribir código "solo para ahora":** Los atajos sin deuda técnica documentada se convierten en la arquitectura permanente.
- **No acoplar lógica de negocio a detalles de infraestructura o UI:** Evita mezclar llamadas `fetch`/SQL/Firebase directamente dentro de componentes visuales complejos o funciones de cálculo puro.
- **No hacer refactors masivos mezclados con features:** Dificultan la revisión y el rollback.

---

## 2. Modularidad, Tamaño y Flujo de Control

La complejidad cognitiva crece exponencialmente con el anidamiento y la longitud de las funciones.

### ✅ SÍ
- **Funciones pequeñas y con propósito único:** Una función debe hacer una sola cosa bien. Si necesitas comentarios tipo `// Paso 1: ...`, `// Paso 2: ...` dentro de una función larga, probablemente son funciones privadas/helpers separados.
- **Anidamiento plano (*Early Return* / Cláusulas de guarda):** Valida precondiciones y casos de error al inicio de la función y retorna pronto.
- **Responsabilidad Única (SRP):** Separa validación, transformación de datos, efectos secundarios (I/O) y presentación.

```ts
// ✅ SÍ: Flujo plano con guard clauses
function calculateDiscount(user: User | null, total: number): number {
  if (!user || !user.isActive) return 0;
  if (total <= 0) return 0;

  return user.isVip ? total * 0.2 : total * 0.05;
}
```

### ❌ NO
- **No crear funciones de 150+ líneas ni componentes monolíticos:** Son difíciles de entender, probar y reutilizar.
- **No usar anidamiento profundo (`if` dentro de `if` dentro de `for`):** Más de 3 niveles de indentación suele indicar falta de extracción de helpers o de *early returns*.

```ts
// ❌ NO: Flecha hacia la derecha (Arrow Anti-pattern)
function calculateDiscount(user: User | null, total: number): number {
  if (user) {
    if (user.isActive) {
      if (total > 0) {
        if (user.isVip) {
          return total * 0.2;
        } else {
          return total * 0.05;
        }
      }
    }
  }
  return 0;
}
```

---

## 3. No Código Duplicado (DRY) vs. Abstracción Prematura

Duplicar lógica multiplica los bugs: cuando cambia una regla de negocio, es fácil actualizar un sitio y olvidar el otro. Sin embargo, abstraer demasiado pronto también daña la mantenibilidad.

### ✅ SÍ
- **Extraer lógica de negocio repetida:** Si dos sitios aplican la misma regla de cálculo, validación o formateo, unifícalo en un único helper o servicio compartido.
- **Parametrizar diferencias:** Cuando dos bloques hacen lo mismo variando solo un campo, etiqueta o umbral, usa una función parametrizada o una tabla/mapa de configuración.
- **Aplicar la *Regla de Tres*:** Duplicar una vez puede ser tolerable si aún no está claro el patrón; a la tercera vez (o cuando es una regla de negocio crítica), refactoriza.

### ❌ NO
- **No hacer *Copy-Paste* de bloques de código** cambiando solo nombres de variables.
- **No crear abstracciones prematuras ni "genéricas para todo":** Una abstracción incorrecta llena de flags booleanos (`doX(a, b, isCaseA, skipValidation, fromModal)`) es mucho más difícil de mantener que dos funciones simples y explícitas.

---

## 4. Nombres, Tipado y Contratos Explícitos

Los nombres y los tipos son la primera documentación del código; además, los tipos son verificables automáticamente por el compilador.

### ✅ SÍ
- **Nombres que revelan intención:** Usa verbos para funciones (`extractInvoiceData`, `normalizeCurrency`) y sustantivos claros para datos (`activeCasesCount`, `isReadyForReview`).
- **Tipado estricto en fronteras y modelos:**
  - En TypeScript: usa interfaces/tipos exactos, uniones discriminadas y evita `any`.
  - En Python: usa *type hints*, `Pydantic` o `dataclasses` en entradas/salidas de servicios y APIs.
- **Validar datos externos en la frontera:** Todo dato que entra desde un usuario, API externa, LLM o archivo debe validarse antes de propagarse al resto del sistema.

### ❌ NO
- **No usar abreviaturas crípticas ni nombres genéricos:** Evita `data`, `info`, `obj`, `temp`, `res2`, `mgr`, `proc`.
- **No abusar de `any`, `as unknown as X`, ni diccionarios sin estructura (`dict[str, Any]`):** Desactivan la red de seguridad del lenguaje y ocultan errores hasta producción.
- **No usar booleanos negativos en variables o parámetros:** `isNotDisabled = false` obliga a hacer doble negación mental; usa `isEnabled`.

---

## 5. Manejo de Errores y Resiliencia

El código mantenible falla de forma predecible, visible y con contexto suficiente para diagnosticar el problema sin adivinar.

### ✅ SÍ
- **Fallar rápido y explícitamente (*Fail Fast*):** Si falta una configuración obligatoria o un dato es inválido, lanza un error claro cuanto antes.
- **Preservar contexto al capturar errores:** Incluye qué operación falló y con qué identificador (sin exponer secretos ni PII).
- **Distinguir errores recuperables vs. fatales, y errores de cliente (4xx) vs. servidor (5xx):** Muestra mensajes útiles al usuario y detalles técnicos en logs estructurados.

### ❌ NO
- **No silenciar excepciones:** Nunca uses `catch (e) {}` o `except Exception: pass` sin una razón documentada y explícita. Es el camino más rápido hacia bugs silenciosos imposibles de depurar.
- **No usar excepciones para controlar el flujo normal** cuando un simple `if` o retorno `null`/`Option` es más claro.
- **No devolver errores genéricos tipo `"Error"` o `false`** perdiendo la causa raíz.

---

## 6. Fallbacks: Hacer Visible lo Invisible

Un **fallback silencioso** ocurre cuando una operación falla o un dato falta, y el código (muy frecuentemente generado por IA para "que no rompa") devuelve un valor por defecto, una heurística o un dato antiguo **sin avisar**. Esto convierte un fallo real en un **error invisible**: el sistema parece funcionar, pero muestra o guarda resultados falsos.

### ✅ SÍ
- **Preferir fallar explícitamente frente a inventar un valor:** Si falla una extracción, una llamada a API o falta un campo obligatorio, propaga el error o marca el estado como fallido (`status: "error"` / `null` explícito) en lugar de devolver `0`, `""` o `[]`.
- **Si un fallback es un requisito de negocio (modo degradado), hacerlo observable en 3 capas:**
  1. **Log estructurado (`warn`/`error`):** Registrar qué falló, por qué se activó el fallback y con qué ID/contexto.
  2. **Metadato en el resultado:** Devolver trazabilidad explícita (ej. `{ data, source: "fallback", warning: "..." }` o `isFallback: true`).
  3. **Visibilidad en UI/Reporte:** Indicar claramente al usuario que el dato mostrado proviene de un respaldo o cálculo aproximado, nunca presentarlo como dato primario verificado.
- **Acotar los valores por defecto (`??`):** Usar valores por defecto solo cuando la ausencia del dato es un estado normal y válido del dominio (ej. `page = params.page ?? 1`), nunca para tapar un error de parseo o red.

```ts
// ✅ SÍ: Fallback explícito y observable (solo si el negocio lo requiere)
type Result<T> =
  | { ok: true; data: T; isFallback: false }
  | { ok: true; data: T; isFallback: true; warning: string }
  | { ok: false; error: string };
```

### ❌ NO
- **No añadir fallbacks "por si acaso" sin aprobación:** La IA tiende a poner `try { ... } catch { return fallback }` o `or default_value` para evitar excepciones. Si no está especificado como requisito, **no se pone**.
- **No enmascarar errores de infraestructura como datos válidos:** Devolver `[]` cuando falla la base de datos o `0` cuando falla un tipo de cambio corrompe decisiones y cálculos posteriores.
- **No usar `||` en JavaScript/TypeScript para defaults** cuando `0`, `false` o `""` son valores válidos (`0 || 10` devuelve `10`; usa `??` solo cuando `null`/`undefined` es esperado).

```python
# ❌ NO: Fallback silencioso que oculta un bug real
def get_exchange_rate(currency: str) -> float:
    try:
        return fetch_live_rate(currency)
    except Exception:
        return 1.0  # El usuario verá importes mal calculados y nunca sabrá por qué
```

---

## 7. Seguridad por Diseño

La seguridad no es una capa final; es parte de la calidad básica del código.

### ✅ SÍ
- **Validar y sanitizar toda entrada no confiable:** Parámetros HTTP, formularios, archivos subidos, rutas de ficheros y respuestas de servicios externos o LLMs.
- **Usar consultas parametrizadas / ORMs / SDKs oficiales:** Nunca concatenar strings para construir queries SQL, comandos de shell o rutas de sistema de archivos.
- **Principio de mínimo privilegio:** Solicita y otorga solo los permisos estrictamente necesarios (en reglas de Storage/Firestore, tokens, roles de usuario y CORS).
- **Gestión segura de secretos:** Cargar claves, tokens y credenciales exclusivamente desde variables de entorno o gestores de secretos, nunca en el repositorio.
- **Proteger dependencias:** Mantener librerías críticas actualizadas y revisar vulnerabilidades conocidas.

### ❌ NO
- **No hardcodear secretos, API keys, contraseñas ni tokens** en el código fuente, tests o archivos de configuración versionados (aunque sea un entorno de pruebas).
- **No confiar en validaciones solo en el Frontend:** El cliente siempre puede ser manipulado; toda regla de autorización y validación crítica debe verificarse en el Backend.
- **No usar `eval()`, `exec()`, `dangerouslySetInnerHTML` o comandos shell con input dinámico** sin sanitización estricta o alternativa segura.
- **No registrar datos sensibles en logs:** Nunca loguear contraseñas, tokens JWT, headers `Authorization` ni datos personales innecesarios.

---

## 8. Patrones Recomendados (SÍ)

| Patrón | Cuándo usarlo | Beneficio en mantenibilidad |
| :--- | :--- | :--- |
| **Guard Clauses / Early Return** | Validaciones iniciales y casos borde | Reduce indentación y separa casos excepcionales del flujo principal |
| **Lookup Tables / Maps** | Múltiples ramas `if/else if` o `switch` por tipo/estado | Elimina código repetitivo; añadir un nuevo caso es añadir una entrada al mapa |
| **Composición sobre Herencia** | Compartir comportamiento entre componentes o servicios | Evita jerarquías rígidas y frágiles |
| **Inyección de Dependencias** | Servicios que usan APIs, reloj, BD o filesystem | Permite testear con mocks/fakes fácilmente sin acoplar implementaciones |
| **Funciones Puras para Lógica** | Cálculos, transformaciones, reglas de negocio | Deterministas, fáciles de entender y triviales de testear |
| **Adapter / Wrapper** | Integración con APIs externas o librerías de terceros | Aísla cambios externos a un solo archivo en lugar de toda la app |

---

## 9. Antipatrones a Evitar (NO)

| Antipatrón | Qué es | Por qué daña la mantenibilidad |
| :--- | :--- | :--- |
| **God Object / God Component** | Clase, archivo o componente gigante que lo hace todo | Imposible de leer, alto riesgo de regresiones, conflictos constantes en Git |
| **Spaghetti Code** | Flujo enredado, efectos secundarios ocultos, estado global mutado por todas partes | Cambiar una línea rompe otra parte inesperada |
| **Fallback Silencioso** | Capturar un fallo y devolver un valor por defecto/cache/heurístico sin avisar | Genera errores invisibles y datos corruptos que parecen válidos |
| **Magic Numbers & Strings** | Literales sueltos (`if status == 3`, `timeout = 86400`) sin constante | Nadie sabe qué significa el valor ni dónde más debe cambiarse |
| **Shotgun Surgery** | Un cambio pequeño obliga a editar 10 archivos distintos | Alto coste de cambio y alta probabilidad de olvidar un sitio |
| **Prop Drilling Extremo** | Pasar props a través de 5+ niveles de componentes que no las usan | Acopla componentes intermedios innecesariamente |
| **Premature Optimization** | Complicar el código por micro-rendimiento sin haber medido un cuello de botella | Sacrifica claridad a cambio de ganancias irrelevantes |
| **Código Muerto Comentado** | Bloques antiguos comentados "por si acaso" | Genera ruido visual y confusión; para recuperar historial está Git |
| **Comentarios que explican el "qué"** | `// suma 1 al contador` | Duplica el código y se desactualiza; comenta solo el **"por qué"** no obvio |

---

## 10. Testing y Verificabilidad

Un código que no se puede probar fácilmente suele estar mal diseñado (exceso de acoplamiento o efectos secundarios mezclados).

### ✅ SÍ
- **Diseñar pensando en la testabilidad:** Separa la lógica pura (fácil de testear unitariamente) de la capa de I/O.
- **Cubrir casos normales, límites y errores:** Nulls, listas vacías, formatos inválidos, fallos de red/timeout.
- **Tests deterministas e independientes:** No depender de orden de ejecución, hora actual sin mockear ni servicios externos reales en unit tests.

### ❌ NO
- **No testear detalles internos de implementación:** Testea el comportamiento observable (entradas/salidas), para poder refactorizar sin romper todos los tests.
- **No desactivar o relajar assertions para "hacer pasar" un test:** Si un test falla, arregla el código o actualiza el requisito si cambió intencionadamente.

---

## 11. Checklist Rápida antes de dar por Terminado un Cambio

1. **Legibilidad:** ¿Se entiende qué hace cada función sin tener que seguir 5 archivos distintos?
2. **Duplicación:** ¿He copiado algún bloque que debería ser un helper compartido?
3. **Tamaño y complejidad:** ¿Hay funciones demasiado largas o con más de 3 niveles de anidamiento?
4. **Tipos y contratos:** ¿He evitado `any` y validado los datos que vienen de fuera?
5. **Errores y fallbacks:** ¿Se manejan los fallos explícitamente, sin `catch` vacíos ni fallbacks silenciosos que oculten errores?
6. **Seguridad:** ¿Hay algún secreto, log sensible o entrada sin validar?
7. **Limpieza:** ¿He eliminado código muerto, `console.log` de depuración e imports sin usar?
8. **Comentarios:** ¿He preservado la documentación útil existente y comentado solo el *por qué* de decisiones no obvias?
