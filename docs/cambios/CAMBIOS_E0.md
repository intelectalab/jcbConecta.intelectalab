# E0 · Documento de cambios

Fecha: 07/12/2026. Verificado en local (MySQL 8.0.46 en Docker, `php artisan serve`, `npm run dev`).

## 1. Pantallas entregadas y revisión contra el prototipo

| Pantalla | Igual al prototipo | Diferencias y motivo |
|---|---|---|
| Ingresar | Correo, contraseña, "Mantener sesión", "¿Olvidaste tu contraseña?", modal "Recuperar contraseña". | Sin "Acceso rápido para la demostración" (solo era para la demo). La pestaña "Crear cuenta" llega en E1. |
| Verificación en dos pasos | Código de 6 dígitos, "Verificar e ingresar", "Volver". | La primera vez muestra la clave para la app autenticadora (antes no existía configuración real). Sin código QR: necesita un paquete adicional (ver pregunta Q1). |
| Crear contraseña | Medidor de fortaleza con las etiquetas del prototipo. | Pantalla nueva aprobada (enlace de correo). |
| Equipo y permisos | Usuario (nombre y correo), Rol, Estado, Activar/Desactivar, "Agregar usuario" (Nombre, Correo, Rol), Matriz de permisos. | Agrega "Reenviar acceso" (el usuario crea su contraseña con un enlace). La matriz muestra los módulos que existen hoy; crece con cada entrega. |
| Bitácora de auditoría | Filtro de texto; columnas Fecha y hora, Usuario, Acción, Módulo. | Agrega paginación (25 por página) para datos reales. |
| Configuración | Comisión A, Margen B, Filtrar datos de contacto. | Agrega Tasa de impuesto y Costeo referencial (P-04 y P-23). "Límites de video por plan" se muestra en E1 con los planes. "Seguridad y accesos" se reemplazó por Equipo y permisos (P-05). |
| Papelera | No existe en el prototipo (regla 3). | En E0 solo registra Usuarios; cada entrega agrega sus entidades. |
| Mi cuenta y seguridad | Pestañas Perfil, Notificaciones, Seguridad; 6 eventos x "En la app" / "Correo"; contraseña actual y nueva con medidor; dos pasos; sesiones activas con "Cerrar"; tarjeta de privacidad en todas las pestañas. | Perfil muestra datos del usuario (los de la empresa llegan en E1). Sin columna WhatsApp (Fase 2). Se agrega "Repite la nueva contraseña". Pestañas Direcciones y Plan: E1. "Leer la política" muestra el texto en la tarjeta; "Solicitar mis datos" queda para E6. |
| Campana de notificaciones | Lista, "Marcar todas como leídas", "Cerrar", contador. | Sin cambios. |

## 2. Capturas (datos reales de la base local)

| Captura | Qué muestra |
|---|---|
| ![Bitácora](../capturas/e0/02-bitacora.jpg) | Bitácora después del primer ingreso del administrador: eventos reales "Ingresó al sistema" y "Configuró la verificación en dos pasos". |
| ![Validación](../capturas/e0/03-equipo-validacion.jpg) | Agregar usuario sin rol: "El campo rol es obligatorio." |
| ![Usuario agregado](../capturas/e0/04-equipo-usuario-agregado.jpg) | Usuario de Finanzas agregado, aviso de correo enviado y matriz de permisos. |
| ![Crear contraseña](../capturas/e0/05-crear-contrasena-validacion.jpg) | Enlace de correo: contraseña corta rechazada y medidor en "Débil". |
| ![Menú Finanzas](../capturas/e0/06-menu-finanzas.jpg) | El usuario de Finanzas solo ve Bitácora y Mi cuenta. |
| ![Seguridad](../capturas/e0/07-cuenta-seguridad.jpg) | Contraseña actual incorrecta rechazada, dos pasos obligatoria, sesión actual, privacidad aceptada. |
| ![Configuración](../capturas/e0/08-configuracion.jpg) | Parámetros agrupados con su descripción. |
| ![Papelera](../capturas/e0/09-papelera.jpg) | Papelera vacía con su estado vacío. |

La captura de la configuración de dos pasos no se incluye porque muestra la clave secreta del administrador.

## 3. Verificación

**Pruebas automáticas** (`php artisan test`): 24 pruebas, 24 correctas. Cubren:
- todas las rutas declaradas en `permisos_rutas.php`, con el middleware `permiso`, y módulos existentes;
- credenciales incorrectas, límite de intentos (429), vencimiento del token, dos pasos obligatorios (el token temporal no da acceso), cierre por inactividad, usuario desactivado, recuperación sin revelar cuentas, mensajes 401 en español;
- menú por rol y bloqueo 403 de módulos sin permiso;
- alta de usuario con correo y bitácora, rol inválido, no desactivarse a sí mismo, al menos un Administrador activo, cierre de sesiones al desactivar;
- configuración con validación de rango y registro en bitácora; bitácora inmutable y filtro;
- borrado en cascada con la misma fecha, restauración solo de los hijos borrados con el padre, bloqueo por documento cerrado, Papelera por API.

**En el navegador** (con datos reales):
- ingreso del administrador con dos pasos;
- alta de un usuario de Finanzas, enlace de correo leído del log, creación de contraseña con validación;
- ingreso del usuario de Finanzas con dos pasos, su menú, bloqueo de `/equipo`;
- aceptación de la política de privacidad, cambio de contraseña con contraseña actual incorrecta;
- Configuración y Papelera como administrador.

**SQL**: `DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql` ejecutado en una base temporal (verificaciones correctas) y la sección 4 ejecutada dos veces sin duplicar datos.

**Migraciones**: `migrate`, `migrate:rollback` y `migrate` otra vez sin errores.

## 4. Lo que no se pudo comprobar
- Envío real de correos: no hay SMTP; los correos quedan en `storage/logs/laravel.log`.
- Dos pasos con una app autenticadora real: los códigos se calcularon en el servidor con la misma clave.
- Cierre por inactividad esperando 30 minutos en el navegador: se comprobó con prueba automática (API) y el temporizador del navegador no se esperó completo.
- Vista en celular: el diseño es adaptable, pero no se revisó en pantalla pequeña.
- Despliegue en el servidor Ubuntu: no se hizo (sin autorización).
- Velocidad: con `php artisan serve` cada petición tarda unos 0,45 s y se atienden de a una; en php-fpm no aplica.

## 5. Defectos encontrados durante la construcción (ya corregidos antes de la entrega)
- La tabla de permisos no encontraba rutas con punto en el nombre (`auth.login`) y respondía 403. Lo detectó `AccesoTest`.
- El control de sesión fallaba con los tokens simulados de las pruebas. Lo detectó la suite de pruebas.
