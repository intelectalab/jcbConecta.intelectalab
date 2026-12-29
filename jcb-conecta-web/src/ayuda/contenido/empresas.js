/** Autoayuda de las pantallas de compradores y fabricantes. Cada clave es la del módulo (tabla modulos). */
export default {
  inicio: {
    comprador: {
      proposito: 'Resume tu actividad: cotizaciones del mes, órdenes en curso, ofertas por aceptar y anticipos. Desde aquí llegas rápido al catálogo, a tus favoritos y a tus órdenes.',
      tareas: [
        { titulo: 'Revisar una oferta recibida', pasos: ['Busca la tarjeta «Cotizaciones por responder».', 'Pulsa «Revisar» en la cotización.', 'En «Mis cotizaciones», abre la cotización para aceptarla, rechazarla o contraofertar.'] },
        { titulo: 'Ver el avance de una orden', pasos: ['Busca la tarjeta «Mis órdenes».', 'Mira la barra de avance de hitos de cada orden.', 'Pulsa la orden para abrir su expediente.'] },
        { titulo: 'Buscar productos nuevos', pasos: ['Pulsa «Explorar catálogo».', 'O revisa «Recomendados para ti» y pulsa «Ver todos».', 'Pulsa un producto para ver su ficha.'] },
      ],
      preguntas: [
        { pregunta: '¿Qué significa «Cotizaciones del mes 3 / 5»?', respuesta: 'Es cuántas cotizaciones solicitaste este mes frente al límite de tu plan. Cuentan todas, también las rechazadas, salvo las que anuló JCB. El contador se reinicia el primer día de cada mes.' },
        { pregunta: '¿Qué cuenta como anticipo activo?', respuesta: 'Es la suma de tus anticipos pendientes, en verificación, confirmados o comprometidos con una orden. No incluye los aplicados, reembolsados ni cerrados. El detalle está en «Mis anticipos».' },
        { pregunta: '¿Qué es el aviso de Recomienda y gana?', respuesta: 'Muestra tus puntos, tu nivel y cuánto te falta para el siguiente premio. Pulsa «Ver programa» para recomendar empresas o canjear premios.' },
        { pregunta: '¿Por qué veo un aviso de plan como premio?', respuesta: 'Canjeaste un premio que te sube de plan por un tiempo. El aviso indica hasta qué fecha lo tienes y a qué plan vuelves después.' },
      ],
    },
    fabricante: {
      proposito: 'Resume tu taller en la plataforma: solicitudes por cotizar, órdenes activas, uso de tu plan, ventas por mes y tus productos más vistos.',
      tareas: [
        { titulo: 'Cotizar una solicitud nueva', pasos: ['Busca la tarjeta «Solicitudes por cotizar».', 'Pulsa «Cotizar» en la solicitud.', 'En «Solicitudes de cotización», abre la solicitud y responde con tu precio y plazo.'] },
        { titulo: 'Subir un producto', pasos: ['Pulsa «Subir producto».', 'Completa la ficha en «Mis productos».', 'Envíala a revisión de JCB.'] },
        { titulo: 'Revisar el uso de tu plan', pasos: ['Mira la tarjeta «Uso de tu plan».', 'Revisa productos usados, duración máxima de video y nivel de recomendación.', 'Pulsa «Ver planes» si necesitas más capacidad.'] },
      ],
      preguntas: [
        { pregunta: '¿De dónde sale mi calificación?', respuesta: 'Es el promedio de estrellas que te dan los compradores al recibir sus órdenes. Junto a ella ves cuántos pedidos entregaste.' },
        { pregunta: '¿Qué muestra «Mis productos más vistos»?', respuesta: 'Tus productos con más visitas en el mes, con las vistas y las cotizaciones que generó cada uno.' },
        { pregunta: '¿Qué es el nivel de recomendación?', respuesta: 'Depende de tu plan, de 1 a 3. Un nivel más alto ayuda a que tus productos aparezcan antes en «Recomendados» para los compradores.' },
        { pregunta: '¿Las ventas por mes incluyen la comisión de JCB?', respuesta: 'No. Se muestra el valor de tu mercadería, que es lo que corresponde a tu taller.' },
      ],
    },
  },

  catalogo: {
    proposito: 'Muestra los productos de fabricantes de Gamarra verificados por JCB. Puedes filtrarlos, ver su ficha, guardarlos en favoritos y pedir una cotización.',
    tareas: [
      { titulo: 'Pedir una cotización', pasos: ['Pulsa un producto para abrir su ficha.', 'En «Arma tu pedido», elige la cantidad: el total cambia al instante y te avisa si conviene pedir más.', 'Toca un color y los pedidos frecuentes, o escribe tus indicaciones.', 'Marca «Quiero una muestra antes de producir» si la necesitas.', 'Pulsa «Solicitar cotización».'] },
      { titulo: 'Juntar varios productos', pasos: ['En cada ficha, escribe la cantidad y pulsa «Agregar al carrito».', 'Abre «Mi carrito».', 'Revisa los productos y pulsa «Pedir cotizaciones».'] },
      { titulo: 'Cotizar por tallas y colores', pasos: ['Abre la ficha del producto.', 'Pulsa «Detallar tallas y colores».', 'Escribe las cantidades por color y talla.', 'Elige el Incoterm, la fecha requerida y las especificaciones.', 'Pulsa «Enviar solicitud».'] },
      { titulo: 'Filtrar productos', pasos: ['Escribe en «Buscar producto o fabricante».', 'Elige la categoría, el fabricante o el precio máximo, y el orden.', 'Pulsa una tarjeta (por ejemplo, «Tus favoritos» o «Con video») para ver solo esos productos; púlsala de nuevo para quitar el filtro.', 'Pulsa «Limpiar filtros» para volver a ver todo.'] },
      { titulo: 'Guardar un favorito', pasos: ['Toca el corazón en la tarjeta del producto.', 'O pulsa «Guardar» dentro de la ficha.'] },
    ],
    preguntas: [
      { pregunta: '¿Qué significa la etiqueta «Publicidad»?', respuesta: 'Son marcas que pagaron un espacio para destacarse: arriba del catálogo, en una categoría o primero en una búsqueda. Están verificadas por JCB como las demás, pero no son recomendaciones para ti.' },
      { pregunta: '¿Puedo hablar directamente con el fabricante?', respuesta: 'Sí, por el chat protegido con «Consultar por chat». Su dirección, teléfono y correo no se muestran, y los mensajes con datos de contacto se retienen para revisión.' },
      { pregunta: '¿Por qué no puedo solicitar más cotizaciones?', respuesta: 'Alcanzaste el límite mensual de tu plan. Puedes esperar al mes siguiente o pagar un plan superior en «Mi membresía».' },
      { pregunta: '¿El precio de la ficha es el final?', respuesta: 'No. Es el precio por unidad sin impuesto y las escalas por volumen son referenciales. El fabricante confirma el precio en su cotización.' },
      { pregunta: '¿Puedo pedir menos del pedido mínimo?', respuesta: 'No. La cantidad total debe ser igual o mayor al pedido mínimo que indica la ficha.' },
      { pregunta: '¿Qué significa el porcentaje con estrella?', respuesta: 'Es el puntaje de recomendación del producto. Considera tus compras previas, la calificación del fabricante y el nivel de su plan.' },
    ],
  },

  recomendados: {
    proposito: 'Lista los productos más afines a ti, ordenados según tus compras previas, la calificación del fabricante y el nivel de su plan.',
    tareas: [
      { titulo: 'Revisar un producto recomendado', pasos: ['Pulsa la tarjeta del producto.', 'Revisa precios por volumen, variantes y especificaciones.', 'Pide la cotización desde la ficha.'] },
      { titulo: 'Guardar para después', pasos: ['Toca el corazón en la tarjeta.', 'Encuéntralo luego en «Mis favoritos».'] },
    ],
    preguntas: [
      { pregunta: '¿Por qué veo estos productos?', respuesta: 'El orden combina lo que ya compraste, la calificación de cada fabricante y el nivel de recomendación de su plan.' },
      { pregunta: '¿La lista cambia con el tiempo?', respuesta: 'Sí. Se actualiza con tus nuevas compras, las calificaciones y los productos que se publican.' },
      { pregunta: '¿Puedo filtrar esta lista?', respuesta: 'Sí. Busca por producto o fabricante, elige categoría o fabricante, o pulsa una tarjeta para ver solo los más afines, tus favoritos, los que tienen video o los de pedido mínimo bajo.' },
    ],
  },

  favoritos: {
    proposito: 'Reúne los productos que guardaste para cotizar más adelante.',
    tareas: [
      { titulo: 'Cotizar un favorito', pasos: ['Pulsa la tarjeta del producto.', 'Completa la cantidad en la ficha.', 'Pulsa «Solicitar cotización».'] },
      { titulo: 'Quitar un favorito', pasos: ['Toca el corazón relleno de la tarjeta.', 'El producto sale de la lista.'] },
    ],
    preguntas: [
      { pregunta: '¿Cómo agrego favoritos?', respuesta: 'Toca el corazón en cualquier producto del catálogo o pulsa «Guardar» en su ficha.' },
      { pregunta: '¿El fabricante sabe que guardé su producto?', respuesta: 'No. Tus favoritos son solo para ti.' },
      { pregunta: '¿Por qué desapareció un favorito?', respuesta: 'Puede que el fabricante lo haya pausado o retirado del catálogo. Solo se muestran productos disponibles.' },
    ],
  },

  fabricantes_verificados: {
    proposito: 'Lista los fabricantes revisados y aprobados por JCB, con su rubro, plan, productos publicados y calificación.',
    tareas: [
      { titulo: 'Ver el perfil de un fabricante', pasos: ['Pulsa «Ver perfil» en su tarjeta.', 'Revisa sus opiniones y productos publicados.', 'Pulsa un producto para abrir su ficha.'] },
      { titulo: 'Hacer una consulta', pasos: ['Pulsa «Chat» en la tarjeta del fabricante.', 'Escribe tu consulta en el chat protegido.', 'Pulsa «Enviar».'] },
    ],
    preguntas: [
      { pregunta: '¿Qué significa verificado?', respuesta: 'JCB revisó los documentos del fabricante y evaluó su capacidad, calidad, cumplimiento y referencias antes de aprobarlo.' },
      { pregunta: '¿Por qué no veo su teléfono ni su dirección?', respuesta: 'Los datos de contacto directo están protegidos por JCB. Toda la comunicación se hace por el chat protegido.' },
      { pregunta: '¿Las opiniones muestran quién las escribió?', respuesta: 'No. Se muestran las estrellas, el comentario, la ciudad y la fecha, sin la razón social del comprador.' },
    ],
  },

  carrito: {
    proposito: 'Reúne los productos que te interesan para pedir todas sus cotizaciones de una vez. No es una compra: cada fabricante te responde con su precio y plazo.',
    tareas: [
      { titulo: 'Agregar un producto', pasos: ['Abre el producto en el catálogo.', 'Escribe la cantidad o pulsa «Detallar tallas y colores».', 'Pulsa «Agregar al carrito».'] },
      { titulo: 'Pedir las cotizaciones', pasos: ['Revisa cantidades e indicaciones de cada producto.', 'Quita la marca a los que quieras dejar para después.', 'Elige la entrega y la fecha en que los necesitas.', 'Pulsa «Pedir cotizaciones». Se crea una por producto en «Mis cotizaciones».'] },
      { titulo: 'Quitar un producto', pasos: ['Pulsa «Quitar» en el producto.'] },
    ],
    preguntas: [
      { pregunta: '¿El carrito me compromete a comprar?', respuesta: 'No. Solo envía solicitudes de cotización. La orden se crea cuando aceptas la oferta de un fabricante.' },
      { pregunta: '¿Qué es el estimado?', respuesta: 'Es la cantidad por el precio de catálogo según el volumen, sin impuestos ni envío. El fabricante confirma el precio definitivo.' },
      { pregunta: '¿Cuántas cotizaciones gasta?', respuesta: 'Una por producto, dentro del límite mensual de tu plan. Agregar productos al carrito no gasta ninguna.' },
      { pregunta: '¿Por qué un producto dice «Por revisar»?', respuesta: 'Cambió en el catálogo desde que lo agregaste: ya no está disponible o subió su pedido mínimo. Corrige la cantidad o quítalo.' },
      { pregunta: '¿Lo ven otros usuarios de mi empresa?', respuesta: 'Sí. El carrito es de la empresa y lo comparten todos sus usuarios.' },
    ],
  },

  mis_cotizaciones: {
    proposito: 'Aquí sigues las cotizaciones que solicitaste: ves las ofertas de los fabricantes, contraofertas, y aceptas o rechazas.',
    tareas: [
      { titulo: 'Aceptar una cotización', pasos: ['Abre una cotización en estado «Respondida».', 'Revisa precio, plazo, escalas y validez.', 'Pulsa «Aceptar».', 'Elige la modalidad A o B.', 'Pulsa «Aceptar y crear orden».'] },
      { titulo: 'Comparar ofertas', pasos: ['Con dos o más ofertas, pulsa «Comparar ofertas».', 'Elige hasta tres. El precio solo se compara entre prendas de la misma categoría.'] },
      { titulo: 'Enviar una contraoferta', pasos: ['Abre una cotización «Respondida».', 'Pulsa «¿Quieres negociar el precio?» y mueve la regla: verás cuánto ahorrarías.', 'Pulsa «Enviar contraoferta».', 'Espera la respuesta del fabricante.'] },
      { titulo: 'Rechazar una oferta', pasos: ['Abre la cotización «Respondida».', 'Pulsa «Rechazar».'] },
      { titulo: 'Pedir una cotización nueva', pasos: ['Pulsa «Nueva cotización».', 'Elige un producto en el catálogo.', 'Solicita la cotización desde su ficha.'] },
      { titulo: 'Descargar una cotización en PDF', pasos: ['Busca una cotización con precio.', 'Pulsa el botón del documento en «Acciones», o «Descargar PDF» dentro del detalle.'] },
    ],
    preguntas: [
      { pregunta: '¿Qué diferencia hay entre la modalidad A y B?', respuesta: 'En A, JCB intermedia y cobra una comisión. En B, JCB compra al fabricante y te revende. Ves el total a pagar de cada una antes de elegir.' },
      { pregunta: '¿Qué son los «Impuestos estimados»?', respuesta: 'Un cálculo referencial de los impuestos de Perú y Venezuela con las tasas que registró JCB. No forman parte de lo que pagas a JCB y el monto final lo determina la aduana. Si no aparecen, JCB aún no definió las tasas.' },
      { pregunta: '¿Puedo cambiar la modalidad después?', respuesta: 'No. Al aceptar la cotización la modalidad queda bloqueada.' },
      { pregunta: '¿Por qué no puedo pulsar «Aceptar»?', respuesta: 'La oferta venció o tienes una contraoferta pendiente. Si venció, solicita una nueva cotización; si hay contraoferta, espera la respuesta del fabricante.' },
      { pregunta: '¿Cuántas contraofertas puedo enviar?', respuesta: 'Una por cotización, mientras esté respondida y vigente. Si el fabricante la acepta, el precio cambia; si no, se mantiene el suyo.' },
      { pregunta: '¿Cuánto tiempo es válida una oferta?', respuesta: 'Lo define el fabricante en días. La fecha límite aparece en el encabezado de la cotización. Pasada esa fecha, la cotización queda «Vencida».' },
      { pregunta: '¿Qué significa «Anulada»?', respuesta: 'JCB anuló la cotización antes de que fuera orden; el motivo aparece en el detalle y te llegó un aviso. No cuenta en el límite mensual de tu plan.' },
    ],
  },

  solicitudes: {
    proposito: 'Recibes las solicitudes de cotización de los compradores. Respondes con tus precios por volumen, plazo, validez y condición de pago.',
    tareas: [
      { titulo: 'Responder una solicitud', pasos: ['Abre una solicitud en estado «Solicitada».', 'Pulsa «Cotizar».', 'Completa los precios por escala de volumen.', 'Indica plazo, validez y condición de pago.', 'Pulsa «Enviar cotización».'] },
      { titulo: 'Responder una contraoferta', pasos: ['Abre la cotización con «Contraoferta pendiente».', 'Revisa el precio que propone el comprador.', 'Pulsa «Aceptar» o «Mantener mi precio».'] },
      { titulo: 'Consultar al comprador', pasos: ['Abre la solicitud.', 'Pulsa «Chat».', 'Escribe tu consulta en el chat protegido.'] },
      { titulo: 'Descargar tu cotización en PDF', pasos: ['Busca una cotización que ya respondiste.', 'Pulsa el botón del documento en «Acciones», o «Descargar PDF» dentro del detalle.'] },
    ],
    preguntas: [
      { pregunta: '¿El comprador ve el precio con impuesto?', respuesta: 'No. El comprador siempre ve el precio sin impuesto. Si eliges «Incluyen impuesto», JCB lo descuenta con la tasa configurada.' },
      { pregunta: '¿Cómo deben ser las escalas?', respuesta: 'Cada escala empieza en una cantidad mayor que la anterior, y la primera debe cubrir la cantidad solicitada.' },
      { pregunta: '¿Puedo cambiar una cotización ya enviada?', respuesta: 'No. Una vez respondida no se edita. Si el comprador envía una contraoferta, puedes aceptarla o mantener tu precio.' },
      { pregunta: '¿Qué pasa si el comprador acepta?', respuesta: 'Se crea una orden y te llega un aviso. La ves en «Mis órdenes», donde debes aceptar los términos para iniciar la producción.' },
      { pregunta: '¿Qué significa «Anulada»?', respuesta: 'JCB anuló la solicitud antes de que fuera orden; el motivo aparece en el detalle y te llegó un aviso. Ya no se puede cotizar.' },
    ],
  },

  muestras: {
    comprador: {
      proposito: 'Sigues las muestras que pediste antes de comprar, desde que el fabricante las envía hasta que las apruebas o rechazas.',
      tareas: [
        { titulo: 'Confirmar que recibiste la muestra', pasos: ['Busca la muestra en estado «Enviada».', 'Revisa el seguimiento que registró el fabricante.', 'Pulsa «Ya la tengo» cuando llegue.'] },
        { titulo: 'Revisar una muestra', pasos: ['En la muestra «Recibida», pulsa «Revisar y decidir».', 'Marca con el pulgar cómo están la tela, las costuras, las medidas y el color.', 'Si todo está bien, pulsa «Aprobar la muestra».', 'Si algo está por mejorar, escribe qué y pulsa «No aprobar y explicar».'] },
      ],
      preguntas: [
        { pregunta: '¿Cómo pido una muestra?', respuesta: 'Al solicitar la cotización, marca «Quiero una muestra antes de producir» o «Solicitar muestra». La muestra se crea junto con la cotización.' },
        { pregunta: '¿Dónde veo cómo viene la muestra?', respuesta: 'En su tarjeta, junto a «Seguimiento», aparecen el courier y el número que registró el fabricante.' },
        { pregunta: '¿Aprobar la muestra acepta la cotización?', respuesta: 'No. La cotización la aceptas aparte: si la oferta sigue vigente, la tarjeta te lleva a decidirla.' },
        { pregunta: '¿El fabricante lee lo que marqué?', respuesta: 'Sí. Cuando no apruebas una muestra, lee qué puntos debe mejorar y lo que escribiste. No incluyas datos de contacto.' },
      ],
    },
    fabricante: {
      proposito: 'Gestionas las muestras que te piden los compradores y registras su envío.',
      tareas: [
        { titulo: 'Registrar el envío de una muestra', pasos: ['Busca la muestra en estado «Solicitada».', 'Pulsa «Enviar la muestra».', 'Escribe el courier y la guía de seguimiento.', 'Pulsa «Avisar al comprador».'] },
        { titulo: 'Ver la respuesta del comprador', pasos: ['Mira los pasos de la tarjeta: pedida, enviada, recibida y aprobada.', 'Si no la aprobó, lee debajo qué debes mejorar.'] },
      ],
      preguntas: [
        { pregunta: '¿Qué escribo en la guía?', respuesta: 'Solo el courier y el número de seguimiento, por ejemplo «Olva · 4471288». No se aceptan correos, enlaces ni otros canales de contacto.' },
        { pregunta: '¿Quién marca la muestra como recibida?', respuesta: 'El comprador, cuando la recibe. Después la aprueba o la rechaza.' },
        { pregunta: '¿Me avisan cuando cambia el estado?', respuesta: 'Sí. Recibes una notificación cada vez que el comprador la marca como recibida, aprobada o rechazada.' },
      ],
    },
    jcb: {
      proposito: 'Supervisas todas las muestras entre compradores y fabricantes: estado, guía y cotización relacionada.',
      tareas: [
        { titulo: 'Revisar el estado de las muestras', pasos: ['Mira los indicadores por estado; pulsa uno para filtrar.', 'En cada tarjeta ves las partes, la cotización, los pasos con su fecha y la guía.', 'Pulsa el botón de actualizar para ver los últimos cambios.'] },
        { titulo: 'Ver la cotización de una muestra', pasos: ['Anota el código de la cotización que figura en la tarjeta.', 'Ve a «Cotizaciones».', 'Abre la cotización con ese código.'] },
      ],
      preguntas: [
        { pregunta: '¿Puedo cambiar el estado de una muestra?', respuesta: 'No. El fabricante marca el envío y el comprador la recepción y la aprobación. Desde JCB la pantalla es de consulta.' },
        { pregunta: '¿Cómo sé qué muestras están detenidas?', respuesta: 'Revisa las que siguen en «Solicitada» o «Enviada». Puedes buscar la cotización relacionada en «Cotizaciones».' },
        { pregunta: '¿La guía puede incluir datos de contacto?', respuesta: 'No. El sistema rechaza guías con correos, enlaces u otros canales de contacto.' },
      ],
    },
  },

  mis_ordenes: {
    comprador: {
      proposito: 'Sigues tus órdenes con su avance en seis hitos, entrega prometida y riesgo. Cada orden tiene un expediente con producción, documentos, pagos y términos.',
      tareas: [
        { titulo: 'Aceptar los términos de una orden', pasos: ['Abre la orden.', 'Pulsa «Revisar términos» o la pestaña «Términos».', 'Marca «Leí y acepto los términos de esta orden».', 'Pulsa «Aceptar términos».'] },
        { titulo: 'Registrar el anticipo', pasos: ['Abre la orden y ve a la pestaña «Pagos».', 'Pulsa «Registrar anticipo».', 'Revisa el monto sugerido y escribe el número de operación y la fecha del pago.', 'Adjunta el comprobante (es obligatorio) y pulsa «Registrar».'] },
        { titulo: 'Abrir un reclamo o una cancelación', pasos: ['Abre la orden.', 'En «Reclamos y casos», pulsa «Abrir caso».', 'Elige el tipo de caso, sobre qué es y su prioridad, y describe el motivo.', 'Pulsa «Registrar».'] },
        { titulo: 'Ver el historial de la orden', pasos: ['Abre la orden.', 'Ve a la pestaña «Historial».', 'Revisa qué pasó, cuándo y qué parte lo hizo.'] },
        { titulo: 'Calificar al fabricante', pasos: ['Abre una orden entregada.', 'Pulsa «Calificar».', 'Elige las estrellas y escribe un comentario si quieres.', 'Pulsa «Enviar calificación».'] },
      ],
      preguntas: [
        { pregunta: '¿Cuáles son los seis hitos?', respuesta: 'Anticipo confirmado, Producción iniciada, Control de calidad, Despachado desde Gamarra, Recibido en JCB y Entregado al comprador.' },
        { pregunta: '¿Por qué mi orden no empieza la producción?', respuesta: 'La producción se inicia cuando JCB confirma tu anticipo y tanto tú como el fabricante aceptan los términos de la orden.' },
        { pregunta: '¿Qué significa el riesgo «Atrasada»?', respuesta: 'Que el siguiente hito lleva más días de retraso que el margen configurado sobre su fecha planificada. «Riesgo» indica un retraso menor.' },
        { pregunta: '¿Cuándo sale mi mercadería?', respuesta: 'Cuando el saldo está pagado. Mientras haya un saldo pendiente, la orden no sale de JCB ni se registra su entrega.' },
        { pregunta: '¿Hasta cuándo puedo reclamar?', respuesta: 'Puedes abrir un reclamo antes de la entrega y hasta las horas indicadas en la orden después de entregada. El plazo aparece en la tarjeta «Reclamos y casos».' },
        { pregunta: '¿Puedo eliminar una orden?', respuesta: 'No. Una orden no se borra: se solicita su cancelación antes del despacho, y todo queda en la pestaña «Historial».' },
        { pregunta: '¿Dónde están la proforma y la factura?', respuesta: 'En la pestaña «Documentos». Se generan con los datos de la orden a medida que avanza; los que aún no aplican aparecen como «Pendiente».' },
      ],
    },
    fabricante: {
      proposito: 'Sigues las órdenes de tus clientes, aceptas sus términos, reportas los hitos de producción y cargas evidencias.',
      tareas: [
        { titulo: 'Aceptar los términos de una orden', pasos: ['Abre la orden.', 'Ve a la pestaña «Términos».', 'Marca «Leí y acepto los términos de esta orden».', 'Pulsa «Aceptar términos».'] },
        { titulo: 'Marcar un hito', pasos: ['Abre la orden.', 'Pulsa «Marcar» con el nombre del siguiente hito.', 'Confirma con «Marcar hito».'] },
        { titulo: 'Cargar evidencias de producción', pasos: ['Abre la orden y ve a «Producción».', 'Pulsa «Cargar evidencia».', 'Elige la foto, el video o el documento.'] },
        { titulo: 'Ver el historial de la orden', pasos: ['Abre la orden.', 'Ve a la pestaña «Historial».', 'Revisa qué pasó, cuándo y qué parte lo hizo.'] },
        { titulo: 'Ver las órdenes por etapa', pasos: ['Pulsa «Tablero» arriba de la lista.', 'Revisa las columnas por hito.', 'Pulsa una tarjeta para abrir la orden.'] },
      ],
      preguntas: [
        { pregunta: '¿Qué hitos marco yo?', respuesta: 'Producción iniciada, Control de calidad y Despachado desde Gamarra. Los demás los registra JCB al vincular el anticipo, recibir la mercadería y entregarla.' },
        { pregunta: '¿Por qué no puedo marcar «Producción iniciada»?', respuesta: 'Faltan los términos aceptados por el comprador y por ti, o el anticipo aún no está confirmado. Los hitos se marcan en orden.' },
        { pregunta: '¿Cuándo puedo cargar evidencias?', respuesta: 'Desde «Anticipo confirmado» hasta «Despachado desde Gamarra». El comprador las ve en la pestaña «Producción».' },
        { pregunta: '¿Por qué veo «Valor» y no el total?', respuesta: 'Ves el valor de tu mercadería. La comisión o el margen de JCB y los pagos del comprador no se muestran en tu expediente.' },
      ],
    },
  },

  mis_casos: {
    comprador: {
      proposito: 'Gestionas tus reclamos, devoluciones y cancelaciones de órdenes. Cada caso tiene un área responsable de JCB y un plazo de respuesta en días hábiles.',
      tareas: [
        { titulo: 'Abrir un caso', pasos: ['Pulsa «Tengo un problema».', 'Elige la orden, qué necesitas (reclamo, devolución o cancelación) y qué pasó.', 'Pulsa «Seguir».', 'Indica cuántas unidades, describe el problema y agrega una foto si tienes.', 'Si quieres, elige la solución que prefieres.', 'Pulsa «Enviar a JCB».'] },
        { titulo: 'Seguir la conversación de un caso', pasos: ['Pulsa el caso.', 'Arriba ves a quién le toca y cuántos días hábiles quedan; debajo, «Qué ha pasado».', 'Escribe tu mensaje y adjunta un archivo si hace falta.', 'Pulsa «Enviar».'] },
        { titulo: 'Ver casos fuera de plazo', pasos: ['Pulsa la tarjeta «Plazo vencido».', 'Cada caso dice desde cuándo está vencido.'] },
      ],
      preguntas: [
        { pregunta: '¿Cuándo pido devolución y cuándo cancelación?', respuesta: 'La cancelación se pide antes del despacho desde Gamarra. Después del despacho corresponde una devolución.' },
        { pregunta: '¿Recupero mi anticipo si cancelo?', respuesta: 'Si la producción no empezó, se reembolsa completo. Si ya empezó, el fabricante debe aceptar y se descuenta lo ya pagado al taller. JCB aprueba la cancelación.' },
        { pregunta: '¿Por qué un tipo de caso aparece deshabilitado?', respuesta: 'No aplica a la etapa de esa orden. Debajo del tipo se explica el motivo, por ejemplo que el plazo desde la entrega ya venció.' },
        { pregunta: '¿Quién resuelve mi caso?', respuesta: 'Un área de JCB. Primero lo pasa a «En análisis» y luego lo marca como «Resuelto» o «Rechazado» con una respuesta.' },
        { pregunta: '¿Se cumple siempre la solución que prefiero?', respuesta: 'JCB la toma en cuenta junto con la propuesta del fabricante, y decide. Si se descuenta el valor de las unidades, JCB te explica en su respuesta cómo se te compensa.' },
      ],
    },
    fabricante: {
      proposito: 'Ves los casos de tus órdenes, abres reclamos y respondes las solicitudes de cancelación de los compradores.',
      tareas: [
        { titulo: 'Abrir un reclamo', pasos: ['Pulsa «Tengo un problema».', 'Elige la orden y qué pasó, y pulsa «Seguir».', 'Describe el problema y pulsa «Enviar a JCB».'] },
        { titulo: 'Proponer una solución', pasos: ['Pulsa la tarjeta «Te toca» y abre el reclamo.', 'En «Tu propuesta», elige reponer las unidades, descontar su valor, otra fecha de entrega o explicar lo que pasó.', 'Revisa el mensaje y pulsa «Enviar a JCB».'] },
        { titulo: 'Responder una cancelación', pasos: ['Abre el caso de cancelación.', 'Revisa la tarjeta «Cancelación de la orden».', 'Pulsa «Aceptar la cancelación» o «No aceptar».', 'Escribe un comentario y confirma.'] },
        { titulo: 'Escribir en un caso', pasos: ['Abre el caso.', 'Escribe en «Escribe un mensaje».', 'Pulsa «Enviar».'] },
      ],
      preguntas: [
        { pregunta: '¿Puedo pedir una cancelación o devolución?', respuesta: 'No. El fabricante solo puede abrir reclamos. Las devoluciones y cancelaciones las solicita el comprador.' },
        { pregunta: '¿Cuándo debo responder una cancelación?', respuesta: 'Solo cuando la producción ya se inició. Si aceptas, JCB puede aprobarla y se descuenta del reembolso lo que JCB ya te pagó.' },
        { pregunta: '¿Cuándo puedo proponer una solución?', respuesta: 'Cuando JCB te la pide: recibes un aviso y el reclamo dice «Te toca». JCB decide con tu propuesta.' },
        { pregunta: '¿Me descuentan de inmediato?', respuesta: 'No. El descuento lo aprueba otra persona de JCB y recién entonces aparece en «Mis pagos y saldos», con su motivo.' },
        { pregunta: '¿El comprador ve mis reclamos?', respuesta: 'No. Los reclamos que abres son entre tu taller y JCB.' },
      ],
    },
  },

  mis_anticipos: {
    proposito: 'Ves qué te toca pagar, registras tus anticipos y sigues en qué paso va cada uno. El dinero queda protegido y se aplica a una sola orden.',
    tareas: [
      { titulo: 'Registrar un anticipo', pasos: ['En la orden que espera el pago, pulsa «Ya pagué, registrar».', 'Revisa el monto: la barra muestra cuánto quedaría por pagar.', 'Escribe el número de operación y la fecha del pago.', 'Sube la foto o el PDF del comprobante (es obligatorio).', 'Pulsa «Enviar a JCB».'] },
      { titulo: 'Corregir un anticipo «Observado»', pasos: ['Lee en el pago qué pide corregir JCB.', 'Pulsa «Registrarlo de nuevo».', 'Regístralo con el dato corregido y su comprobante.'] },
      { titulo: 'Ver un comprobante', pasos: ['Busca el pago en «Tus pagos».', 'Pulsa «Ver comprobante».'] },
    ],
    preguntas: [
      { pregunta: '¿Cómo pago el saldo?', respuesta: 'Cuando tu mercadería sale de Gamarra, aparece arriba el saldo que falta. Haz la transferencia como siempre: JCB la registra y la confirma. La mercadería no se entrega con saldo pendiente.' },
      { pregunta: '¿Puedo pagar el anticipo en dos partes?', respuesta: 'Por ahora no: la orden se habilita con un solo pago que cubra el anticipo acordado.' },
      { pregunta: '¿Qué significan los estados?', respuesta: 'Pendiente: registrado. En verificación: JCB revisa el pago. Observado: JCB te pide corregirlo. Confirmado: el pago es válido. Comprometido: vinculado a una orden. Aplicado: la orden fue entregada.' },
      { pregunta: '¿Por qué el monto sugerido no es el total?', respuesta: 'Se calcula con el porcentaje de anticipo de la condición de pago acordada en la cotización.' },
      { pregunta: '¿Por qué dice que el número de operación ya se registró?', respuesta: 'Cada número de operación se usa una sola vez. Revisa el que figura en tu comprobante; si es otro pago, comunícate con JCB.' },
      { pregunta: '¿Puedo registrar un anticipo sin orden?', respuesta: 'Sí. La orden es opcional; JCB vincula el anticipo a una orden al confirmarlo.' },
      { pregunta: '¿Por qué no aparece mi orden en la lista?', respuesta: 'Solo aparecen órdenes sin anticipo y sin iniciar. Si la orden ya tiene un anticipo en curso, no se puede elegir de nuevo.' },
    ],
  },

  seguimiento: {
    proposito: 'Sigues dónde está tu mercadería desde el almacén de JCB en Lima hasta la entrega, tramo por tramo.',
    tareas: [
      { titulo: 'Ver dónde está una orden', pasos: ['Busca la orden o pulsa una tarjeta, por ejemplo «En tránsito».', 'La frase grande dice dónde está; debajo ves cada tramo con su fecha y, desde la salida, el transportista y la guía.'] },
    ],
    preguntas: [
      { pregunta: '¿Qué es un consolidado?', respuesta: 'Es la expedición en la que JCB junta tu mercadería con otras que van al mismo destino. Solo ves tus órdenes.' },
      { pregunta: '¿Por qué mi orden dice «por embarcar»?', respuesta: 'Ya está en el almacén de JCB y falta asignarle un viaje. Sus tramos aparecen cuando JCB la incluye en una expedición.' },
      { pregunta: '¿Cuándo llega?', respuesta: 'No mostramos una fecha porque depende del transportista y la aduana. Te avisamos en cada tramo.' },
      { pregunta: '¿Me avisan de cada avance?', respuesta: 'Sí. Cada nuevo tramo te llega como notificación (en la app y por correo, según tus preferencias de «Avance de la orden»).' },
    ],
  },

  estado_cuenta: {
    proposito: 'Muestra los cargos de tus órdenes, los abonos de tus anticipos y pagos de saldo, y tu saldo por pagar.',
    tareas: [
      { titulo: 'Descargar el estado de cuenta', pasos: ['Pulsa «Exportar» para obtener un Excel.', 'O pulsa «Imprimir (PDF)».'] },
      { titulo: 'Revisar tu saldo', pasos: ['Mira la tarjeta «Saldo por pagar».', 'Revisa en la tabla los cargos, abonos y el saldo acumulado.'] },
    ],
    preguntas: [
      { pregunta: '¿Por qué un anticipo dice «No suma al saldo»?', respuesta: 'Solo suman los anticipos confirmados, comprometidos o aplicados. Los pendientes, en verificación o reembolsados se listan sin abono.' },
      { pregunta: '¿Qué pasa con una orden cancelada?', respuesta: 'Se muestra en la lista, pero no genera cargo.' },
      { pregunta: '¿Qué es el saldo a favor?', respuesta: 'Aparece cuando tus abonos superan a tus cargos. En ese caso el saldo por pagar es cero.' },
    ],
  },

  mis_proveedores: {
    proposito: 'Reúne los fabricantes con los que ya compraste y te permite repetir una compra con la misma cantidad y tallas.',
    tareas: [
      { titulo: 'Recomprar un producto', pasos: ['Busca el fabricante y el producto.', 'Pulsa «Recomprar».', 'Revisa el mensaje y pulsa «Enviar cotización».', 'Sigue la nueva cotización en «Mis cotizaciones».'] },
      { titulo: 'Escribir a un proveedor', pasos: ['Pulsa «Escribir» en la tarjeta del fabricante.', 'Escribe tu mensaje en el chat protegido.'] },
    ],
    preguntas: [
      { pregunta: '¿La recompra crea una orden directamente?', respuesta: 'No. Envía una nueva cotización con la misma cantidad, tallas e Incoterm. El fabricante responde y tú decides si la aceptas.' },
      { pregunta: '¿La recompra cuenta en mi límite mensual?', respuesta: 'Sí. Cuenta como una cotización más del mes según tu plan.' },
      { pregunta: '¿Por qué «Recomprar» está deshabilitado?', respuesta: 'El producto ya no está publicado en el catálogo.' },
      { pregunta: '¿Cuándo aparece un proveedor aquí?', respuesta: 'Cuando aceptas una cotización suya y se crea una orden.' },
    ],
  },

  mis_pagos: {
    proposito: 'Muestra lo que JCB te paga por cada orden: el valor de la mercadería, los ajustes, lo que ya cobraste y lo que falta. JCB paga el valor completo, en uno o varios pagos.',
    tareas: [
      {
        titulo: 'Ver los pagos de una orden',
        pasos: [
          'La barra de cada orden muestra lo cobrado y lo que falta. Pulsa «Ver detalle».',
          'Revisa los pagos recibidos y los ajustes aplicados.',
          'Pulsa «Comprobante» para descargar el comprobante de un pago.',
        ],
      },
      {
        titulo: 'Ver lo que falta cobrar',
        pasos: [
          'Pulsa la tarjeta «Por cobrar».',
          'La lista muestra solo las órdenes con saldo. Pulsa la tarjeta otra vez para ver todas.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué significa «Aprobado»?',
        respuesta: 'Que JCB ya aprobó un pago para esa orden y está por hacerlo. Cuando lo registre, recibirás un aviso y lo verás en «Pagos recibidos».',
      },
      {
        pregunta: '¿Qué es un ajuste?',
        respuesta: 'Una suma o un descuento sobre el valor de la mercadería, por ejemplo por unidades faltantes, calidad o devoluciones. Solo aparece cuando JCB lo aprueba, con su motivo.',
      },
      {
        pregunta: '¿Desde cuándo recibo pagos?',
        respuesta: 'Desde que la orden llega a «Anticipo confirmado».',
      },
      {
        pregunta: 'No estoy de acuerdo con un pago o un ajuste.',
        respuesta: 'Abre un reclamo desde la orden en «Mis órdenes». JCB lo revisa con el plazo de respuesta de los reclamos.',
      },
    ],
  },
  mis_clientes: {
    proposito: 'Lista los compradores con los que tienes órdenes, con el valor de tu mercadería y la fecha de la última orden.',
    tareas: [
      { titulo: 'Revisar tus clientes', pasos: ['Mira la tabla de clientes.', 'Revisa órdenes, valor y última orden de cada uno.', 'Pulsa el botón de actualizar para ver los datos recientes.'] },
      { titulo: 'Ver las órdenes de un cliente', pasos: ['Ve a «Mis órdenes».', 'Escribe el nombre del cliente en el buscador.', 'Pulsa una orden para abrir su expediente.'] },
    ],
    preguntas: [
      { pregunta: '¿El valor incluye la comisión de JCB?', respuesta: 'No. Es el valor de tu mercadería en las órdenes con ese comprador.' },
      { pregunta: '¿Puedo ver el contacto del comprador?', respuesta: 'No. Los datos de contacto directo están protegidos. Comunícate por el chat de una cotización u orden.' },
      { pregunta: '¿Cómo consigo más clientes?', respuesta: 'Mantén tus productos publicados y actualizados, responde rápido las solicitudes y cuida tu calificación.' },
    ],
  },

  chat: {
    comprador: {
      proposito: 'Conversas con los fabricantes dentro de la plataforma. Los mensajes con teléfonos, correos, redes o enlaces se retienen para revisión de JCB.',
      tareas: [
        { titulo: 'Iniciar una conversación', pasos: ['Abre la ficha de un producto o el perfil de un fabricante.', 'Pulsa «Consultar por chat» o «Chat».', 'Escribe tu mensaje y pulsa «Enviar».'] },
        { titulo: 'Responder un mensaje', pasos: ['Elige la conversación; un punto marca las que te toca responder.', 'Escribe tu mensaje o usa una de las frases rápidas.', 'Pulsa «Enviar».'] },
        { titulo: 'Apelar un mensaje retenido', pasos: ['Busca el mensaje marcado como retenido.', 'Pulsa «Apelar».', 'Explica por qué debería publicarse.', 'Pulsa «Enviar apelación».'] },
      ],
      preguntas: [
        { pregunta: '¿Qué hago si me avisa de un dato de contacto?', respuesta: 'Pulsa «Quitar ese dato» y envía el resto. Si lo envías así, el mensaje queda retenido hasta que JCB lo revise.' },
        { pregunta: '¿Por qué se retuvo mi mensaje?', respuesta: 'Detectó datos de contacto directo, como un teléfono, un correo, una red social o un enlace. No se envió y queda en revisión de JCB.' },
        { pregunta: '¿Qué pasa si JCB acepta mi apelación?', respuesta: 'El mensaje se publica con los datos de contacto ocultos. Cada mensaje se puede apelar una sola vez.' },
        { pregunta: '¿Qué significa la referencia de la conversación?', respuesta: 'Indica de qué trata: una consulta general, una cotización o una orden. Cada referencia tiene su propia conversación.' },
      ],
    },
    fabricante: {
      proposito: 'Conversas con los compradores sobre consultas, cotizaciones y órdenes. Los mensajes con datos de contacto se retienen para revisión de JCB.',
      tareas: [
        { titulo: 'Responder una consulta', pasos: ['Elige la conversación en la lista.', 'Escribe tu respuesta.', 'Pulsa «Enviar».'] },
        { titulo: 'Escribir sobre una cotización u orden', pasos: ['Abre la cotización o la orden.', 'Pulsa «Chat».', 'Escribe tu mensaje y pulsa «Enviar».'] },
        { titulo: 'Apelar un mensaje retenido', pasos: ['Busca el mensaje marcado como retenido.', 'Pulsa «Apelar».', 'Explica el motivo y pulsa «Enviar apelación».'] },
      ],
      preguntas: [
        { pregunta: '¿Qué hago si me avisa de un dato de contacto?', respuesta: 'Pulsa «Quitar ese dato» y envía el resto. Si lo envías así, el mensaje queda retenido hasta que JCB lo revise.' },
        { pregunta: '¿Puedo iniciar una consulta con un comprador?', respuesta: 'No. Las consultas generales las inicia el comprador. Tú puedes escribir desde una cotización o una orden en la que participes.' },
        { pregunta: '¿Por qué se retuvo mi mensaje?', respuesta: 'Contenía datos de contacto directo, como un teléfono, un correo o un enlace. No se envió y queda en revisión de JCB.' },
        { pregunta: '¿Puedo compartir mi contacto después de la venta?', respuesta: 'No durante la operación. Los términos de cada orden restringen el contacto comercial fuera de la plataforma.' },
      ],
    },
  },

  recomienda: {
    comprador: {
      proposito: 'Recomiendas empresas a la plataforma y ganas puntos que puedes canjear por un plan superior temporal u otros beneficios.',
      tareas: [
        { titulo: 'Compartir tu código', pasos: ['Pulsa «Copiar enlace».', 'O pulsa «Compartir por WhatsApp».', 'Envía el enlace a la empresa.'] },
        { titulo: 'Recomendar una empresa', pasos: ['Pulsa «Recomendar empresa».', 'Escribe el nombre de la empresa y elige el tipo de cuenta.', 'Escribe un correo o teléfono de contacto.', 'Pulsa «Enviar recomendación».'] },
        { titulo: 'Canjear un premio', pasos: ['Ve a la pestaña «Premios».', 'Pulsa «Canjear premio» en uno que alcances.', 'Confirma con «Canjear».'] },
      ],
      preguntas: [
        { pregunta: '¿Cuándo recibo los puntos?', respuesta: 'Cuando JCB califica al referido: un comprador califica al pagar su membresía o tener su primer anticipo confirmado; un fabricante, al ser aprobado y publicar un producto.' },
        { pregunta: '¿Los puntos vencen?', respuesta: 'Sí. El plazo en meses aparece en la pestaña «Cómo funciona».' },
        { pregunta: '¿Qué pasa al terminar un premio de plan?', respuesta: 'Vuelves a tu plan anterior en la fecha indicada en el aviso.' },
        { pregunta: '¿Puedo recomendar a una empresa relacionada?', respuesta: 'Solo cuentan empresas nuevas con RUC o RIF distinto al tuyo. JCB puede rechazar referidos duplicados o artificiales.' },
      ],
    },
    fabricante: {
      proposito: 'Recomiendas empresas a la plataforma y ganas puntos que puedes canjear por un plan superior temporal u otros beneficios.',
      tareas: [
        { titulo: 'Compartir tu código', pasos: ['Pulsa «Copiar enlace».', 'O pulsa «Compartir por WhatsApp».', 'Envía el enlace a la empresa.'] },
        { titulo: 'Recomendar una empresa', pasos: ['Pulsa «Recomendar empresa».', 'Escribe el nombre y elige si será comprador o fabricante.', 'Escribe un correo o teléfono de contacto.', 'Pulsa «Enviar recomendación».'] },
        { titulo: 'Canjear un premio', pasos: ['Ve a la pestaña «Premios».', 'Pulsa «Canjear premio».', 'Confirma con «Canjear».'] },
      ],
      preguntas: [
        { pregunta: '¿Para qué me sirve un plan superior?', respuesta: 'Te da más productos, videos más largos y un nivel de recomendación más alto mientras dure el premio.' },
        { pregunta: '¿Cuándo recibo los puntos?', respuesta: 'Cuando el referido queda «Calificado». Un comprador califica con su membresía pagada o su primer anticipo confirmado; un fabricante, al ser aprobado y publicar un producto.' },
        { pregunta: '¿Quién ve el contacto que ingreso?', respuesta: 'Solo JCB, para invitar a la empresa.' },
        { pregunta: '¿Los puntos vencen?', respuesta: 'Sí. El plazo en meses aparece en la pestaña «Cómo funciona».' },
      ],
    },
  },

  membresia: {
    comprador: {
      proposito: 'Muestra tu plan actual, hasta cuándo rige y los demás planes. Desde aquí pagas o renuevas tu plan por transferencia y ves tus pagos.',
      tareas: [
        { titulo: 'Pagar un plan', pasos: ['Pulsa «Pagar el plan» en el plan que quieres.', 'Elige los meses y la moneda. Si tienes un cupón, escríbelo y pulsa «Aplicar».', 'Transfiere el total a la cuenta de JCB.', 'Escribe la referencia, la fecha y sube el voucher.', 'Pulsa «Registrar pago». JCB lo verifica y activa tu plan.'] },
        { titulo: 'Renovar tu plan', pasos: ['Pulsa «Renovar» en tu plan actual.', 'Los meses que pagas se suman desde la fecha en que vence.'] },
        { titulo: 'Que pague otra persona', pasos: ['Pulsa «Que pague otra persona» en el plan.', 'Elige los meses y pulsa «Generar enlace».', 'Copia el enlace y envíaselo. Podrá pagar y subir el voucher sin ingresar a la plataforma.'] },
        { titulo: 'Anular un pago por verificar', pasos: ['En «Mis pagos de membresía», pulsa «Anular» en el pago.', 'Confirma. Si usaste un cupón, queda libre.'] },
      ],
      preguntas: [
        { pregunta: '¿Qué cambia entre los planes?', respuesta: 'Principalmente el número de cotizaciones al mes y el nivel de recomendaciones. Todos incluyen chat protegido y TRADE PROTECT.' },
        { pregunta: '¿Es seguro el enlace de pago?', respuesta: 'Solo muestra el nombre de tu empresa, el plan y el monto. Sirve para un pago, vence a los pocos días y, si generas otro, el anterior deja de funcionar.' },
        { pregunta: '¿Cuándo se activa el plan?', respuesta: 'Cuando JCB verifica tu pago. Mientras tanto verás un aviso con el pago por verificar. Te avisamos cuando se aprueba.' },
        { pregunta: '¿Qué pasa cuando vence?', respuesta: 'Te avisamos 7 días y 1 día antes. Si no renuevas, vuelves al plan gratis sin perder tus datos.' },
        { pregunta: '¿Puedo pagar en soles?', respuesta: 'Sí, cuando JCB tiene registrado el tipo de cambio. El monto en soles se calcula con ese valor y queda guardado en tu pago.' },
        { pregunta: '¿Cómo uso un cupón?', respuesta: 'Escríbelo en «Cupón» y pulsa «Aplicar». El descuento se aplica al total. Normalmente cada empresa lo usa una vez.' },
      ],
    },
    fabricante: {
      proposito: 'Muestra tu plan actual, hasta cuándo rige y los demás planes. El plan define tu límite de productos, la duración del video y tu nivel de recomendación.',
      tareas: [
        { titulo: 'Pagar un plan', pasos: ['Pulsa «Pagar el plan» en el plan que quieres.', 'Elige los meses y la moneda. Si tienes un cupón, escríbelo y pulsa «Aplicar».', 'Transfiere el total a la cuenta de JCB.', 'Escribe la referencia, la fecha y sube el voucher.', 'Pulsa «Registrar pago». JCB lo verifica y activa tu plan.'] },
        { titulo: 'Renovar tu plan', pasos: ['Pulsa «Renovar» en tu plan actual.', 'Los meses que pagas se suman desde la fecha en que vence.'] },
        { titulo: 'Que pague otra persona', pasos: ['Pulsa «Que pague otra persona» en el plan.', 'Elige los meses y pulsa «Generar enlace».', 'Copia el enlace y envíaselo. Podrá pagar y subir el voucher sin ingresar a la plataforma.'] },
        { titulo: 'Anular un pago por verificar', pasos: ['En «Mis pagos de membresía», pulsa «Anular» en el pago.', 'Confirma. Si usaste un cupón, queda libre.'] },
      ],
      preguntas: [
        { pregunta: '¿Qué gano con un plan superior?', respuesta: 'Puedes publicar más productos, subir videos más largos y tener un nivel de recomendación más alto en el catálogo.' },
        { pregunta: '¿Es seguro el enlace de pago?', respuesta: 'Solo muestra el nombre de tu empresa, el plan y el monto. Sirve para un pago, vence a los pocos días y, si generas otro, el anterior deja de funcionar.' },
        { pregunta: '¿Cuándo se activa el plan?', respuesta: 'Cuando JCB verifica tu pago. Mientras tanto verás un aviso con el pago por verificar. Te avisamos cuando se aprueba.' },
        { pregunta: '¿Qué pasa cuando vence?', respuesta: 'Te avisamos 7 días y 1 día antes. Si no renuevas, vuelves al plan gratis sin perder tus datos.' },
        { pregunta: '¿Puedo pagar en soles?', respuesta: 'Sí, cuando JCB tiene registrado el tipo de cambio. El monto en soles se calcula con ese valor y queda guardado en tu pago.' },
        { pregunta: '¿Cómo uso un cupón?', respuesta: 'Escríbelo en «Cupón» y pulsa «Aplicar». El descuento se aplica al total. Normalmente cada empresa lo usa una vez.' },
        { pregunta: '¿Qué pasa con mis productos si vuelvo al plan gratis?', respuesta: 'Se mantienen. No podrás subir productos nuevos mientras superes el límite del plan.' },
      ],
    },
  },

  mi_publicidad: {
    proposito: 'Aquí contratas espacios de publicidad para destacar tu marca ante los compradores: el banner del catálogo, el destacado de una categoría o los primeros resultados de búsqueda.',
    tareas: [
      { titulo: 'Contratar un espacio', pasos: ['Pulsa «Contratar» en el espacio que quieres.', 'Elige la categoría (si es por categoría), la fecha de inicio y los días.', 'Transfiere el total a la cuenta de JCB y sube el voucher.', 'Pulsa «Enviar solicitud». JCB la activa al verificar el pago.'] },
      { titulo: 'Cancelar una solicitud', pasos: ['En «Mis contrataciones», pulsa «Cancelar» en la solicitud por verificar.', 'Confirma. El pago queda anulado.'] },
    ],
    preguntas: [
      { pregunta: '¿Qué ve el comprador?', respuesta: 'Tu marca o tus productos con la etiqueta «Publicidad». No cambia «Recomendados para mí».' },
      { pregunta: '¿Por qué no puedo contratar?', respuesta: 'Tu empresa debe estar aprobada por JCB y tener al menos un producto publicado (en esa categoría, si el espacio es por categoría). También puede que el espacio no tenga cupo en esas fechas: prueba con otra fecha de inicio.' },
      { pregunta: '¿Cuándo empieza y cuándo termina?', respuesta: 'Empieza en la fecha que elegiste, cuando JCB aprueba el pago (si la aprobación llega después, empieza ese día con los mismos días). Termina sola al cumplir los días. Te avisamos en ambos casos.' },
    ],
  },

  perfil_fabricante: {
    proposito: 'Muestra los datos de tu empresa registrados en JCB: razón social, RUC, rubro, punto de producción, estado y fecha de alta.',
    tareas: [
      { titulo: 'Actualizar el punto de producción', pasos: ['Ve a «Mi cuenta y seguridad».', 'En la pestaña «Perfil», edita «Punto de producción».', 'Pulsa «Guardar cambios».'] },
      { titulo: 'Revisar tu estado', pasos: ['Mira el campo «Estado».', 'Si no está «Aprobado», revisa «Mi verificación».'] },
    ],
    preguntas: [
      { pregunta: '¿Cómo cambio mi razón social o RUC?', respuesta: 'No se cambian desde la plataforma. Comunícate con JCB por un ticket en «Ayuda y soporte».' },
      { pregunta: '¿Qué ven los compradores de mi perfil?', respuesta: 'Tu razón social, rubro, plan, calificación, opiniones y productos publicados. No ven tu dirección ni tus datos de contacto.' },
      { pregunta: '¿Qué significa mi estado?', respuesta: 'Indica tu situación ante JCB, por ejemplo «En revisión» o «Aprobado». Solo los fabricantes aprobados aparecen en el catálogo.' },
    ],
  },

  verificacion: {
    proposito: 'Muestra cuánto te falta para completar tu expediente ante JCB: el anillo cuenta los documentos verificados y, debajo, está tu evaluación por criterio.',
    tareas: [
      { titulo: 'Adjuntar un documento', pasos: ['Busca el documento en la tarjeta «Documentos».', 'Pulsa «Adjuntar».', 'Elige un archivo PDF o imagen.'] },
      { titulo: 'Llenar un formato de JCB', pasos: ['Busca el documento.', 'Pulsa «Descargar formato».', 'Llénalo con letra clara y fírmalo.', 'Escanéalo o tómale una foto legible y adjúntalo.'] },
      { titulo: 'Reemplazar un documento vencido', pasos: ['Busca el documento.', 'Pulsa «Reemplazar».', 'Elige el archivo nuevo.'] },
      { titulo: 'Revisar tu evaluación', pasos: ['Mira la tarjeta «Evaluación de JCB».', 'Revisa las estrellas de cada criterio.'] },
    ],
    preguntas: [
      { pregunta: '¿Cómo debe ir cada documento?', respuesta: 'Pulsa «Qué debe tener», debajo del nombre del documento. Los que emiten SUNAT, el banco o Indecopi se presentan tal como los entregan; los demás tienen un formato de JCB para llenar.' },
      { pregunta: '¿Qué pasa después de subir un documento?', respuesta: 'Queda «Pendiente» hasta que JCB lo revise y lo marque como «Verificado».' },
      { pregunta: '¿Qué evalúa JCB?', respuesta: 'Capacidad productiva, calidad de acabados, cumplimiento legal y laboral, y referencias del mercado, con un puntaje de 1 a 5 estrellas.' },
      { pregunta: '¿Qué formatos acepta?', respuesta: 'PDF o imágenes JPG, PNG o WEBP.' },
      { pregunta: '¿Puedo perder el estado «Aprobado»?', respuesta: 'Sí. Mantén tus documentos vigentes para conservarlo.' },
    ],
  },

  mis_productos: {
    proposito: 'Administras los productos que publicas en el catálogo. Los productos nuevos pasan por revisión de JCB antes de publicarse.',
    tareas: [
      { titulo: 'Subir un producto', pasos: ['Pulsa «Subir producto».', 'Completa nombre, categoría, precio, pedido mínimo y tallas.', 'Agrega fotos, video, variantes y especificaciones.', 'Pulsa «Enviar a revisión».'] },
      { titulo: 'Cambiar precio, tallas o stock', pasos: ['Pulsa «Editar», o toca el producto y pulsa «Cambiar precio, tallas y stock».', 'Agrega colores y tallas con un toque y quítalos con la X.', 'Ajusta el stock con los botones o escribiendo la cantidad.', 'Pulsa «Guardar cambios».'] },
      { titulo: 'Cambiar fotos, video o composición', pasos: ['Toca el producto para abrir su ficha.', 'Pulsa «Editar fotos, video y detalles».', 'Cambia los datos y pulsa «Guardar».'] },
      { titulo: 'Ver tus productos en tabla', pasos: ['Pulsa «Tabla», encima de la lista. Con «Tarjetas» vuelves a ver las fotos.'] },
      { titulo: 'Pausar o reactivar un producto', pasos: ['Pulsa «Pausar» para ocultarlo del catálogo.', 'Pulsa «Reactivar» para enviarlo de nuevo a revisión.'] },
      { titulo: 'Corregir un producto rechazado', pasos: ['Lee el motivo en rojo, en la tarjeta del producto.', 'Toca el producto y corrige lo indicado: precio, tallas y stock en la ficha; fotos, video y detalles en «Editar fotos, video y detalles».', 'Al guardar, vuelve a revisión de JCB.'] },
    ],
    preguntas: [
      { pregunta: '¿Editar un producto publicado lo saca del catálogo?', respuesta: 'Si cambias precio, pedido mínimo u otros datos, se actualiza de inmediato. Si cambias fotos o video, vuelve a revisión de JCB.' },
      { pregunta: '¿Por qué no puedo subir más productos?', respuesta: 'Llegaste al límite de tu plan. Todos tus productos cuentan, también los pausados. Puedes eliminar alguno o pagar un plan superior en «Mi membresía».' },
      { pregunta: '¿Cuánto puede durar el video?', respuesta: 'Depende de tu plan; el límite aparece arriba de la lista. Si no se puede leer la duración, expórtalo como MP4.' },
      { pregunta: '¿Cuántas fotos puedo subir?', respuesta: 'Hasta 4 fotos por producto.' },
      { pregunta: '¿Puedo poner mi teléfono en la descripción?', respuesta: 'No. Los textos de la ficha no pueden incluir datos de contacto; el sistema los rechaza.' },
    ],
  },

  cuenta: {
    comprador: {
      proposito: 'Actualizas los datos de tu empresa y tu usuario, tus notificaciones, tu seguridad de acceso y tus direcciones de entrega.',
      tareas: [
        { titulo: 'Actualizar los datos de la empresa', pasos: ['En la pestaña «Perfil», edita contacto, teléfono, correo o ciudad.', 'Pulsa «Guardar cambios».'] },
        { titulo: 'Agregar una dirección de entrega', pasos: ['Ve a la pestaña «Direcciones de entrega».', 'Pulsa «Agregar».', 'Escribe el nombre y la dirección con ciudad.', 'Pulsa «Guardar».'] },
        { titulo: 'Activar la verificación en dos pasos', pasos: ['Ve a la pestaña «Seguridad».', 'Activa el interruptor «App autenticadora» y confirma con tu contraseña.', 'Agrega la clave en tu app autenticadora.', 'Escribe el código de 6 dígitos y pulsa «Activar».'] },
        { titulo: 'Elegir tus notificaciones', pasos: ['Ve a la pestaña «Notificaciones».', 'Activa o desactiva cada evento en la app, por correo o por WhatsApp.'] },
        { titulo: 'Recibir avisos por WhatsApp', pasos: ['Ve a la pestaña «Notificaciones».', 'Escribe tu número con el código de país y marca «Acepto recibir avisos…».', 'Pulsa «Guardar».', 'Activa en la columna WhatsApp los avisos que quieres recibir.'] },
      ],
      preguntas: [
        { pregunta: '¿Cómo cambio la razón social o el RIF?', respuesta: 'No se cambian desde aquí. Comunícate con JCB por un ticket en «Ayuda y soporte».' },
        { pregunta: '¿Qué pasa al cambiar mi contraseña?', respuesta: 'Se cierran tus otras sesiones abiertas. Usa 10 caracteres o más, con números y símbolos.' },
        { pregunta: '¿Puedo dejar de recibir WhatsApp?', respuesta: 'Sí. En «Notificaciones» pulsa «Dejar de recibir». También puedes apagar cada aviso en la columna WhatsApp.' },
        { pregunta: '¿Para qué sirve la dirección principal?', respuesta: 'Es la dirección de entrega o consignatario que se usa por defecto. Pulsa «Hacer principal» para cambiarla.' },
        { pregunta: '¿Cómo cierro una sesión en otro equipo?', respuesta: 'En «Seguridad», busca la sesión en «Sesiones activas» y pulsa «Cerrar».' },
      ],
    },
    fabricante: {
      proposito: 'Actualizas los datos de tu empresa y tu usuario, tus notificaciones y tu seguridad de acceso, y ves tu plan.',
      tareas: [
        { titulo: 'Actualizar los datos de la empresa', pasos: ['En la pestaña «Perfil», edita contacto, teléfono, correo, ciudad o punto de producción.', 'Pulsa «Guardar cambios».'] },
        { titulo: 'Cambiar la contraseña', pasos: ['Ve a la pestaña «Seguridad».', 'Escribe tu contraseña actual y la nueva dos veces.', 'Pulsa «Actualizar».'] },
        { titulo: 'Elegir tus notificaciones', pasos: ['Ve a la pestaña «Notificaciones».', 'Activa o desactiva cada evento en la app, por correo o por WhatsApp.'] },
        { titulo: 'Recibir avisos por WhatsApp', pasos: ['Ve a la pestaña «Notificaciones».', 'Escribe tu número con el código de país y marca «Acepto recibir avisos…».', 'Pulsa «Guardar».', 'Activa en la columna WhatsApp los avisos que quieres recibir.'] },
      ],
      preguntas: [
        { pregunta: '¿Los compradores ven mi teléfono y correo?', respuesta: 'No. Estos datos solo los usa JCB. Los compradores no ven tu contacto directo.' },
        { pregunta: '¿Cómo cambio la razón social o el RUC?', respuesta: 'No se cambian desde aquí. Comunícate con JCB por un ticket en «Ayuda y soporte».' },
        { pregunta: '¿Qué pasa al cambiar mi contraseña?', respuesta: 'Se cierran tus otras sesiones abiertas.' },
        { pregunta: '¿Puedo dejar de recibir WhatsApp?', respuesta: 'Sí. En «Notificaciones» pulsa «Dejar de recibir». También puedes apagar cada aviso en la columna WhatsApp.' },
        { pregunta: '¿Dónde cambio mi plan?', respuesta: 'En la pestaña «Plan», pulsa «Ver y cambiar plan» para ir a «Mi membresía».' },
      ],
    },
    jcb: {
      proposito: 'Actualizas tu nombre, tus notificaciones y tu seguridad de acceso.',
      tareas: [
        { titulo: 'Cambiar tu nombre', pasos: ['En la pestaña «Perfil», edita «Nombre».', 'Pulsa «Guardar cambios».'] },
        { titulo: 'Cambiar la contraseña', pasos: ['Ve a la pestaña «Seguridad».', 'Escribe tu contraseña actual y la nueva dos veces.', 'Pulsa «Actualizar».'] },
        { titulo: 'Cerrar una sesión abierta', pasos: ['Ve a la pestaña «Seguridad».', 'Busca la sesión en «Sesiones activas».', 'Pulsa «Cerrar».'] },
      ],
      preguntas: [
        { pregunta: '¿Puedo desactivar la verificación en dos pasos?', respuesta: 'No. Es obligatoria para el personal de JCB.' },
        { pregunta: '¿Cómo cambio mi correo o mi rol?', respuesta: 'No se cambian desde aquí. Pídelo a un administrador, que gestiona los usuarios en «Equipo y permisos».' },
        { pregunta: '¿Qué pasa al cambiar mi contraseña?', respuesta: 'Se cierran tus otras sesiones abiertas. Usa 10 caracteres o más, con números y símbolos.' },
      ],
    },
  },

  ayuda: {
    comprador: {
      proposito: 'Preguntas al asistente, encuentras respuestas frecuentes, una guía de primeros pasos y tus tickets de soporte con JCB.',
      tareas: [
        { titulo: 'Preguntar al asistente', pasos: ['En la pestaña «Asistente», escribe tu pregunta o elige un tema.', 'Lee la respuesta e indica si te sirvió.', 'Si no te sirvió, pulsa «Hablar con un asesor»: se abre un ticket con tu pregunta.'] },
        { titulo: 'Abrir un ticket', pasos: ['Pulsa «Nuevo ticket».', 'Elige el área y la prioridad y, si aplica, la orden relacionada.', 'Escribe el asunto y el mensaje.', 'Pulsa «Crear ticket».'] },
        { titulo: 'Responder un ticket', pasos: ['Ve a la pestaña «Mis tickets».', 'Escribe tu respuesta en el ticket.', 'Pulsa «Enviar».'] },
        { titulo: 'Seguir los primeros pasos', pasos: ['Ve a la pestaña «Primeros pasos».', 'Marca cada paso cuando lo completes.'] },
      ],
      preguntas: [
        { pregunta: '¿Cómo encuentra la respuesta el asistente?', respuesta: 'Busca las palabras de tu pregunta en la base de respuestas de JCB. Si no encuentra nada, te ofrece hablar con un asesor.' },
        { pregunta: '¿Cuándo uso un ticket y cuándo un reclamo?', respuesta: 'El ticket es para dudas o problemas con la plataforma. Si el problema es la mercadería o una orden, abre un caso en «Reclamos y devoluciones»: ahí participan las partes y hay un plazo de respuesta.' },
        { pregunta: '¿Cuándo me responden?', respuesta: 'Cuando el equipo de JCB responde, el ticket pasa a «Respondido» y recibes un aviso.' },
        { pregunta: '¿Puedo cerrar mi ticket?', respuesta: 'No. Lo cierra el equipo de soporte. Si respondes, el ticket vuelve a «Abierto».' },
        { pregunta: '¿Otros usuarios de mi empresa ven mis tickets?', respuesta: 'Sí. Los tickets son de la empresa, así que los ven todos sus usuarios.' },
      ],
    },
    fabricante: {
      proposito: 'Preguntas al asistente, encuentras respuestas frecuentes, una guía de primeros pasos y tus tickets de soporte con JCB.',
      tareas: [
        { titulo: 'Preguntar al asistente', pasos: ['En la pestaña «Asistente», escribe tu pregunta o elige un tema.', 'Lee la respuesta e indica si te sirvió.', 'Si no te sirvió, pulsa «Hablar con un asesor»: se abre un ticket con tu pregunta.'] },
        { titulo: 'Abrir un ticket', pasos: ['Pulsa «Nuevo ticket».', 'Elige el área y la prioridad y, si aplica, la orden relacionada.', 'Escribe el asunto y el mensaje.', 'Pulsa «Crear ticket».'] },
        { titulo: 'Responder un ticket', pasos: ['Ve a la pestaña «Mis tickets».', 'Escribe tu respuesta en el ticket.', 'Pulsa «Enviar».'] },
        { titulo: 'Seguir los primeros pasos', pasos: ['Ve a la pestaña «Primeros pasos».', 'Marca cada paso cuando lo completes.'] },
      ],
      preguntas: [
        { pregunta: '¿Cómo encuentra la respuesta el asistente?', respuesta: 'Busca las palabras de tu pregunta en la base de respuestas de JCB. Si no encuentra nada, te ofrece hablar con un asesor.' },
        { pregunta: '¿Cuándo uso un ticket y cuándo un reclamo?', respuesta: 'El ticket es para dudas o problemas con la plataforma. Si el problema es la mercadería o una orden, abre un caso en «Reclamos y devoluciones»: ahí participan las partes y hay un plazo de respuesta.' },
        { pregunta: '¿Cuándo me responden?', respuesta: 'Cuando el equipo de JCB responde, el ticket pasa a «Respondido» y recibes un aviso.' },
        { pregunta: '¿Puedo cerrar mi ticket?', respuesta: 'No. Lo cierra el equipo de soporte. Si respondes, el ticket vuelve a «Abierto».' },
        { pregunta: '¿Cómo pido cambiar la razón social o el RUC?', respuesta: 'Abre un ticket con el cambio que necesitas. JCB lo revisa y te responde en el mismo ticket.' },
      ],
    },
    jcb: {
      proposito: 'Atiendes los tickets de soporte de compradores y fabricantes, y consultas las preguntas frecuentes y tus primeros pasos.',
      tareas: [
        { titulo: 'Responder un ticket', pasos: ['Ve a la pestaña «Tickets de soporte».', 'Lee los mensajes del ticket.', 'Escribe tu respuesta y pulsa «Enviar».'] },
        { titulo: 'Cerrar un ticket', pasos: ['Abre el ticket resuelto.', 'Pulsa «Cerrar ticket».'] },
      ],
      preguntas: [
        { pregunta: '¿Qué pasa cuando respondo?', respuesta: 'El ticket pasa a «Respondido» y se avisa al usuario. Si el usuario contesta, vuelve a «Abierto».' },
        { pregunta: '¿Puedo reabrir un ticket cerrado?', respuesta: 'No. Un ticket cerrado ya no admite respuestas; el usuario debe abrir uno nuevo.' },
        { pregunta: '¿Puedo crear tickets desde JCB?', respuesta: 'No. Los tickets los abren los usuarios de las empresas. Desde JCB los respondes y los cierras.' },
      ],
    },
  },
}
