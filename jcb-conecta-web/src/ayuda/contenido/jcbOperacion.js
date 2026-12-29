/** Autoayuda de las pantallas de operación de JCB. Cada clave es la del módulo (tabla modulos). */
export default {
  panel: {
    proposito: 'Muestra en una sola vista lo que requiere atención hoy, los indicadores del negocio y el rendimiento de la red de fabricantes. Desde aquí saltas a la pantalla donde se resuelve cada pendiente.',
    tareas: [
      {
        titulo: 'Abrir el detalle de un indicador',
        pasos: [
          'Pulsa una tarjeta con flecha en la esquina: se abre la pantalla con esos registros.',
          'En el embudo comercial, pulsa una etapa para ver sus cotizaciones u órdenes.',
          'Pulsa un fabricante de la red para abrirlo en «Fabricantes».',
        ],
      },
      {
        titulo: 'Atender un pendiente',
        pasos: [
          'Revisa la tarjeta «Requiere atención»; los puntos rojos son los más urgentes.',
          'Lee el título y el detalle del pendiente.',
          'Pulsa el botón de la fila (Verificar, Ver, Abrir, Revisar o Moderar).',
          'Resuelve el pendiente en la pantalla que se abre.',
          'Vuelve al Centro de control y pulsa el botón de actualizar para confirmar que ya no aparece.',
        ],
      },
      {
        titulo: 'Revisar la carga de los fabricantes',
        pasos: [
          'Ubica la tarjeta «Red de fabricantes».',
          'Compara la barra de carga con la capacidad mensual de cada fabricante.',
          'Debajo de la barra ves en cuántas horas responde y qué parte de sus pasos cumplió a tiempo.',
          'Pulsa «Ver planificación» si necesitas el cronograma de sus órdenes.',
        ],
      },
      {
        titulo: 'Consultar la actividad reciente',
        pasos: [
          'Baja hasta la tarjeta «Actividad reciente».',
          'Revisa las últimas acciones con su fecha, usuario y módulo.',
          'Pulsa «Ver bitácora» para ver el historial completo.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué muestra la segunda fila de indicadores?',
        respuesta: 'Los indicadores de la Fase 2: cumplimiento de plazos (entregas hasta la fecha comprometida), reclamos abiertos y vencidos, consolidados en curso, cobros aprobados de membresía y publicidad, publicidad activa y consultas al asistente. Las alertas también avisan de pagos de membresía por verificar y publicidad por aprobar.',
      },
      {
        pregunta: '¿Qué aparece en «Requiere atención»?',
        respuesta: 'Anticipos por verificar, cotizaciones sin responder, órdenes en riesgo o atrasadas, reclamos y casos en curso, mensajes del chat retenidos y productos por moderar. Se ordenan por severidad y se muestran de a ocho; con «Anterior» y «Siguiente» ves los demás. La búsqueda y los filtros revisan todos, no solo los que están a la vista.',
      },
      {
        pregunta: '¿Por qué un pendiente no tiene botón?',
        respuesta: 'El botón solo aparece si tu rol tiene acceso al módulo donde se resuelve. Si necesitas atenderlo, pide el acceso a quien administra Equipo y permisos.',
      },
      {
        pregunta: '¿Cómo se calcula el ingreso JCB?',
        respuesta: 'Es la suma de la comisión (modalidad A) y el margen (modalidad B) que quedó fijado en cada orden al aceptarse la cotización. El porcentaje se calcula sobre el valor transado.',
      },
      {
        pregunta: '¿Qué significan los porcentajes del embudo comercial?',
        respuesta: 'Cada porcentaje compara una etapa con la anterior: solicitudes, cotizadas, aceptadas, con anticipo confirmado, en producción o más y entregadas. La conversión global compara entregadas con solicitudes.',
      },
      {
        pregunta: '¿Qué mide «Cumpl.» en la red de fabricantes?',
        respuesta: 'El porcentaje de hitos que el fabricante registró en su fecha plan o antes. «Resp. (h)» es el promedio de horas que tarda en responder una cotización.',
      },
    ],
  },

  cotizaciones: {
    proposito: 'Te permite seguir todas las cotizaciones entre compradores y fabricantes, desde la solicitud hasta la orden. Las partes cotizan, negocian y aceptan; JCB revisa, descarga el PDF y, con nivel «Aprobar», anula las que aún no son orden.',
    tareas: [
      {
        titulo: 'Revisar las cotizaciones de un estado',
        pasos: [
          'Elige una pestaña de estado, por ejemplo «Solicitada» o «Respondida».',
          'Revisa el comprador, el fabricante, el producto y el precio ofertado.',
          'Fíjate si la tarjeta indica «Contraoferta pendiente».',
        ],
      },
      {
        titulo: 'Ver el detalle de una cotización',
        pasos: [
          'Pulsa la tarjeta.',
          'Revisa precio, total, plazo, variantes y escalas de precio.',
          'Consulta la validez de la oferta y la condición de pago.',
          'Pulsa «Ver orden» si la cotización ya fue aceptada.',
        ],
      },
      {
        titulo: 'Descargar una cotización en PDF',
        pasos: [
          'Busca la cotización: debe tener precio (respondida, aceptada, rechazada o vencida).',
          'Pulsa el botón del documento en «Acciones», o «Descargar PDF» dentro del detalle.',
          'Abre el archivo descargado: tiene el formato de una cotización, con partes, detalle, condiciones y escalas.',
        ],
      },
      {
        titulo: 'Anular una cotización',
        pasos: [
          'Busca una cotización «Solicitada» o «Respondida» que aún no sea orden.',
          'Pulsa el botón rojo en «Acciones», o «Anular» dentro del detalle.',
          'Escribe el motivo (al menos 5 caracteres).',
          'Pulsa «Anular cotización»: el comprador y el fabricante reciben un aviso con el motivo.',
        ],
      },
      {
        titulo: 'Exportar las cotizaciones',
        pasos: [
          'Elige la pestaña con el estado que necesitas.',
          'Pulsa «Exportar Excel».',
          'Abre el archivo descargado.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Puedo responder o aceptar una cotización desde aquí?',
        respuesta: 'No. El fabricante responde con sus precios y el comprador acepta, rechaza o envía una contraoferta. JCB hace el seguimiento y puede anularla.',
      },
      {
        pregunta: '¿Por qué no hay «Editar» ni «Eliminar»?',
        respuesta: 'El precio y el plazo los pone el fabricante y quedan como los ofreció. En lugar de borrar, JCB anula: la cotización queda «Anulada» en el historial con el motivo y quién la anuló, y no cuenta en el límite mensual del comprador. Una cotización que ya es orden no se anula.',
      },
      {
        pregunta: '¿Por qué no veo el botón para anular?',
        respuesta: 'Aparece solo si tu rol tiene nivel «Aprobar» en Cotizaciones y la cotización está «Solicitada» o «Respondida» sin orden.',
      },
      {
        pregunta: '¿Cuándo una cotización pasa a «Vencida»?',
        respuesta: 'Cuando una cotización respondida supera su fecha de validez sin que el comprador la acepte. El comprador debe solicitar una nueva.',
      },
      {
        pregunta: '¿Qué pasa cuando el comprador acepta?',
        respuesta: 'Se crea la orden y la modalidad comercial que eligió (A · Intermediación o B · Trading) queda bloqueada. La cotización pasa a «Aceptada» y muestra el código de la orden.',
      },
      {
        pregunta: '¿Por qué una cotización respondida no se puede aceptar?',
        respuesta: 'Porque la oferta venció o porque hay una contraoferta del comprador esperando la respuesta del fabricante. El motivo aparece en el detalle.',
      },
    ],
  },

  ordenes: {
    proposito: 'Reúne todas las órdenes con su avance por hitos, entrega prometida y riesgo. Desde el expediente de cada orden consultas su costeo, producción, documentos, pagos, términos e historial.',
    tareas: [
      {
        titulo: 'Encontrar una orden',
        pasos: [
          'Escribe el código, el producto o la empresa en el buscador.',
          'Usa las pestañas «En producción», «En tránsito», «Atrasadas» u otra para filtrar.',
          'Pulsa la tarjeta para abrir su expediente.',
        ],
      },
      {
        titulo: 'Ver quién hizo cada cosa en una orden',
        pasos: [
          'Abre el expediente de la orden.',
          'Ve a la pestaña «Historial»: arriba está lo que también ven las partes.',
          'Debajo, la bitácora muestra cada acción con el usuario que la hizo (solo la ve JCB).',
        ],
      },
      {
        titulo: 'Registrar el siguiente hito',
        pasos: [
          'Abre el expediente de la orden.',
          'Pulsa el botón «Marcar» con el nombre del hito siguiente.',
          'Revisa el mensaje y pulsa «Marcar hito».',
        ],
      },
      {
        titulo: 'Revisar el costeo de una orden',
        pasos: [
          'Abre el expediente de la orden.',
          'Entra a la pestaña «Costeo».',
          'Revisa el valor de la mercadería, la comisión o margen de JCB, el flete y el seguro.',
        ],
      },
      {
        titulo: 'Ver las órdenes por etapa',
        pasos: [
          'Pulsa «Por etapa» junto al buscador.',
          'Revisa cada columna, una por etapa.',
          'Pulsa una tarjeta para abrir la orden.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Por qué una orden aparece como atrasada?',
        respuesta: 'Porque la fecha plan del siguiente hito pasó hace más de 3 días (umbral configurable). Entre 1 día y ese umbral se muestra como «Riesgo». Las órdenes pendientes de anticipo o con un caso en curso no se marcan como atrasadas.',
      },
      {
        pregunta: '¿Por qué no veo el botón para marcar un hito?',
        respuesta: 'Desde aquí solo se marcan «Producción iniciada», «Control de calidad» y «Despachado desde Gamarra», y necesitas nivel Editar en Órdenes. Los demás hitos se registran en ADVANCE CONTROL, Recepción e inspección y Embalaje y envío.',
      },
      {
        pregunta: '¿Por qué no puedo marcar «Producción iniciada»?',
        respuesta: 'Ese hito exige que el comprador y el fabricante acepten los términos TRADE PROTECT. Revisa la pestaña «Términos» para ver quién falta.',
      },
      {
        pregunta: '¿Cómo registro el pago del saldo del comprador?',
        respuesta: 'En la pestaña «Pagos» pulsa «Registrar pago del saldo» y escribe el monto recibido y su número de operación. El monto debe cubrir el saldo y el número no puede repetirse. Se habilita desde el despacho, si el anticipo no cubrió el total, y requiere nivel Editar en ADVANCE CONTROL.',
      },
      {
        pregunta: '¿Qué reclamos puedo abrir desde la orden?',
        respuesta: 'Como JCB solo puedes abrir reclamos, con nivel Editar en Reclamos y casos o en Órdenes. Las devoluciones y cancelaciones las solicita el comprador.',
      },
    ],
  },

  casos: {
    proposito: 'Concentra los reclamos, devoluciones y cancelaciones de órdenes. Aquí JCB analiza cada caso, conversa con las partes y lo cierra dentro de su plazo en días hábiles.',
    tareas: [
      {
        titulo: 'Abrir un reclamo en nombre de JCB',
        pasos: [
          'Pulsa «Nuevo caso», elige la orden y qué pasó, y pulsa «Seguir».',
          'Indica las unidades afectadas y la prioridad.',
          'Describe el problema, agrega evidencia si tienes y pulsa «Enviar a JCB».',
        ],
      },
      {
        titulo: 'Tomar un caso nuevo',
        pasos: [
          'Pulsa la tarjeta «Te toca» y abre el caso.',
          'Pulsa «Analizar».',
          'Elige el área responsable o mantén la actual.',
          'Confirma con el botón «Pasar a En análisis».',
        ],
      },
      {
        titulo: 'Responder a las partes',
        pasos: [
          'Abre el caso.',
          'Escribe tu mensaje en «Qué ha pasado».',
          'Adjunta una evidencia si hace falta.',
          'Pulsa «Enviar».',
        ],
      },
      {
        titulo: 'Pedir una solución al fabricante',
        pasos: [
          'Abre el reclamo.',
          'En «Decidir», pulsa «Pedir solución al fabricante».',
          'El turno pasa al fabricante; cuando responde, vuelve a JCB.',
        ],
      },
      {
        titulo: 'Cerrar un reclamo',
        pasos: [
          'En «Decidir», mira qué propone el fabricante y qué prefiere el comprador.',
          'Elige reponer las unidades, descontar su valor, otra fecha de entrega o «No procede».',
          'Escribe lo que leerán las partes.',
          'Pulsa «Cerrar con esta solución».',
        ],
      },
      {
        titulo: 'Cerrar una devolución',
        pasos: [
          'Abre el caso.',
          'Pulsa «Resolver» o «Rechazar».',
          'Escribe la respuesta o el motivo para las partes.',
          'Confirma con «Marcar como resuelto» o «Rechazar».',
        ],
      },
      {
        titulo: 'Decidir una cancelación',
        pasos: [
          'Abre el caso de tipo Cancelación.',
          'Revisa si el fabricante aceptó y el reembolso calculado.',
          'Pulsa «Aprobar cancelación» o «Rechazar cancelación».',
          'Escribe la respuesta para las partes y confirma.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué hace «Descontar su valor»?',
        respuesta: 'Propone un ajuste al fabricante por las unidades indicadas, a su precio. Lo aprueba otra persona en «Pagos y registro económico». Si la inspección ya había propuesto un ajuste, no se repite. Al comprador no se le devuelve dinero en automático: explícale en la respuesta cómo se le compensa.',
      },
      {
        pregunta: '¿Por qué no me deja descontar?',
        respuesta: 'Porque al fabricante ya se le pagó esa orden y no queda de dónde descontar. Elige otra solución o acuérdalo con él.',
      },
      {
        pregunta: '¿Cuál es el plazo para responder un caso?',
        respuesta: 'Por defecto, 5 días hábiles para reclamos, 7 para devoluciones y 3 para cancelaciones, contados desde que se abre. No cuentan sábados, domingos ni los feriados registrados en Configuración.',
      },
      {
        pregunta: '¿Por qué no veo «Aprobar cancelación»?',
        respuesta: 'Necesitas nivel Aprobar en Reclamos y casos y no haber solicitado tú la cancelación. Además, si la producción ya se inició, el fabricante debe aceptar primero, y la orden no debe estar despachada.',
      },
      {
        pregunta: '¿Cómo se calcula el reembolso de una cancelación?',
        respuesta: 'Es el monto del anticipo confirmado menos lo que JCB ya pagó al fabricante, si la producción se inició. Al aprobar, la orden queda cancelada, el anticipo pasa a «Reembolsado» y se avisa a ADVANCE CONTROL. No se puede deshacer.',
      },
      {
        pregunta: '¿Por qué no puedo escribir ni cerrar un caso?',
        respuesta: 'Con nivel Ver solo consultas. Para responder, analizar, resolver o rechazar necesitas nivel Editar. Los casos resueltos o rechazados ya no aceptan mensajes.',
      },
    ],
  },

  planificacion: {
    proposito: 'Muestra el cronograma de las órdenes activas por hito, la capacidad mensual de cada fabricante y el calendario de entregas prometidas.',
    tareas: [
      {
        titulo: 'Revisar el cronograma de un fabricante',
        pasos: [
          'Elige el fabricante en el campo «Fabricante».',
          'Revisa cada orden en «Cronograma de órdenes activas».',
          'Pasa el cursor sobre un punto para ver la fecha plan y la real del hito.',
          'Pulsa el código de la orden para abrir su expediente.',
        ],
      },
      {
        titulo: 'Verificar la capacidad disponible',
        pasos: [
          'Ubica la tarjeta «Capacidad mensual».',
          'Revisa el porcentaje de uso y el color de la barra de cada fabricante.',
          'Compara las unidades en producción con su capacidad por mes.',
        ],
      },
      {
        titulo: 'Consultar las próximas entregas',
        pasos: [
          'Ubica la tarjeta «Calendario de entregas».',
          'Revisa las órdenes agrupadas por fecha de entrega prometida.',
          'Fíjate en la etapa y el riesgo de cada una.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Cómo se calcula el uso de capacidad?',
        respuesta: 'Son las unidades de las órdenes entre «Anticipo confirmado» y «Despachado desde Gamarra», divididas entre la capacidad mensual del plan del fabricante. Los umbrales de los colores se ajustan en Configuración.',
      },
      {
        pregunta: '¿Por qué un fabricante dice «Sin capacidad definida»?',
        respuesta: 'Porque su plan de membresía no tiene una capacidad mensual registrada. Sin ese dato no se puede calcular el porcentaje de uso.',
      },
      {
        pregunta: '¿Qué significan los puntos del cronograma?',
        respuesta: 'Un punto verde es un hito cumplido, ubicado en su fecha real. Un punto con borde es un hito planificado, en su fecha plan. La línea roja marca el día de hoy.',
      },
      {
        pregunta: '¿Qué órdenes aparecen aquí?',
        respuesta: 'Las órdenes vigentes que aún no se entregan al comprador. Las entregadas y las canceladas no se muestran.',
      },
    ],
  },

  advance: {
    proposito: 'Controla los anticipos que pagan los compradores: Finanzas los verifica y otra persona, con nivel «Aprobar», los confirma y los vincula a una orden para que pueda iniciar. También gestionas reembolsos y cierres.',
    tareas: [
      {
        titulo: 'Verificar y habilitar un anticipo',
        pasos: [
          'Elige el pago en la lista: a la derecha ves su comprobante y las revisiones.',
          'Búscalo en el banco y, si coincide, pulsa «El dinero está en la cuenta».',
          'Otra persona, con nivel «Aprobar», pulsa «Habilitar la orden»: confirma el pago y lo vincula a la orden que indicó el comprador.',
        ],
      },
      {
        titulo: 'Confirmar el pago de un saldo',
        pasos: [
          'Finanzas registra el pago en la orden, en la pestaña «Pagos».',
          'Aparece aquí, en «Saldos por confirmar».',
          'Otra persona, con nivel «Aprobar», lo busca en el banco y pulsa «Confirmar».',
          'Si no coincide, pulsa «Devolver» y escribe el motivo: Finanzas lo registra de nuevo.',
        ],
      },
      {
        titulo: 'Pedir que corrijan un pago',
        pasos: [
          'Pulsa «Pedir corrección» en un anticipo pendiente o en verificación.',
          'Escribe qué debe corregir el comprador y pulsa «Enviar al comprador».',
          'El anticipo queda «Observado» y su número de operación se puede registrar otra vez.',
        ],
      },
      {
        titulo: 'Vincular un anticipo a una orden',
        pasos: [
          'Sirve para un pago que llegó sin orden: primero pulsa «Confirmar».',
          'Pulsa «Vincular a orden».',
          'Elige la orden; la indicada por el comprador aparece marcada.',
          'Pulsa «Vincular».',
        ],
      },
      {
        titulo: 'Reembolsar un anticipo',
        pasos: [
          'Busca el anticipo en estado «Confirmado».',
          'Pulsa «Reembolsar».',
          'Lee el aviso y confirma; no se puede deshacer.',
        ],
      },
      {
        titulo: 'Cerrar un anticipo',
        pasos: [
          'Filtra por el estado «Aplicado» o «Reembolsado» y elige el anticipo.',
          'Pulsa «Cerrar».',
          'Confirma la acción.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Por qué «Habilitar la orden» está apagado?',
        respuesta: 'Porque el pago es menor que el anticipo acordado: la pantalla dice cuánto falta. Usa «Pedir corrección» para que el comprador lo complete con un solo pago.',
      },
      {
        pregunta: '¿Por qué no sale la mercadería si el saldo ya está registrado?',
        respuesta: 'Porque falta confirmarlo. Hasta que otra persona lo confirme, la orden no se despacha ni se entrega.',
      },
      {
        pregunta: '¿Qué pasa al vincular un anticipo?',
        respuesta: 'El anticipo pasa a «Comprometido» y la orden registra el hito «Anticipo confirmado». Se avisa al fabricante; la producción empieza cuando ambas partes aceptan los términos.',
      },
      {
        pregunta: '¿Por qué no puedo elegir una orden al vincular?',
        respuesta: 'Solo aparecen órdenes del mismo comprador, sin anticipo y sin iniciar. Una orden aparece deshabilitada si el anticipo no cubre el porcentaje que pide su condición de pago.',
      },
      {
        pregunta: '¿Cuándo un anticipo pasa a «Aplicado»?',
        respuesta: 'Automáticamente, cuando la orden llega a «Entregado al comprador». No hay un botón para hacerlo a mano.',
      },
      {
        pregunta: '¿Por qué no veo los botones para verificar o habilitar?',
        respuesta: 'Verificar es de quien tiene nivel «Editar» (Finanzas); habilitar, confirmar, vincular y reembolsar, de quien tiene «Aprobar» (Gerencia). Quien verificó un pago no lo confirma. El Administrador puede hacer ambas cosas y queda anotado en la bitácora.',
      },
      {
        pregunta: '¿Por qué no puedo reembolsar?',
        respuesta: 'Reembolsar requiere nivel Aprobar en ADVANCE CONTROL y solo se puede con anticipos en estado «Confirmado». Los reembolsos por cancelación de una orden se aprueban en Reclamos y casos.',
      },
    ],
  },

  pagos_fabricante: {
    proposito: 'Controla lo que JCB paga al fabricante por cada orden. Cada pago se solicita, lo aprueba otra persona con nivel «Aprobar» y después se registra con su comprobante. Aquí también se proponen y aprueban los ajustes al saldo.',
    tareas: [
      {
        titulo: 'Solicitar un pago al fabricante',
        pasos: [
          'La barra de cada orden muestra lo pagado, lo que puedes solicitar y lo que aún no está disponible. Pulsa «Solicitar pago».',
          'Elige el concepto: «Adelanto al taller» o «Saldo».',
          'Mueve la regla o escribe el importe y, si quieres, una nota para quien aprueba.',
          'Pulsa «Enviar a aprobación».',
        ],
      },
      {
        titulo: 'Aprobar o rechazar una solicitud o un ajuste',
        pasos: [
          'Revisa la lista «Pendientes de aprobar o pagar», arriba de las órdenes.',
          'Pulsa «Aprobar», o «Rechazar» y escribe el motivo.',
          'Si no ves los botones, es porque tú lo solicitaste o no tienes el nivel «Aprobar» en este módulo.',
        ],
      },
      {
        titulo: 'Registrar un pago aprobado',
        pasos: [
          'En «Pendientes de aprobar o pagar», pulsa «Registrar pago» junto a la solicitud aprobada.',
          'En la ventana de la orden, pulsa «Registrar pago» en esa solicitud.',
          'Completa la fecha y el número de operación, y adjunta el comprobante si lo tienes.',
          'Pulsa «Registrar pago». El fabricante recibe un aviso.',
        ],
      },
      {
        titulo: 'Proponer un ajuste al saldo',
        pasos: [
          'Pulsa «Solicitar pago» o «Ver detalle» en la orden y abre la pestaña «Ajustes».',
          'Elige si es un descuento al fabricante o a su favor, el importe y el motivo.',
          'Si viene de un reclamo, elige el reclamo relacionado.',
          'Escribe el detalle (lo verá el fabricante) y pulsa «Enviar a aprobación».',
        ],
      },
      {
        titulo: 'Ver solo lo que me toca',
        pasos: [
          'Pulsa la tarjeta «Por aprobar» o «Aprobado, por pagar».',
          'Pulsa la tarjeta otra vez para volver a ver todas las órdenes.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Cómo se calcula el saldo del fabricante?',
        respuesta: 'Valor de la mercadería, más o menos los ajustes aprobados, menos lo pagado. Los ajustes que esperan aprobación no cuentan todavía.',
      },
      {
        pregunta: '¿Por qué no puedo aprobar una solicitud?',
        respuesta: 'Nadie aprueba lo que solicitó, y aprobar exige el nivel «Aprobar» en este módulo. El administrador lo asigna en «Equipo y permisos».',
      },
      {
        pregunta: '¿Puedo pedir más que el saldo?',
        respuesta: 'No. Una solicitud nueva no puede superar el saldo menos lo que ya está solicitado, ni lo que el comprador ya pagó por la orden. Si te equivocaste, pide que rechacen la solicitud y crea otra.',
      },
      {
        pregunta: '¿Por qué no se aprueba un ajuste de descuento?',
        respuesta: 'Porque con él, lo pagado y lo ya solicitado superaría lo que se le debe al fabricante. Rechaza primero las solicitudes pendientes que sobren.',
      },
      {
        pregunta: '¿Qué pasa si la orden se cancela?',
        respuesta: 'Las solicitudes y los ajustes pendientes se rechazan solos con el motivo «La orden se canceló» y la orden deja de tener saldo.',
      },
      {
        pregunta: '¿Desde cuándo puedo pagar al fabricante?',
        respuesta: 'Desde «Anticipo confirmado», cuando el comprador y el fabricante aceptaron los términos. En modalidad B, además, después de emitir la orden de compra nacional.',
      },
    ],
  },
  trading: {
    proposito: 'Sigue la cadena de compra y venta de las órdenes en modalidad B: JCB compra la mercadería al fabricante y la vende al comprador. Muestra el costo, la venta, el margen y quién es dueño de la mercadería.',
    tareas: [
      {
        titulo: 'Avanzar la cadena de una orden',
        pasos: [
          'Pulsa «Ver los pasos» en la tarjeta de la orden.',
          'El paso que sigue muestra su botón o su formulario.',
          '1. Emite la orden de compra nacional.',
          '2. El pago al proveedor se cumple solo cuando el saldo del fabricante llega a cero (se paga en «Pagos y registro económico»).',
          '3. Registra la factura del fabricante a JCB y confirma que la mercadería es de JCB.',
          '4. Cuando la orden esté «Recibido en JCB», registra el ingreso a inventario.',
          '5. Registra el número y el PDF de la factura de exportación.',
        ],
      },
      {
        titulo: 'Encontrar las órdenes de un paso',
        pasos: [
          'Elige el paso en el filtro «Siguiente paso», o pulsa una tarjeta.',
          'Pulsa «Limpiar filtros» para volver a ver todas.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Por qué no aparece una orden?',
        respuesta: 'Aquí solo están las órdenes en modalidad B que ya tienen el anticipo confirmado.',
      },
      {
        pregunta: '¿Cómo se calcula el margen?',
        respuesta: 'Venta al comprador menos costo. El costo es lo que se le debe al fabricante: el valor de la mercadería más o menos los ajustes aprobados.',
      },
      {
        pregunta: '¿La factura de exportación se envía a SUNAT desde aquí?',
        respuesta: 'No. Se emite en el facturador de JCB; aquí se registra su número y su PDF para tener la operación completa.',
      },
    ],
  },
  recepcion: {
    proposito: 'Registra la llegada al almacén de JCB de la mercadería despachada desde Gamarra, con su inspección de calidad, y muestra el estado logístico de cada orden.',
    tareas: [
      {
        titulo: 'Registrar una recepción con su inspección',
        pasos: [
          'Pulsa la tarjeta «Por recibir» para ver las órdenes despachadas.',
          'Pulsa «Recibir ahora» en la orden.',
          'Contar: ajusta con + y − las unidades de cada talla y color, y escribe los bultos y el peso.',
          'Revisar: marca «Bien» o «Con falla» en cada punto y describe qué falla.',
          'Guardar: toca en el mapa dónde la dejas y pulsa «Guardar en…».',
        ],
      },
      {
        titulo: 'Revisar las recepciones con observaciones',
        pasos: [
          'Pulsa la tarjeta «Con observaciones».',
          'En cada tarjeta ves el lote, las unidades recibidas, los puntos no conformes, el reclamo y el ajuste propuesto.',
          'Pulsa el reclamo para seguirlo en «Reclamos y casos».',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué pasa al registrar la recepción?',
        respuesta: 'La orden pasa a «Recibido en JCB», se crea su lote (LT-0001) y las unidades de cada talla y color entran al almacén en la ubicación elegida. Se avisa al comprador y al fabricante.',
      },
      {
        pregunta: '¿Cuándo queda «Con observaciones»?',
        respuesta: 'Cuando llegan menos unidades de las pedidas o algún punto de control no es conforme. No se elige a mano: lo calcula el sistema.',
      },
      {
        pregunta: '¿Qué pasa si faltan unidades o algo no es conforme?',
        respuesta: 'Se abre un reclamo de JCB en la orden. Si faltan unidades, además se propone un ajuste al saldo del fabricante por esas unidades a su precio; lo aprueba Finanzas en «Pagos y registro económico».',
      },
      {
        pregunta: '¿Quién define los puntos de control?',
        respuesta: 'El administrador, en Configuración → «Puntos de control de la inspección». La ventana pide el resultado de todos los puntos activos.',
      },
      {
        pregunta: '¿Qué hago si el resto de la mercadería llega después?',
        respuesta: 'Regístralo con «Registrar ingreso» en Almacén e inventario. Entra al mismo lote.',
      },
      {
        pregunta: '¿Puedo registrar una fecha futura?',
        respuesta: 'No. La fecha de recepción debe ser hoy o una fecha pasada.',
      },
    ],
  },

  almacen: {
    proposito: 'Lleva el inventario del almacén de JCB por pedido, talla, color y lote (Kardex), con ingresos, salidas a despacho, ajustes y reversos.',
    tareas: [
      {
        titulo: 'Ver qué hay en cada ubicación',
        pasos: [
          'En la pestaña «Mapa», toca una ubicación ocupada.',
          'A la derecha ves el pedido, para quién es y si ya puede salir.',
          'Si falta el saldo del comprador, la tarjeta dice cuánto y te lleva a la orden.',
        ],
      },
      {
        titulo: 'Registrar un ingreso adicional',
        pasos: [
          'Pulsa «Registrar ingreso».',
          'Elige la orden y la ubicación.',
          'Escribe las unidades de cada talla y color (vienen las que faltan por ingresar).',
          'Pulsa «Registrar».',
        ],
      },
      {
        titulo: 'Registrar una salida a despacho',
        pasos: [
          'En la pestaña «Saldo por orden», pulsa «Registrar salida».',
          'Revisa las unidades de cada talla y color (vienen con todo el saldo).',
          'Agrega el detalle del despacho si hace falta y pulsa «Registrar salida».',
        ],
      },
      {
        titulo: 'Ver el Kardex de una variante',
        pasos: [
          'Abre la pestaña «Kardex».',
          'Filtra por producto o pedido, o busca la talla, el color o el lote.',
          'Pulsa «Ver Kardex»: cada movimiento muestra su cantidad y el saldo acumulado.',
        ],
      },
      {
        titulo: 'Pedir un ajuste o un reverso',
        pasos: [
          'Para un ajuste: en el Kardex pulsa «Ajustar», escribe la cantidad (+ si entra, − si sale) y el motivo.',
          'Para un reverso: en «Ver Kardex» pulsa «Revertir» en el movimiento y escribe el motivo.',
          'Pulsa «Enviar a aprobación». No cambia el saldo hasta que se aprueba.',
        ],
      },
      {
        titulo: 'Aprobar o rechazar ajustes y reversos',
        pasos: [
          'Pulsa la tarjeta «Por aprobar» o abre la pestaña con ese nombre.',
          'Revisa el motivo, la cantidad y el Kardex de la variante.',
          'Pulsa «Aprobar» o «Rechazar» (con el motivo del rechazo).',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Por qué «Registrar ingreso» está deshabilitado?',
        respuesta: 'El primer ingreso lo crea la recepción en «Recepción e inspección». Este botón solo sirve para ingresos complementarios de órdenes ya recibidas y aún no entregadas.',
      },
      {
        pregunta: '¿Qué es el lote?',
        respuesta: 'Cada recepción crea un lote (LT-0001). Todos los movimientos de esa orden quedan en su lote, junto con el pedido, la talla y el color.',
      },
      {
        pregunta: '¿Por qué no veo «Aprobar» en un ajuste?',
        respuesta: 'Aprobar exige el nivel «Aprobar» en Almacén, y nadie aprueba lo que pidió. El administrador asigna los niveles en «Equipo y permisos».',
      },
      {
        pregunta: '¿Puedo borrar un movimiento equivocado?',
        respuesta: 'No. Ningún movimiento se borra: se revierte. El reverso crea el movimiento inverso y el original queda marcado como «Revertido». Un reverso no se revierte: si hace falta, registra un ajuste.',
      },
      {
        pregunta: '¿Qué es el «Valor JCB»?',
        respuesta: 'El valor de la mercadería que ya es de JCB (modalidad B, desde el paso «Propiedad de JCB» en Compras y trading), a precio de compra al fabricante. En la modalidad A la mercadería no es de JCB y no se valoriza.',
      },
      {
        pregunta: '¿Por qué no puedo registrar la salida?',
        respuesta: 'La orden necesita una ficha en Embalaje y envío antes de salir del almacén. Además, la salida de cada talla y color no puede superar su saldo.',
      },
      {
        pregunta: '¿Por qué es importante dejar el saldo en cero?',
        respuesta: 'La fecha de entrega en Embalaje y envío solo se acepta cuando no quedan unidades de la orden en el almacén.',
      },
    ],
  },

  envios: {
    proposito: 'Registra el embalaje de cada orden y su ficha de envío con transportista, guía y fechas. La fecha de entrega marca la orden como «Entregado al comprador».',
    tareas: [
      {
        titulo: 'Registrar el embalaje',
        pasos: [
          'Pulsa «Preparar envío» en la tarjeta de la orden.',
          'Completa bultos, peso total y dimensiones en la sección «Embalaje».',
          'Sube la foto del embalaje.',
          'Pulsa «Guardar».',
        ],
      },
      {
        titulo: 'Registrar la salida del envío',
        pasos: [
          'Pulsa «Editar envío» en la tarjeta de la orden.',
          'Completa consignatario, destino, modalidad de transporte, transportista y número de guía.',
          'Indica la fecha de salida.',
          'Pulsa «Guardar».',
        ],
      },
      {
        titulo: 'Registrar la entrega al comprador',
        pasos: [
          'Registra antes la salida de todas las unidades en Almacén.',
          'Pulsa «Editar envío» en la tarjeta de la orden.',
          'Indica la fecha de entrega.',
          'Pulsa «Guardar».',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Desde cuándo puedo registrar el embalaje?',
        respuesta: 'Desde que la orden llega a «Control de calidad». La fecha de salida, en cambio, se habilita cuando la mercadería ya fue recibida en JCB.',
      },
      {
        pregunta: '¿Por qué no se guarda la fecha de salida?',
        respuesta: 'Para registrarla se exige la ficha completa: consignatario, destino, modalidad de transporte, transportista, número de guía, bultos y peso total.',
      },
      {
        pregunta: '¿Por qué no se acepta la fecha de entrega?',
        respuesta: 'Necesita una fecha de salida, no puede ser anterior a ella ni futura, no deben quedar unidades de la orden en el almacén y el comprador debe haber pagado el saldo.',
      },
      {
        pregunta: '¿Qué pasa al registrar la entrega?',
        respuesta: 'La orden pasa a «Entregado al comprador», el anticipo pasa a «Aplicado» y la ficha queda cerrada. Ya no se puede editar.',
      },
      {
        pregunta: '¿Por qué no puedo registrar la salida de una orden con «Consolidado»?',
        respuesta: 'Viaja en un consolidado: su salida y su entrega se registran en «Consolidación y exportación», para todas las órdenes del consolidado a la vez. Aquí sigues registrando su embalaje.',
      },
    ],
  },

  exportacion: {
    proposito: 'Reúne en un consolidado la mercadería de varios fabricantes y compradores que va al mismo destino, con sus documentos de exportación y el tracking por tramos que ve cada comprador.',
    tareas: [
      {
        titulo: 'Armar un envío',
        pasos: [
          'Pulsa «Armar un envío».',
          'Toca las órdenes que viajan juntas: las que van a otro destino se apagan y dicen por qué.',
          'Elige la vía y mira cómo suman los pedidos, los bultos y los kilos.',
          'Si ya los tienes, abre «Datos de la carga» y corrige bultos y peso, o escribe el transportista y la guía.',
          'Pulsa «Crear consolidado».',
        ],
      },
      {
        titulo: 'Cargar los documentos de exportación',
        pasos: [
          'Pulsa «Ver detalle» en el consolidado y abre la pestaña «Documentos».',
          'El packing list consolidado se genera solo: pulsa «Ver PDF».',
          'Para la factura, las guías y el certificado de origen, pulsa «Subir», elige el archivo y escribe su número y fecha.',
        ],
      },
      {
        titulo: 'Avanzar el viaje',
        pasos: [
          'Pulsa «Avanzar el viaje» en el consolidado.',
          'Elige el nuevo tramo, la fecha y, si quieres, una nota.',
          'Pulsa el botón «Avanzar», que dice a qué tramo pasa. Los compradores reciben el aviso.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué órdenes se pueden consolidar?',
        respuesta: 'Las recibidas en el almacén de JCB, no canceladas, sin otro consolidado y sin un envío propio que ya salió. Todas deben ir al mismo destino (la ciudad del comprador) y, si su ficha de envío tiene vía, la misma del consolidado.',
      },
      {
        pregunta: '¿Qué pasa en la salida?',
        respuesta: 'Al pasar del primer tramo al siguiente, cada orden recibe su ficha de envío (consignatario, destino, vía, transportista, guía y fecha de salida) y se despacha todo su saldo del almacén. Por eso se exigen bultos, peso, transportista y guía. Si una orden tiene saldo pendiente del comprador, el consolidado no sale: registra el pago o retira la orden.',
      },
      {
        pregunta: '¿Qué pasa en «Entregado al comprador»?',
        respuesta: 'Cada orden del consolidado pasa a «Entregado al comprador» con esa fecha y su anticipo se aplica.',
      },
      {
        pregunta: '¿Puedo volver a un tramo anterior?',
        respuesta: 'No: el tracking solo avanza. Puedes saltar varios tramos; los intermedios quedan con la misma fecha.',
      },
      {
        pregunta: '¿Puedo cambiar las órdenes o eliminar un consolidado?',
        respuesta: 'Solo mientras está «En preparación». Después de la salida ya no.',
      },
      {
        pregunta: '¿El comprador ve los documentos o las otras órdenes?',
        respuesta: 'No. Ve en «Seguimiento de exportación» el tramo de cada una de sus órdenes, nunca las de otros compradores ni los documentos del consolidado.',
      },
      {
        pregunta: '¿Dónde se cambian los tramos de cada vía?',
        respuesta: 'En Configuración, «Tramos de exportación por vía». Los consolidados guardan sus tramos al crearse, así que un cambio vale para los nuevos.',
      },
    ],
  },

  chat_revision: {
    proposito: 'Revisa los mensajes del chat retenidos por contener datos de contacto directo, resuelve las apelaciones de los usuarios y supervisa las conversaciones activas.',
    tareas: [
      {
        titulo: 'Revisar un mensaje retenido',
        pasos: [
          'Ubica el mensaje en «Mensajes retenidos».',
          'Compara lo que se escribió, con el dato resaltado, y lo que recibiría la otra parte.',
          'Pulsa «Entregar con el dato oculto» para publicarlo sin los datos de contacto.',
          'O pulsa «No entregar» para que no se publique.',
        ],
      },
      {
        titulo: 'Resolver una apelación',
        pasos: [
          'Ubica la apelación en «Apelaciones de usuarios».',
          'Lee el mensaje y el motivo de la apelación.',
          'Pulsa «Aceptar apelación» o «Rechazar».',
        ],
      },
      {
        titulo: 'Supervisar una conversación',
        pasos: [
          'Ubica la conversación en «Conversaciones activas (supervisión)».',
          'Pulsa la conversación para abrirla.',
          'Lee los mensajes; la vista es de solo lectura.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Por qué se retiene un mensaje?',
        respuesta: 'El filtro detecta datos de contacto directo, como teléfonos o correos, que no se permiten entre comprador y fabricante. El mensaje queda pendiente hasta que JCB lo revise.',
      },
      {
        pregunta: '¿Qué ve la otra parte si apruebo el mensaje?',
        respuesta: 'Ve el mensaje publicado con los datos de contacto ocultos y recibe un aviso de mensaje nuevo.',
      },
      {
        pregunta: '¿Qué pasa al aceptar una apelación?',
        respuesta: 'El mensaje se publica con los datos ocultos. Si la rechazas, queda bloqueado. Cada mensaje se puede apelar una sola vez.',
      },
      {
        pregunta: '¿Queda registro cuando abro una conversación?',
        respuesta: 'Sí. Cada lectura de una conversación se registra en la bitácora, porque la política de privacidad limita su lectura a la revisión.',
      },
    ],
  },
}
