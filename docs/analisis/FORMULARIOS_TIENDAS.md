# Borrador de los formularios de datos de Google Play y App Store

Fecha: 11/12/2026 (APP-6). Estado: **borrador para que JCB lo revise**. Lo llena quien tenga las cuentas de desarrollador (P-71, a nombre de JCB). Se basa en lo que la app recoge realmente al 11/12/2026 y en la política de privacidad de `config/privacidad.php`, también en borrador (P-80).

Antes de enviarlos:
- La web debe estar publicada en el servidor con las páginas `/privacidad` y `/eliminar-cuenta`.
- APP-7 (11/12/2026) ya está reflejada: las notificaciones push agregan el token de Firebase del teléfono (fila «ID del dispositivo») y Firebase Cloud Messaging como proveedor que procesa datos para la app.

## 1. Direcciones que piden las dos tiendas

| Campo | Valor |
|---|---|
| Política de privacidad | `https://[dominio de la web]/privacidad` |
| Eliminar la cuenta (Google Play) | `https://[dominio de la web]/eliminar-cuenta` |
| ¿Se puede eliminar la cuenta desde la app? | Sí: Mi cuenta, pestaña Seguridad, «Eliminar mi cuenta» |
| ¿Se conservan datos al eliminar? | Sí. Las órdenes, pagos, expedientes y conversaciones de los trabajos hechos se conservan al menos 5 años (obligación legal y derecho de la otra empresa). La empresa y el usuario quedan dados de baja (P-79). |

## 2. Google Play · Seguridad de los datos

**Preguntas generales:**
- ¿La app recopila o comparte datos del usuario? **Sí, recopila.**
- ¿Los datos se cifran en tránsito? **Sí** (HTTPS, cuando el servidor de producción lo tenga; el de desarrollo debe tenerlo antes de publicar).
- ¿El usuario puede pedir que se eliminen sus datos? **Sí** (ver la sección 1).

**Datos que se recopilan.** Ningún dato se comparte con terceros para publicidad. La otra empresa de cada operación ve lo necesario para trabajar; Google Play no lo cuenta como «compartir» porque es parte del servicio que el usuario pidió.

| Tipo de dato (categoría de Google) | ¿Obligatorio? | Para qué |
|---|---|---|
| Información personal: nombre | Sí | Funcionamiento de la app, gestión de la cuenta |
| Información personal: correo electrónico | Sí | Gestión de la cuenta, comunicaciones de la app |
| Información personal: teléfono | No | Comunicaciones de la app |
| Información personal: otra (RUC o RIF, razón social, ciudad, país) | Sí | Funcionamiento de la app, prevención de fraudes |
| Información financiera: otra (montos de anticipos, pagos y comprobantes) | No | Funcionamiento de la app |
| Mensajes: otros mensajes en la app (chat protegido y tickets) | No | Funcionamiento de la app, prevención de fraudes |
| Fotos y videos | No | Funcionamiento de la app (fotos y video de productos) |
| Archivos y documentos | No | Funcionamiento de la app (documentos de la empresa y evidencias) |
| Actividad en la app: otras acciones (bitácora) | Sí | Seguridad, prevención de fraudes |
| ID del dispositivo u otros identificadores | Sí | Seguridad (sesiones activas con IP y tipo de dispositivo) y funcionamiento de la app (token de Firebase para las notificaciones push, solo si el usuario las permite). |

**No se recopila:** ubicación, contactos, calendario, audio, salud, historial web, apps instaladas, identificador de publicidad.

## 3. App Store · Privacidad de la app («etiqueta nutricional»)

- **Rastreo (App Tracking Transparency):** la app **no rastrea**. No hace falta pedir permiso de rastreo.
- **Datos vinculados al usuario:** todos los de la tabla de la sección 2, en estas categorías de Apple:
  - Información de contacto: nombre, correo, teléfono.
  - Contenido del usuario: fotos o videos, otro contenido (mensajes y documentos).
  - Información financiera: otra información financiera.
  - Identificadores: ID del usuario, ID del dispositivo.
  - Uso: interacción con el producto (bitácora).
- **Para qué:** funcionalidad de la app. No se usa para publicidad, analítica de terceros ni personalización.
- **Datos no vinculados:** ninguno.

## 4. Permisos del teléfono

| Permiso | Android | iPhone (texto que ve el usuario) | Cuándo se pide |
|---|---|---|---|
| Internet | `INTERNET` (no se muestra) | No aplica | Siempre |
| Cámara | La pide el selector de fotos del sistema | «JCB CONECTA usa la cámara solo cuando eliges tomar una foto de tus productos.» | Al tocar «Tomar foto» en Mis productos |
| Fotos | Selector de fotos del sistema, sin permiso de almacenamiento | «JCB CONECTA usa tus fotos solo cuando eliges adjuntar las fotos o el video de tus productos.» | Al elegir fotos o el video de un producto |
| Notificaciones | `POST_NOTIFICATIONS`: Android 13 en adelante pregunta «¿Permitir que JCB CONECTA te envíe notificaciones?» | Lo pregunta el sistema (no lleva texto propio) | Al ingresar por primera vez |

Se quitó el permiso de micrófono del iPhone: la app no graba video, solo lo elige de la galería.

## 5. Otros datos de las fichas

- **Público:** empresas (compradores y fabricantes). No es para menores; clasificación de contenido «Todos» / 4+, sin contenido sensible.
- **Cuenta de prueba para la revisión:** las dos tiendas exigen un usuario y una contraseña de prueba con datos de ejemplo. JCB debe crear un comprador y un fabricante de demostración en el servidor de producción.
- **Anuncios:** no tiene.
- **Compras dentro de la app:** no tiene. Los planes se pagan fuera de la app (P-43 pendiente). Si en F2-5 se cobra la membresía dentro de la app, Apple puede exigir su sistema de pagos: revisarlo antes de esa entrega.
