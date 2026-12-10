# E1 · Documento de cambios

Fecha: 07/12/2026. Verificado en local (MySQL 8.0.46 en Docker, `php artisan serve`, `npm run dev`).

## 1. Revisión de pantallas contra el prototipo

| Pantalla | Igual al prototipo | Diferencias y motivo |
|---|---|---|
| Crear cuenta | 4 pasos y textos del prototipo: tipo de cuenta, razón social, RUC/RIF según tipo, país fijo (Perú/Venezuela), ciudad, contacto, correo, documentos por tipo y aceptación de términos. Pantalla final "Solicitud enviada". | Correo obligatorio (es el usuario de ingreso). Se agrega **Rubro principal** para fabricantes (el prototipo lo deja "Por definir"). Se exigen **los dos primeros documentos** (el prototipo decía eso pero aceptaba dos cualesquiera). Archivos reales en lugar de marcas simuladas. |
| Invitar fabricante | Nombre del taller, rubro y correo; "Enviar invitación". | El enlace precarga el registro y completa al mismo fabricante. |
| Fabricantes | Pestañas por estado, columnas Fabricante (RUC y punto), Rubro, Plan (selector), Estado; Invitar; Suspender y Reactivar. | Se agrega la pestaña **Rechazado** (P-11). "Aprobar" en la lista se reemplazó por **Evaluar**, porque aprobar exige la regla de la Evaluación. Faltan las columnas **Calificación** y **Productos**: llegan con calificaciones (E4) y productos (E2). |
| Evaluación de fabricantes | Tabla (fabricante, estado, expediente n/6, puntaje), detalle con 6 documentos, 4 criterios de 1 a 5, puntaje promedio y Aprobar, Pedir más información, Rechazar, con la regla de 4 documentos y 3,0. | Rechazar deja **Rechazado** (antes Suspendido). Se exige evaluar los 4 criterios antes de aprobar. Se puede ver cada documento. |
| Compradores | Columnas Comprador (alta), Ciudad, Contacto, Plan, Estado; Aprobar, Suspender y Reactivar. | Se agrega **Documentos** (ver y verificar), necesario para revisar antes de aprobar. Confirmación antes de cada cambio de estado. |
| Membresías | Planes de comprador y de fabricante con precio y límites; texto sobre límites de video y enlaces a Fabricantes y Compradores. | Planes **editables** (el prototipo dice que los límites se ajustan por plan) y bandeja de **solicitudes de cambio de plan** (P-10). |
| Mi membresía | Tarjetas de plan con "Plan actual", precio y beneficios del prototipo. | "Cambiar a X" pasa a **Solicitar cambio a X**: JCB lo aplica al confirmar el pago (P-10). Aviso de plan por premio preparado para E6. |
| Perfil del fabricante | Razón social, RUC, Rubro, Punto de producción, Estado, Miembro desde. | Sin diferencias. Ver E4. |
| Mi verificación | 6 documentos con estado, Adjuntar, Evaluación de JCB con estrellas, aviso "n/6 documentos verificados…". | Adjuntar deja el documento **Pendiente** hasta que JCB lo verifique (el prototipo lo marcaba verificado al instante). |
| Mi cuenta (empresa) | Datos de la empresa (razón social, RUC/RIF, contacto, teléfono, correo, ciudad), Documentos verificados, Direcciones de entrega (nombre, dirección, principal), Plan actual con "Ver y cambiar plan". | Razón social y RUC/RIF solo lectura. Los documentos muestran su estado real (el prototipo decía siempre "Verificado"). |
| Configuración | "Límites de video por plan". | Se toman de los planes reales. |

## 2. Capturas (datos reales de la base local)

