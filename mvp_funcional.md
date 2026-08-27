## Documento Funcional: Módulo de Grabación de Clips (MVP)

Este documento detalla los requerimientos para desarrollar y probar la funcionalidad principal de tu aplicación de ticketing: la **captura de clips de pantalla con video y audio** directamente desde el navegador, antes de construir el resto de la plataforma.

---

### 1. Objetivo del MVP

Permitir al usuario reportar un error grabando un fragmento visual y auditivo de su pantalla, el cual se adjuntará automáticamente como evidencia en un formulario de ticket básico.

---

### 2. Alcance y Funcionalidades (User Stories)

* **RF-01: Botón de Inicio de Grabación**
* *Como* usuario, *quiero* hacer clic en un botón "Grabar pantalla" en el formulario de ticket *para* iniciar la captura del problema.


* **RF-02: Selección de Pantalla/Ventana**
* *Como* navegador, *debo* mostrar el selector nativo para que el usuario elija qué pantalla, ventana o pestaña desea grabar, solicitando también el permiso para el uso del micrófono.


* **RF-03: Controles de Grabación**
* *Como* usuario, *quiero* visualizar una barra flotante o indicadores en pantalla con un botón de **Detener (Stop)** y opcionalmente **Pausa**, *para* controlar cuándo finaliza mi explicación.


* **RF-04: Vista Previa (Preview)**
* *Como* usuario, *quiero* ver un reproductor con el video grabado inmediatamente después de pulsar "Detener" *para* verificar que el problema quedó registrado correctamente antes de enviarlo.


* **RF-05: Adjuntar y Enviar**
* *Como* sistema, *debo* empaquetar el video generado (en formato `.webm` o `.mp4`) y adjuntarlo al formulario junto con un campo de texto para el título y la descripción del ticket.



---

### 3. Requerimientos Técnicos Básicos

* **Frontend:** HTML5, CSS3 y JavaScript vanilla (o el framework de tu preferencia como React/Vue).
* **APIs Web utilizadas:**
* `navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })` para capturar pantalla y sonido del sistema/micrófono.
* `MediaRecorder` para procesar y almacenar los datos en un objeto `Blob`.


* **Compatibilidad:** Navegadores basados en Chromium (Google Chrome, Microsoft Edge, Brave) y Firefox en equipos de escritorio (las limitaciones móviles en grabación de pantalla suelen requerir enfoques nativos, por lo que este MVP se enfocará en escritorio).

---

### 4. Flujo de Usuario (UX Flow)

1. El usuario entra a la web y hace clic en **"Crear Ticket"**.
2. Hace clic en el botón **"Grabar video del problema"**.
3. El navegador le pregunta qué pestaña o pantalla desea compartir.
4. El usuario reproduce el error en su pantalla mientras habla explicando qué sucede.
5. Hace clic en **"Detener grabación"**.
6. Aparece el video resultante en miniatura con la opción de **"Volver a grabar"** o **"Aceptar y enviar ticket"**.
