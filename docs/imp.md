# Plan de Implementación: Sistema de Autenticación Firebase (Google SSO), Aprobación de Usuarios y Roles

Este plan detalla la arquitectura e implementación completa del sistema de usuarios para **Ticketator**, utilizando **Firebase Authentication (Google SSO)**, una colección de usuarios en Firestore (`users`), un flujo de aprobación de cuentas para nuevos registros (con notificación por correo a `brain@npr.cl`) y un panel de gestión/aprobación de usuarios exclusivo para el Dev. Además, se mantendrá un toggle discreto para desarrollo con perfiles simulados.

---

## 1. Arquitectura y Flujo de Usuarios

```mermaid
flowchart TD
    A["Usuario llega a la App"] --> B{"¿Autenticado en Firebase?"}
    B -- No --> C["Pantalla de Login con Google SSO"]
    C --> D["Iniciar sesión con Google"]
    D --> E["Verificar documento en Firestore users/uid"]
    
    E -- No existe --> F["Crear doc users/uid con status: pending"]
    F --> G{"¿Es brain@npr.cl?"}
    G -- Sí --> H["Auto-asignar role: dev, status: approved"]
    G -- No --> I["Disparar correo a brain@npr.cl: Solicitud de acceso"]
    
    E -- Existe --> J{"Verificar status"}
    I --> K["Pantalla: Cuenta pendiente de aprobación"]
    
    J -- "status == pending" --> K
    J -- "status == rejected" --> L["Pantalla: Acceso Denegado / Rechazado"]
    J -- "status == approved" --> M["Acceso concedido a Ticketator"]
    
    H --> M
    M --> N{"¿Es Dev brain@npr.cl?"}
    N -- Sí --> O["Vista Dev + Gestión de Usuarios"]
    N -- No --> P["Vista Usuario Reportador"]
```

---

## 2. Modelo de Datos (`users` en Firestore `ticketator`)

Cada usuario autenticado tendrá su documento en la colección `users` con el ID de su Firebase UID:

```typescript
export type UserRole = 'user' | 'dev';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  id: string; // Firebase UID
  email: string;
  name: string;
  avatar: string; // Foto de perfil de Google o avatar por defecto
  role: UserRole; // 'dev' si es brain@npr.cl o asignado manualmente, 'user' por defecto
  status: UserStatus; // 'approved', 'pending', 'rejected'
  companyName?: string; // Empresa a la que pertenece (editable en el panel)
  department?: string; // Departamento o área
  phone?: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
}
```

---

## 3. Componentes y Cambios Propuestos

### A. Configuración de Firebase & Auth Context
- **[config/firebase.ts](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/config/firebase.ts)**:
  - Inicializar y exportar `auth = getAuth(app)` y `GoogleAuthProvider`.
- **[services/userService.ts](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/services/userService.ts)** *(Nuevo)*:
  - Manejo CRUD de usuarios en Firestore (`ticketator` DB).
  - Suscripción en tiempo real a la lista de usuarios (para el panel Dev).
  - Funciones: `approveUser(uid, role, companyName)`, `rejectUser(uid)`, `updateUserProfile(uid, data)`.
  - Creación automática del documento de usuario al hacer login si no existe.
- **[context/AuthContext.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/context/AuthContext.tsx)**:
  - Integrar listener de `onAuthStateChanged`.
  - Escuchar cambios en tiempo real del perfil Firestore del usuario autenticado.
  - Métodos `signInWithGoogle()`, `signOut()`.
  - Modo Desarrollador / Simulación: Switch opcional oculto tras un parámetro `?dev_mock=true` o un dropdown colapsable discreto en la esquina inferior solo visible en entorno de desarrollo (`import.meta.env.DEV`), permitiendo probar como otros roles sin romper el flujo real.

### B. Pantallas de Autenticación y Estados de Cuenta
- **[components/auth/LoginView.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/components/auth/LoginView.tsx)** *(Nuevo)*:
  - Diseño moderno, limpio y con branding de Ticketator.
  - Botón de "Continuar con Google".
  - Mensajes de estado claros y elegantes.
- **[components/auth/PendingApprovalView.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/components/auth/PendingApprovalView.tsx)** *(Nuevo)*:
  - Pantalla amigable cuando el usuario tiene `status === 'pending'`, indicando que se ha notificado a `brain@npr.cl` y que su cuenta está a la espera de autorización.
  - Botón para cerrar sesión o comprobar estado.

### C. Gestión y Aprobación de Usuarios (Zona Dev)
- **[components/admin/UserManagementModal.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/components/admin/UserManagementModal.tsx)** o vista dedicada:
  - Accesible desde el Header para el rol `dev` (con badge indicador de solicitudes pendientes).
  - Listado de usuarios con pestañas: **Pendientes de Aprobación**, **Activos / Aprobados**, **Rechazados**.
  - Acciones rápidas: Aprobar (asignando Empresa y Rol 'user' o 'dev'), Rechazar, Editar Empresa/Depto.

### D. Notificaciones por Correo Automáticas
- **[functions/src/index.ts](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/functions/src/index.ts)**:
  - Trigger Firestore `ticketator_onUserCreated` o en la función de registro: cuando se crea un usuario con `status: 'pending'`, enviar automáticamente un correo vía Resend a `brain@npr.cl` con enlace directo y detalles del usuario solicitante (Nombre, Correo, Fecha).
  - Opcional: Cuando el Dev aprueba un usuario (`status` pasa a `approved`), enviarle un correo de bienvenida al usuario confirmándole que ya puede ingresar a la plataforma.

### E. Integración en Header y App
- **[components/header/Header.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/components/header/Header.tsx)**:
  - Mostrar foto de perfil de Google, nombre, badge de rol y botón de "Cerrar Sesión".
  - Si es Dev, mostrar botón "Gestión de Usuarios" con contador de pendientes.
- **[src/App.tsx](file:///c:/Users/milen/Desktop/git26/SOL%20-%20TICKETATOR/src/App.tsx)**:
  - Control de flujo: si no está autenticado -> `LoginView`; si está pendiente -> `PendingApprovalView`; si está aprobado -> Dashboard normal.

---

## 4. Plan de Verificación

### Pruebas Funcionales:
1. **Login de Dev**: Iniciar sesión con `brain@npr.cl` -> verificar que se auto-aprueba y tiene rol `dev`.
2. **Login de Nuevo Usuario**: Iniciar sesión con otra cuenta de Google -> verificar que entra en `pending`, muestra la pantalla de espera y se despacha el correo de notificación a `brain@npr.cl`.
3. **Aprobación desde Panel Dev**: Desde la sesión de `brain@npr.cl`, entrar al panel de usuarios, aprobar al usuario y asignarle empresa.
4. **Acceso Inmediato**: Verificar en tiempo real (sin recargar) que el usuario aprobado obtiene acceso a la creación de tickets.
5. **Modo Dev Mocks**: Comprobar que en desarrollo se pueden seguir probando mocks rápidamente sin interferir con usuarios reales.
