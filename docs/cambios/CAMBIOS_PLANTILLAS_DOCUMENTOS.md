# Plantillas e indicaciones para los documentos de las empresas

Fecha: 23/12/2026. Pedido: que las empresas no manden su documentación de cualquier forma.

## 1. Qué se cambió
Antes solo la carta de responsabilidad tenía un modelo. Ahora los 14 documentos dicen «Qué debe tener», y los que redacta la propia empresa tienen un formato en PDF para llenar y firmar (D-30).

| Documento | Quién lo presenta | Formato para llenar |
|---|---|---|
| Carta de responsabilidad | Fabricante | Sí (ya existía) |
| Registro de marca o autorización de uso | Fabricante | Sí: autorización que firma el titular, si la marca es de otro |
| Muestras de producto | Fabricante | Sí: ficha para 5 productos |
| Referencias comerciales | Fabricante y comprador | Sí: 3 referencias |
| Declaración de cumplimiento | Fabricante | Sí |
| Ficha RUC, documento del representante, foto del local, constancias bancaria y de detracciones, logo | Fabricante | No: solo indicaciones |
| Registro mercantil / RIF, cédula del representante | Comprador | No: solo indicaciones |

Los que emiten SUNAT, el banco, Indecopi o un registro se presentan tal como los entregan: un formato propio no los reemplaza.

## 2. Dónde se ve
- **Crear cuenta**, paso «Documentos»: «Descargar formato» y «Qué debe tener» en cada documento.
- **Mi verificación** (fabricante): lo mismo, al adjuntar o reemplazar.
- **Evaluación de fabricantes** y **Compradores** (JCB): lo mismo, para revisar con el mismo criterio o reenviar el formato.
- **App Android 1.0.1, ya instalada:** al crear la cuenta aparece «Descargar el modelo» en los documentos con formato. Las indicaciones y los formatos de «Mi verificación» no se ven en la app todavía.

## 3. Límites
- El sistema no lee el contenido del archivo: JCB sigue verificando cada documento a mano.
- **Los textos de la declaración, la autorización de marca y la carta son preliminares: JCB debe validarlos con su asesor legal.**

## 4. Archivos
- **Backend:** `config/documentos_empresa.php` (indicaciones y formatos: se editan ahí), `resources/views/pdf/plantillas/`, `RegistroController::plantilla`, `DocumentoService::guia`, ruta pública `registro.plantilla`. La dirección anterior de la carta sigue funcionando. Las descargas tienen su propio límite (30 por minuto), para que bajar formatos no impida enviar el registro.
- **Web:** `components/empresas/GuiaDocumento.jsx`, `ExpedienteDocumentos.jsx`, `Registro.jsx`, `services/registro.js`; autoayuda de Mi verificación y Evaluación.
- **App:** solo el texto de la autoayuda.
- **Base de datos:** sin cambios.

## 5. Capturas y formatos (`docs/capturas/plantillas-documentos`)
`01-registro.jpg`, `02-evaluacion.jpg` y los seis formatos en PDF (`03` a `08`).

## 6. Pruebas
- **Backend:** 145 de 145 (1 nueva: los 14 documentos tienen indicaciones, los 6 formatos se descargan y no gastan el límite del registro).
- **Web:** compilación correcta y sin advertencias nuevas. En el navegador: descarga de los 5 formatos del fabricante, registro en escritorio y celular, Mi verificación y Evaluación, sin errores en la consola.
- **Servidor de desarrollo:** publicado el 23/12/2026. Los 6 formatos se descargan y el registro del comprador muestra los suyos.
- **Sin revisar en pantalla:** los documentos en «Compradores» y la app en un celular.