| Captura | Qué muestra |
|---|---|
| ![](../capturas/e1/01-registro-datos-validacion.jpg) | Crear cuenta: datos vacíos, "Completa todos los datos de la empresa." |
| ![](../capturas/e1/02-registro-documentos-validacion.jpg) | Documentos obligatorios sin adjuntar. |
| ![](../capturas/e1/03-registro-confirmar.jpg) | Confirmación con el resumen y la aceptación de términos. |
| ![](../capturas/e1/04-compradores-documentos.jpg) | Documentos del comprador verificados por JCB. |
| ![](../capturas/e1/05-compradores-aprobado.jpg) | Comprador aprobado (Activo). |
| ![](../capturas/e1/06-e1-e2-contrasena-guardada.jpg) | Corrección E1 y E2: tras crear la contraseña se llega a Ingresar con el mensaje nuevo. |
| ![](../capturas/e1/07-mi-membresia-solicitud.jpg) | Comprador solicita el plan Business. |
| ![](../capturas/e1/08-cuenta-datos-empresa.jpg) | Mi cuenta: datos de la empresa y documentos. |
| ![](../capturas/e1/09-direcciones-entrega.jpg) | Dirección de entrega agregada como principal. |
| ![](../capturas/e1/10-fabricantes-invitado.jpg) | Fabricantes: uno en revisión y uno invitado. |
| ![](../capturas/e1/11-registro-por-invitacion.jpg) | Registro desde la invitación con datos precargados. |
| ![](../capturas/e1/12-evaluacion-regla.jpg) | Evaluación: 3 documentos verificados y promedio 4; la regla impide aprobar. |
| ![](../capturas/e1/13-evaluacion-aprobado.jpg) | Fabricante aprobado con 4 documentos verificados. |
| ![](../capturas/e1/14-membresias-aplicada.jpg) | Membresías: solicitud aplicada con su referencia de pago. |
| ![](../capturas/e1/15-mi-verificacion.jpg) | Mi verificación del fabricante con documentos y estrellas. |

## 3. Verificación
- **Pruebas automáticas**: 35 de 35 correctas. Las 11 nuevas de E1 cubren:
  - registro con usuario inactivo, documentos y aviso a JCB;
  - validaciones del registro y tipos de archivo;
  - regla de aprobación con envío de acceso;
  - rechazo;
  - invitación;
  - estados del comprador;
  - permisos sobre archivos (dueño, otro comprador, Almacén, Comercial);
  - aislamiento del portal por empresa (403/404 con ids ajenos);
  - solicitud y aplicación de plan;
  - edición de planes.
- **En el navegador**:
  - registro de un comprador con documentos;
  - verificación y aprobación;
  - creación de contraseña con sesión abierta (E1 y E2);
  - ingreso del comprador, solicitud de plan, datos y dirección;
  - invitación de fabricante y registro precargado;
  - evaluación con la regla;
  - aprobación, aplicación del plan;
  - ingreso del fabricante, Mi verificación (adjuntar), Perfil.
- **SQL**: secciones 1 a 6 ejecutadas en una base temporal; la sección 6 se ejecutó dos veces sin duplicar; los conteos coinciden con la base de desarrollo.
- **Migraciones**: `migrate`, `migrate:rollback --step=2` y `migrate` sin errores.

## 4. Lo que no se pudo comprobar
- **Abrir un documento en una pestaña nueva**: el navegador de pruebas bloquea pestañas emergentes. Se comprobó que la API entrega el archivo (200) y las pruebas automáticas cubren los permisos.
- **Adjuntar archivos**: se simuló la selección de archivos en el navegador de pruebas; no se usó el selector de archivos del sistema operativo.
- **Correo**: el de aprobación, el de invitación y los avisos se leyeron del log; no hay SMTP.
- **Aprobación del fabricante**: para probarla se agregó un 4.º documento desde el servidor, por el defecto E3.
- **Vista en celular**: no se revisó.

## 5. Defectos encontrados (pendientes de aprobación)

**E3 · Un fabricante nuevo no puede completar los 4 documentos que exige la aprobación**
- **Dónde**: Crear cuenta (solo ofrece 3 documentos de fabricante) y Evaluación (exige 4 verificados).
- **Qué ve el usuario**: el fabricante no puede ingresar hasta ser aprobado, así que no puede subir el 4.º. JCB ve "Para aprobar se requieren al menos 4 documentos verificados" y no tiene forma de destrabarlo. El prototipo tiene la misma contradicción.
- **Propuesta**: en Crear cuenta mostrar los 6 documentos del fabricante (los 2 primeros obligatorios y el resto opcional). Además, permitir que un fabricante "En revisión" ingrese solo a Mi verificación y Mi cuenta para completar su expediente cuando JCB le pida más información.

**E4 · "Punto de producción" no se puede cargar en ninguna pantalla**
- **Dónde**: Perfil del fabricante y Fabricantes muestran el campo, pero ni Crear cuenta ni Mi cuenta lo piden.
- **Qué ve el usuario**: "—" en Punto de producción.
- **Propuesta**: agregarlo a Crear cuenta (fabricante) y a Datos de la empresa en Mi cuenta.

## 6. Defectos corregidos durante la construcción (antes de la entrega)
- Las fechas sin hora (fecha de alta) se mostraban un día antes, por la conversión a la zona de Lima.
- Si el navegador bloqueaba la pestaña nueva al ver un documento, la aplicación navegaba hacia el archivo y el usuario salía del sistema. Ahora se descarga sin salir.
- Las pruebas de E0 que esperaban el menú exacto de esa entrega se ajustaron para comprobar presencia y ausencia de módulos.
