/** Autoayuda de las pantallas de plataforma y control de JCB. Cada clave es la del módulo (tabla modulos). */
export default {
  fabricantes: {
    proposito: 'Aquí ves todos los fabricantes de la red, invitas a nuevos talleres, cambias su plan y suspendes o reactivas su acceso. Un fabricante solo publica productos cuando JCB lo aprueba.',
    tareas: [
      {
        titulo: 'Ver la plataforma como un fabricante',
        pasos: [
          'Pulsa «Ver como» en la fila del fabricante aprobado (solo administrador).',
          'Pulsa «Ver» en la fila de la persona. Se abre su inicio, con una franja dorada arriba.',
          'Revisa sus pantallas. Es solo de consulta: no se guardan cambios ni se abre su chat.',
          'Pulsa «Volver a mi cuenta» para terminar. Queda registrado en la bitácora.',
        ],
      },
      {
        titulo: 'Invitar a un fabricante',
        pasos: [
          'Haz clic en «Invitar fabricante».',
          'Escribe el nombre del taller o empresa, el rubro principal y el correo de contacto.',
          'Haz clic en «Enviar invitación».',
          'Revisa que aparezca en la lista con estado «Invitado».',
        ],
      },
      {
        titulo: 'Cambiar el plan de un fabricante',
        pasos: [
          'Ubica al fabricante en la tabla.',
          'En la columna «Plan», pulsa «Cambiar». Lo ves si tu nivel en Membresías es «Aprobar».',
          'Elige el plan, hasta cuándo rige y el motivo. No genera un cobro.',
          'Espera el aviso «Plan actualizado».',
        ],
      },
      {
        titulo: 'Suspender o reactivar a un fabricante',
        pasos: [
          'Filtra por la pestaña «Aprobado» o «Suspendido».',
          'Haz clic en «Suspender» o «Reactivar» en la fila del fabricante.',
          'Confirma la acción en la ventana.',
        ],
      },
      {
        titulo: 'Pasar a evaluar a un fabricante',
        pasos: [
          'Abre la pestaña «En revisión».',
          'Haz clic en «Evaluar» en la fila del fabricante.',
          'Continúa en la pantalla Evaluación de fabricantes, que se abre con su expediente.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué pasa después de enviar la invitación?',
        respuesta: 'El fabricante recibe un correo con un enlace de registro. Al completar sus datos pasa a «En revisión» y JCB decide su ingreso en Evaluación de fabricantes.',
      },
      {
        pregunta: '¿Cuánto tiempo es válido el enlace de invitación?',
        respuesta: 'Por defecto, 14 días. El plazo se ajusta en Configuración, grupo «Reglas de operación».',
      },
      {
        pregunta: '¿Qué pasa si suspendo a un fabricante?',
        respuesta: 'Sus usuarios ya no pueden ingresar y se cierran sus sesiones abiertas. Al reactivarlo vuelve a «Aprobado» y puede ingresar de nuevo.',
      },
      {
        pregunta: '¿Por qué no veo el botón «Evaluar»?',
        respuesta: 'Solo aparece para fabricantes en «En revisión» y si tu rol tiene acceso a Evaluación de fabricantes. Los invitados aún no completan su registro.',
      },
      {
        pregunta: 'Si cambio el plan, ¿se le avisa al fabricante?',
        respuesta: 'Sí, recibe un aviso con el nuevo plan. Si tenía un plan superior ganado como premio de referidos, el cambio lo reemplaza.',
      },
    ],
  },

  evaluacion: {
    proposito: 'Aquí revisas el expediente de cada fabricante, verificas sus documentos, lo puntúas en cuatro criterios y decides si ingresa a la red.',
    tareas: [
      {
        titulo: 'Verificar los documentos de un fabricante',
        pasos: [
          'Selecciona al fabricante en la tabla de la izquierda.',
          'En «Documentos», haz clic en el ícono del ojo para abrir cada archivo.',
          'Compara el archivo con «Qué debe tener», debajo de su nombre.',
          'Activa el interruptor del documento que hayas revisado para marcarlo como verificado.',
        ],
      },
      {
        titulo: 'Enviar un formato a la empresa',
        pasos: [
          'En «Documentos», pulsa «Descargar formato» en el documento que falta o llegó mal.',
          'Envíalo a la empresa para que lo llene, lo firme y lo adjunte.',
        ],
      },
      {
        titulo: 'Confirmar el contacto y la cuenta bancaria',
        pasos: [
          'Selecciona al fabricante: arriba del expediente están su contacto, teléfono y cuenta.',
          'Llama al teléfono y compara la cuenta con la constancia adjunta.',
          'Revisa la foto del local y la carta de responsabilidad firmada antes de aprobar.',
        ],
      },
      {
        titulo: 'Puntuar al fabricante',
        pasos: [
          'En «Evaluación (1 a 5)», elige un puntaje para cada criterio.',
          'Revisa el «Puntaje promedio» que se calcula abajo.',
        ],
      },
      {
        titulo: 'Decidir el ingreso',
        pasos: [
          'Lee el aviso en amarillo, si aparece, para saber qué falta para aprobar.',
          'Haz clic en «Aprobar», «Pedir más información» o «Rechazar».',
          'Revisa que el estado del expediente cambie.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué necesita un fabricante para ser aprobado?',
        respuesta: 'Todos sus documentos obligatorios verificados (al menos 4), los cuatro criterios evaluados y un puntaje promedio de 3,0 o más. Estos mínimos se ajustan en Configuración, «Reglas de operación».',
      },
      {
        pregunta: '¿Cuáles son los criterios de evaluación?',
        respuesta: 'Capacidad productiva, Calidad de acabados, Cumplimiento legal y laboral, y Referencias del mercado. Cada uno se califica de 1 a 5.',
      },
      {
        pregunta: '¿Qué hace «Pedir más información»?',
        respuesta: 'Deja al fabricante en «En revisión» y le avisa que complete sus documentos en «Mi verificación». Puede ingresar a la plataforma, pero no publicar.',
      },
      {
        pregunta: '¿Se puede revertir un rechazo?',
        respuesta: 'Sí. Con un fabricante rechazado aparece «Pedir más información», que lo devuelve a «En revisión» para evaluarlo otra vez.',
      },
      {
        pregunta: 'El fabricante subió un documento nuevo, ¿por qué figura como pendiente?',
        respuesta: 'Cada archivo que la empresa adjunta o reemplaza entra como pendiente. Ábrelo y vuelve a activar el interruptor para verificarlo.',
      },
    ],
  },

  compradores: {
    proposito: 'Aquí ves a los compradores registrados, revisas sus documentos, apruebas su ingreso, cambias su plan y suspendes o reactivas su cuenta.',
    tareas: [
      {
        titulo: 'Ver la plataforma como un comprador',
        pasos: [
          'Pulsa «Ver como» en la fila del comprador activo (solo administrador).',
          'Pulsa «Ver» en la fila de la persona. Se abre su inicio, con una franja dorada arriba.',
          'Revisa sus pantallas. Es solo de consulta: no se guardan cambios ni se abre su chat.',
          'Pulsa «Volver a mi cuenta» para terminar. Queda registrado en la bitácora.',
        ],
      },
      {
        titulo: 'Aprobar a un comprador nuevo',
        pasos: [
          'Ubica al comprador con estado «Pendiente».',
          'Haz clic en «Documentos», revisa los datos del representante y abre cada archivo con el ícono del ojo.',
          'Activa el interruptor de los documentos que verificaste y cierra la ventana.',
          'Haz clic en «Aprobar» y confirma.',
        ],
      },
      {
        titulo: 'Reemplazar un documento que llegó mal',
        pasos: [
          'Pide el documento corregido al comprador: mientras está pendiente no puede ingresar.',
          'Haz clic en «Documentos» y pulsa «Reemplazar» en ese documento.',
          'Revisa el archivo nuevo y activa su interruptor.',
        ],
      },
      {
        titulo: 'Cambiar el plan de un comprador',
        pasos: [
          'Ubica al comprador en la tabla.',
          'En la columna «Plan», pulsa «Cambiar». Lo ves si tu nivel en Membresías es «Aprobar».',
          'Elige el plan, hasta cuándo rige y el motivo. No genera un cobro.',
          'Espera el aviso «Plan actualizado».',
        ],
      },
      {
        titulo: 'Suspender o reactivar a un comprador',
        pasos: [
          'Haz clic en «Suspender» o «Reactivar» en la fila del comprador.',
          'Confirma la acción en la ventana.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué pasa cuando apruebo a un comprador?',
        respuesta: 'Su cuenta queda «Activo», recibe un aviso y un correo para crear su contraseña; ese enlace vale 72 horas. Desde ese momento puede cotizar en el catálogo.',
      },
      {
        pregunta: '¿Puede ingresar un comprador pendiente?',
        respuesta: 'No. Solo los compradores en estado «Activo» pueden ingresar a la plataforma.',
      },
      {
        pregunta: '¿Qué pasa si suspendo a un comprador?',
        respuesta: 'Sus usuarios no pueden ingresar y se cierran sus sesiones. Recibe un aviso para comunicarse con JCB. Al reactivarlo vuelve a «Activo».',
      },
      {
        pregunta: '¿Es obligatorio verificar los documentos antes de aprobar?',
        respuesta: 'Sí. No se aprueba hasta verificar el registro mercantil y RIF, el documento del representante y la carta de responsabilidad. A quien se registró antes de que se pidiera un documento no se le exige.',
      },
    ],
  },

  membresias: {
    proposito: 'Aquí verificas los pagos de membresía que registran las empresas, defines el precio y los límites de cada plan, creas cupones de descuento y registras el tipo de cambio para los pagos en soles.',
    tareas: [
      {
        titulo: 'Aprobar un pago de membresía',
        pasos: [
          'En la pestaña «Cobros», pulsa la tarjeta «Por verificar».',
          'Pulsa «Voucher» para ver el comprobante y confirma que el dinero llegó a la cuenta de JCB.',
          'Pulsa «Aprobar» y luego «Aprobar y aplicar el plan».',
          'La empresa recibe el aviso con la fecha hasta la que rige su plan.',
        ],
      },
      {
        titulo: 'Rechazar un pago',
        pasos: ['Pulsa «Rechazar» en la fila del cobro.', 'Escribe el motivo: la empresa lo verá en su historial.', 'Pulsa «Rechazar».'],
      },
      {
        titulo: 'Enviar un enlace de pago',
        pasos: [
          'Pulsa «Enlace de pago».',
          'Elige la empresa, el plan y los meses.',
          'Pulsa «Generar enlace» y cópialo.',
          'Envíalo a la empresa. Quien lo abra ve el monto y sube el voucher sin ingresar a la plataforma.',
          'El pago aparece en «Cobros» para que lo verifiques.',
        ],
      },
      {
        titulo: 'Crear un cupón',
        pasos: [
          'En la pestaña «Cupones», pulsa «Nuevo cupón».',
          'Escribe el código, el descuento y la descripción.',
          'Si quieres, indica la vigencia, los usos máximos y a quién aplica.',
          'Marca «Todos los cobros» si la misma empresa lo puede usar en cada pago.',
          'Pulsa «Guardar».',
        ],
      },
      {
        titulo: 'Registrar el tipo de cambio',
        pasos: ['En la pestaña «Tipo de cambio», revisa la fecha.', 'Escribe cuántos soles vale 1 US$.', 'Pulsa «Registrar».'],
      },
      {
        titulo: 'Editar un plan',
        pasos: [
          'En la pestaña «Planes», haz clic en el ícono del lápiz junto al plan.',
          'Cambia el precio mensual, los límites o la descripción.',
          'Indica si el precio ingresado incluye impuesto o no.',
          'Haz clic en «Guardar».',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Quién puede aprobar un pago?',
        respuesta: 'Quien tiene el nivel «Aprobar» en Membresías. Al inicio son Administración, Gerencia y Finanzas; se cambia en Equipo y permisos.',
      },
      {
        pregunta: '¿Cuánto dura un enlace de pago?',
        respuesta: 'Los días definidos en Configuración, en «Reglas de operación». Sirve para un solo pago y generar otro para la misma empresa anula el anterior.',
      },
      {
        pregunta: '¿Desde cuándo rige el plan aprobado?',
        respuesta: 'Si la empresa renueva el mismo plan, se suma desde la fecha en que vencía. Si paga otro plan, rige desde el día en que lo apruebas.',
      },
      {
        pregunta: '¿Qué pasa cuando vence un plan pagado?',
        respuesta: 'La empresa recibe avisos 7 días y 1 día antes. Al vencer, vuelve al plan gratis sin perder sus datos. Si tenía un premio de referidos vigente, el premio sigue y al terminar vuelve al plan gratis.',
      },
      {
        pregunta: '¿Cómo funciona un cupón?',
        respuesta: 'Descuenta un porcentaje del total del pago. Cada empresa lo usa una vez, salvo que marque «Todos los cobros». «Usos máximos» cuenta empresas distintas. Un pago rechazado o anulado libera el uso.',
      },
      {
        pregunta: '¿Por qué no puedo eliminar un cupón?',
        respuesta: 'Porque ya se usó en algún pago. Desactívalo: deja de aceptarse y el historial queda intacto.',
      },
      {
        pregunta: '¿Cómo se calcula un pago en soles?',
        respuesta: 'Con el último tipo de cambio registrado. El cobro guarda el tipo de cambio y el monto en soles. Si no registraste ninguno, las empresas solo pueden pagar en dólares.',
      },
      {
        pregunta: '¿Dónde asigno un plan sin cobro?',
        respuesta: 'En la columna «Plan» de las pantallas Fabricantes o Compradores. Ese plan no tiene fecha de vencimiento.',
      },
      {
        pregunta: '¿Para qué sirve el nivel de recomendación?',
        respuesta: 'Va de 1 a 3 y pesa en el orden de los productos recomendados a los compradores. Un nivel más alto da más visibilidad a los productos del fabricante.',
      },
    ],
  },

  publicidad: {
    proposito: 'Aquí apruebas los espacios de publicidad que contratan los fabricantes, fijas el precio por día y los cupos de cada espacio, y decides el orden en que se muestran.',
    tareas: [
      {
        titulo: 'Aprobar una contratación',
        pasos: [
          'Pulsa la tarjeta «Por aprobar».',
          'Pulsa «Voucher» y confirma que el pago llegó.',
          'Pulsa «Aprobar». Si la fecha de inicio ya pasó, empieza hoy con los mismos días.',
        ],
      },
      {
        titulo: 'Cambiar el precio o los cupos de un espacio',
        pasos: ['Pulsa el lápiz en la tarjeta del espacio.', 'Cambia el precio por día, los cupos o la descripción.', 'Pulsa «Guardar».'],
      },
      {
        titulo: 'Fijar el orden de exposición',
        pasos: ['En una contratación activa o programada, pulsa el valor de la columna «Orden».', 'Escribe 1 para que se muestre primero, o déjalo vacío para que rote.', 'Pulsa «Guardar».'],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Dónde ve el comprador la publicidad?',
        respuesta: 'Banner del catálogo: arriba del catálogo, hasta 3 marcas. Destacado por categoría: arriba, cuando el comprador filtra esa categoría. Primeros resultados: los productos de la marca van primero cuando el comprador busca un texto. Siempre con la etiqueta «Publicidad».',
      },
      {
        pregunta: '¿Cambia la publicidad «Recomendados para mí»?',
        respuesta: 'No. Las recomendaciones se calculan igual que siempre; la publicidad va aparte y rotulada.',
      },
      {
        pregunta: '¿Qué pasa si un espacio está lleno?',
        respuesta: 'El fabricante no puede pedirlo en esas fechas, y no se puede aprobar una contratación que lo supere. Recházala o espera a que termine otra.',
      },
      {
        pregunta: '¿Cuándo vence?',
        respuesta: 'Sola, al terminar sus días. El fabricante recibe un aviso cuando empieza y cuando termina.',
      },
    ],
  },

  catalogo_moderacion: {
    proposito: 'Aquí revisas los productos y videos que suben los fabricantes y decides si se publican en el catálogo para los compradores.',
    tareas: [
      {
        titulo: 'Publicar un producto',
        pasos: [
          'Busca el producto en «Pendientes de moderación».',
          'Haz clic en su nombre para abrir la ficha y revisar fotos, video y datos.',
          'Haz clic en «Publicar».',
        ],
      },
      {
        titulo: 'Rechazar un producto',
        pasos: [
          'Haz clic en «Rechazar» junto al producto.',
          'Escribe el motivo, que verá el fabricante.',
          'Haz clic en «Rechazar» para confirmar.',
        ],
      },
      {
        titulo: 'Consultar cualquier producto',
        pasos: [
          'Baja hasta «Todos los productos».',
          'Revisa su estado, precio, pedido mínimo (MOQ) y duración del video.',
          'Haz clic en el producto para ver su ficha completa.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué productos llegan a moderación?',
        respuesta: 'Los productos nuevos, los rechazados que el fabricante vuelve a editar y los publicados a los que cambia fotos o video.',
      },
      {
        pregunta: 'Si el fabricante cambia el precio, ¿vuelve a revisión?',
        respuesta: 'No. Los cambios de precio, pedido mínimo u otros datos de un producto publicado se aplican de inmediato. Solo los cambios de fotos o video lo devuelven a revisión.',
      },
      {
        pregunta: '¿El fabricante se entera de mi decisión?',
        respuesta: 'Sí. Recibe un aviso de que su producto fue publicado o rechazado, con el motivo si lo escribiste.',
      },
      {
        pregunta: '¿Puedo despublicar un producto ya publicado?',
        respuesta: 'Desde esta pantalla no. Solo se moderan productos en revisión. El fabricante puede pausar sus productos desde «Mis productos».',
      },
    ],
  },

  recomendaciones: {
    proposito: 'Aquí ajustas los pesos con los que se ordenan los productos recomendados a cada comprador y ves cómo queda la lista para un comprador en particular.',
    tareas: [
      {
        titulo: 'Elegir qué se recomienda primero',
        pasos: [
          'En «Simple», elige una opción, por ejemplo «Mejor calificados».',
          'Haz clic en «Guardar».',
        ],
      },
      {
        titulo: 'Ajustar los pesos del algoritmo',
        pasos: [
          'Pulsa «Avanzada», arriba a la derecha.',
          'Mueve la barra de cada factor en «Pesos del algoritmo».',
          'Haz clic en «Guardar».',
        ],
      },
      {
        titulo: 'Ver la vista previa para un comprador',
        pasos: [
          'En «Vista previa para», elige un comprador de la lista.',
          'Revisa los productos ordenados y su puntaje.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué factores usa la recomendación?',
        respuesta: 'Afinidad con las categorías que el comprador ya cotizó, nivel de recomendación del plan del fabricante, calificación del fabricante y novedad del producto.',
      },
      {
        pregunta: '¿Los pesos tienen que sumar 100?',
        respuesta: 'No. Cada peso cuenta en proporción a la suma de todos. Lo que importa es cuánto pesa uno frente a los demás.',
      },
      {
        pregunta: '¿Por qué la vista previa no cambia al mover las barras?',
        respuesta: 'La vista previa usa los pesos guardados. Haz clic en «Guardar» para verla con los nuevos valores.',
      },
      {
        pregunta: '¿Por qué no aparece un comprador en la lista?',
        respuesta: 'Solo se listan los compradores en estado «Activo».',
      },
    ],
  },

  referidos: {
    proposito: 'Aquí sigues a las empresas recomendadas por la red, las calificas para que quien recomendó gane puntos y configuras los puntos y premios del programa.',
    tareas: [
      {
        titulo: 'Avanzar un referido',
        pasos: [
          'Abre la pestaña «Referidos».',
          'Ubica la empresa recomendada y revisa su avance.',
          'Haz clic en el siguiente paso: «Marcar registrado», «Evaluar» o «Calificar».',
        ],
      },
      {
        titulo: 'Rechazar un referido',
        pasos: [
          'En la pestaña «Referidos», ubica la empresa.',
          'Haz clic en «Rechazar».',
        ],
      },
      {
        titulo: 'Cambiar los puntos y premios',
        pasos: [
          'Abre la pestaña «Configuración».',
          'Ajusta los puntos por comprador y por fabricante. El vencimiento en meses y los premios están en «Avanzada».',
          'Cambia los puntos que cuesta cada premio.',
          'Haz clic en «Guardar configuración».',
        ],
      },
      {
        titulo: 'Revisar premios y ranking',
        pasos: [
          'Abre «Premios canjeados» para ver qué premio tomó cada empresa y hasta cuándo rige.',
          'Abre «Ranking» para ver las empresas con más puntos y su nivel.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Cuándo gana puntos la empresa que recomendó?',
        respuesta: 'Cuando marcas el referido como «Calificado». Recibe 100 puntos por un comprador y 150 por un fabricante, según la configuración vigente.',
      },
      {
        pregunta: '¿Los puntos vencen?',
        respuesta: 'Sí. Vencen pasado el plazo de «Vencimiento de puntos (meses)», que por defecto es 12 meses.',
      },
      {
        pregunta: '¿Cómo llega un referido a «Registrado» sin que lo marque?',
        respuesta: 'Si la empresa nueva se registra con el código de quien la recomendó, el referido pasa solo a «Registrado».',
      },
      {
        pregunta: '¿Quién canjea los premios?',
        respuesta: 'Cada empresa los canjea en «Recomienda y gana». Aquí solo ves los canjes. Un premio de plan superior vuelve al plan anterior cuando vence.',
      },
      {
        pregunta: '¿Se puede deshacer un «Calificado» o un «Rechazado»?',
        respuesta: 'No. Son estados finales y ya no muestran acciones.',
      },
    ],
  },

  bitacora: {
    proposito: 'Aquí consultas el registro de las acciones importantes hechas en la plataforma: quién hizo qué, cuándo y en qué módulo. Nadie puede editarlo ni borrarlo.',
    tareas: [
      {
        titulo: 'Buscar un evento',
        pasos: [
          'Escribe en «Filtrar eventos…» un nombre, una acción o un módulo.',
          'Revisa los resultados, ordenados del más reciente al más antiguo.',
          'Usa la paginación de abajo para ver eventos anteriores.',
        ],
      },
      {
        titulo: 'Ver los eventos más recientes',
        pasos: [
          'Borra el texto del filtro.',
          'Haz clic en el botón de actualizar.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué puedo buscar en el filtro?',
        respuesta: 'Texto de la acción, nombre del usuario o nombre del módulo. Por ejemplo, el nombre de una empresa o «Membresías».',
      },
      {
        pregunta: '¿Se puede corregir o borrar un evento?',
        respuesta: 'No. La bitácora es inmutable: solo se agregan eventos.',
      },
      {
        pregunta: '¿Qué acciones quedan registradas?',
        respuesta: 'Las relevantes: cambios de estado de empresas, órdenes y productos, cambios de plan, permisos, configuración, restauraciones de la papelera, comunicados y similares.',
      },
    ],
  },

  reportes: {
    proposito: 'Aquí ves los indicadores de la operación (volumen, ingreso estimado de JCB, conversión y reclamos) y los de la Fase 2 (cumplimiento de plazos, consolidados, cobros, publicidad y asistente), y exportas el detalle y los indicadores a Excel.',
    tareas: [
      {
        titulo: 'Filtrar por fechas',
        pasos: [
          'Elige una fecha en «Desde».',
          'Elige una fecha en «Hasta».',
          'Haz clic en «Quitar filtro» para volver a ver todo.',
        ],
      },
      {
        titulo: 'Exportar el detalle de órdenes',
        pasos: [
          'Aplica el rango de fechas que necesites.',
          'Haz clic en «Exportar».',
          'Abre el archivo de Excel descargado.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué fecha usa el filtro?',
        respuesta: 'La fecha de creación de las órdenes y de las cotizaciones.',
      },
      {
        pregunta: '¿Las órdenes canceladas cuentan en el volumen?',
        respuesta: 'No. El volumen, el ingreso de JCB y la modalidad usan solo órdenes vigentes. Las canceladas del periodo se cuentan aparte, debajo de «Reclamos en curso».',
      },
      {
        pregunta: '¿Cómo se calcula la conversión?',
        respuesta: 'Es el porcentaje de cotizaciones del periodo que el comprador aceptó.',
      },
      {
        pregunta: '¿Por qué «Fabricantes por plan» no cambia con el filtro?',
        respuesta: 'Ese gráfico y el top de calificaciones muestran la situación actual de los fabricantes aprobados, sin importar las fechas.',
      },
      {
        pregunta: '¿Cómo se calcula el cumplimiento de plazos?',
        respuesta: 'Son las órdenes entregadas hasta su fecha comprometida (creación de la orden + plazo en días de la cotización) sobre todas las entregadas.',
      },
      {
        pregunta: '¿Qué fecha usan los cobros y las consultas del asistente?',
        respuesta: 'Los cobros, la fecha en que se aprobaron; las consultas, la fecha en que se hicieron. «Consolidados en curso» y «Publicidad activa» muestran la situación de hoy.',
      },
      {
        pregunta: '¿Qué trae el Excel?',
        respuesta: 'Dos hojas: «Órdenes», con el detalle de cada orden, e «Indicadores», con todos los indicadores del periodo.',
      },
      {
        pregunta: '¿Por qué «Exportar» está desactivado?',
        respuesta: 'Porque no hay órdenes en el rango elegido.',
      },
    ],
  },

  equipo: {
    proposito: 'Aquí administras a los usuarios internos de JCB, les asignas un rol y defines en la matriz qué módulos ve cada rol y con qué nivel.',
    tareas: [
      {
        titulo: 'Ver la plataforma como otro usuario',
        pasos: [
          'Pulsa tu nombre, arriba a la derecha, y elige «Ver como otro usuario» (solo administrador).',
          'Pulsa «Ver» en la fila de la persona. Se abre su inicio, con una franja dorada arriba.',
          'Revisa sus pantallas. Es solo de consulta: no se guardan cambios ni se abre su chat.',
          'Pulsa «Volver a mi cuenta» para terminar. Queda registrado en la bitácora.',
        ],
      },
      {
        titulo: 'Agregar un usuario',
        pasos: [
          'Haz clic en «Agregar usuario».',
          'Escribe el nombre y el correo.',
          'Elige el rol.',
          'Haz clic en «Agregar».',
        ],
      },
      {
        titulo: 'Cambiar el rol de un usuario',
        pasos: [
          'Ubica al usuario en la tabla.',
          'En la columna «Rol», elige el nuevo rol.',
        ],
      },
      {
        titulo: 'Desactivar o reactivar a un usuario',
        pasos: [
          'Haz clic en «Desactivar» o «Activar» en la fila del usuario.',
          'Confirma la acción.',
        ],
      },
      {
        titulo: 'Cambiar los permisos de un rol',
        pasos: [
          'Baja hasta «Matriz de permisos».',
          'Ubica la fila del módulo y la columna del rol.',
          'Elige «Ver», «Editar», «Aprobar» o «—» para quitar el acceso.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué diferencia hay entre Ver, Editar y Aprobar?',
        respuesta: 'Ver solo permite consultar. Editar permite registrar y modificar. Aprobar incluye lo anterior y además autoriza decisiones de dinero, como reembolsos y cancelaciones.',
      },
      {
        pregunta: '¿Cómo ingresa un usuario nuevo?',
        respuesta: 'Recibe un correo para crear su contraseña. Al ingresar configura la verificación en dos pasos. Si no le llegó, usa «Reenviar acceso».',
      },
      {
        pregunta: '¿Cuándo se aplican los cambios de permisos?',
        respuesta: 'En el próximo ingreso del usuario o cuando se recarga su menú.',
      },
      {
        pregunta: '¿Por qué no puedo cambiar los permisos del Administrador?',
        respuesta: 'El Administrador siempre tiene nivel Aprobar en todo. Además, debe quedar al menos un Administrador activo.',
      },
      {
        pregunta: '¿Por qué no puedo cambiar mi propio rol?',
        respuesta: 'Nadie puede cambiar su propio rol ni desactivarse. Pídeselo a otro administrador.',
      },
    ],
  },

  configuracion: {
    proposito: 'Aquí ajustas los parámetros que usa la plataforma: comisiones e impuesto, filtro del chat, costeo, precios por volumen, reglas de operación, plazos de reclamos, feriados, puntos de control de la inspección y tramos de exportación.',
    tareas: [
      {
        titulo: 'Elegir la vista simple o avanzada',
        pasos: [
          'Arriba a la derecha, pulsa «Simple» para ver los parámetros de uso frecuente y los feriados.',
          'Pulsa «Avanzada» para ver todos, con los valores que admiten y quién los cambió por última vez, y además impuestos, inspección y tramos.',
        ],
      },
      {
        titulo: 'Cambiar el logo y los colores para todos',
        pasos: [
          'Si eres administrador, pulsa el botón «Diseño», en una esquina de la pantalla.',
          'En «Simple» eliges el logo y una combinación. En «Avanzada» cambias cada color, las esquinas y el tamaño de letra.',
          'Revisa la vista previa: mientras tanto solo la ves tú.',
          'Pulsa «Publicar para todos», o «Descartar» para dejarlo como estaba.',
        ],
      },
      {
        titulo: 'Cambiar un parámetro',
        pasos: [
          'Ubica el grupo del parámetro, por ejemplo «Modelo comercial».',
          'Si no ves un parámetro, elige «Avanzada» arriba a la derecha.',
          'Cambia el valor.',
          'Haz clic en «Guardar cambios».',
        ],
      },
      {
        titulo: 'Cambiar los plazos de reclamos y devoluciones',
        pasos: [
          'Ubica el grupo «Plazos de reclamos, devoluciones y cancelaciones».',
          'Escribe los días hábiles de cada tipo de caso.',
          'Haz clic en «Guardar cambios».',
        ],
      },
      {
        titulo: 'Agregar un feriado',
        pasos: [
          'En «Feriados», usa las flechas para elegir el año.',
          'Elige la fecha y escribe la descripción.',
          'Haz clic en «Agregar».',
        ],
      },
      {
        titulo: 'Quitar un feriado',
        pasos: [
          'Ubica el feriado en la lista.',
          'Haz clic en el ícono de la papelera.',
        ],
      },
      {
        titulo: 'Definir los impuestos de Perú y Venezuela',
        pasos: [
          'Elige «Avanzada» y ubica la tarjeta «Impuestos de Perú y Venezuela».',
          'Pulsa el lápiz del impuesto o «Agregar».',
          'Escribe la tasa que confirmó el contador o el agente de aduana y sobre qué se calcula.',
          'Activa el interruptor para que el comprador vea el estimado y pulsa «Guardar».',
        ],
      },
      {
        titulo: 'Configurar los puntos de control de la inspección',
        pasos: [
          'Elige «Avanzada» y ubica la tarjeta «Puntos de control de la inspección».',
          'Para agregar uno, escribe el nombre y qué se revisa, y haz clic en «Agregar».',
          'Con las flechas cambias el orden en que aparecen al inspeccionar.',
          'Con el interruptor lo activas o desactivas.',
        ],
      },
      {
        titulo: 'Configurar los tramos de exportación',
        pasos: [
          'Elige «Avanzada», ubica la tarjeta «Tramos de exportación por vía» y elige la vía.',
          'Para agregar uno, escribe su nombre y haz clic en «Agregar».',
          'Con las flechas cambias el orden y con el interruptor lo activas o desactivas.',
          '«Entregado al comprador» es siempre el último y no se cambia.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Quién ve el diseño que publico?',
        respuesta: 'Todos los que usan la web, también la página de ingreso. Quien ya tenía la web abierta lo ve en unos minutos. La app, los correos y los PDF conservan el diseño de JCB.',
      },
      {
        pregunta: 'Si cambio la comisión, ¿afecta a las órdenes ya creadas?',
        respuesta: 'No. La comisión y el margen se congelan en cada orden al aceptar la cotización. El cambio aplica a las órdenes nuevas.',
      },
      {
        pregunta: '¿Los impuestos cambian lo que paga el comprador?',
        respuesta: 'No. Son un estimado informativo que aparece al aceptar la cotización y en la pestaña «Pagos» de la orden. El fabricante no lo ve.',
      },
      {
        pregunta: '¿Cómo se cuentan los plazos de reclamos?',
        respuesta: 'En días hábiles, de lunes a viernes y sin los feriados registrados. El plazo de cada caso se fija al crearlo, así que un cambio no mueve los casos abiertos.',
      },
      {
        pregunta: '¿Hay que cargar los feriados cada año?',
        respuesta: 'Ya están los feriados nacionales de Perú de 2026 y 2027. Revisa cada año los que fije el Gobierno y agrega los que falten.',
      },
      {
        pregunta: '¿Dónde cambio la duración máxima de los videos?',
        respuesta: 'En Membresías, editando cada plan de fabricante. Aquí solo se muestra como referencia.',
      },
      {
        pregunta: '¿Qué hace «Filtrar datos de contacto»?',
        respuesta: 'Retiene los mensajes del chat que tienen teléfonos, correos, redes o enlaces y los envía a revisión antes de publicarlos.',
      },
      {
        pregunta: '¿Por qué no puedo borrar un punto de control?',
        respuesta: 'Para no perder la historia: se desactiva y deja de pedirse en las inspecciones nuevas. Las inspecciones ya hechas guardan el nombre que tenía. Debe quedar al menos uno activo.',
      },
    ],
  },

  papelera: {
    proposito: 'Aquí ves los registros borrados y los restauras si fue un error. Solo ves las secciones de los módulos a los que tienes acceso.',
    tareas: [
      {
        titulo: 'Restaurar un registro',
        pasos: [
          'Elige la pestaña del tipo de registro, por ejemplo «Productos».',
          'Escribe en «Buscar…» para encontrarlo.',
          'Haz clic en «Restaurar».',
        ],
      },
      {
        titulo: 'Restaurar una foto o variante de un producto borrado',
        pasos: [
          'Abre la pestaña «Productos» y restaura primero el producto.',
          'Abre la pestaña «Fotos de productos» o «Variantes de productos».',
          'Haz clic en «Restaurar» en el registro que necesitas.',
        ],
      },
      {
        titulo: 'Recuperar una cuenta que la empresa eliminó',
        pasos: [
          'Abre la pestaña «Compradores» o «Fabricantes».',
          'Busca la razón social y haz clic en «Restaurar».',
          'La empresa vuelve con sus usuarios y documentos, y puede ingresar de nuevo con su contraseña.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Qué tipos de registros llegan a la papelera?',
        respuesta: 'Compradores y fabricantes que eliminaron su cuenta, usuarios, productos, fotos y variantes de productos, documentos de empresas y feriados.',
      },
      {
        pregunta: '¿Por qué no se restaura un registro?',
        respuesta: 'Puede faltar restaurar primero el registro principal (por ejemplo, la empresa de un usuario), o ya existir uno vigente igual: el mismo feriado, la misma variante, el mismo tipo de documento o el máximo de fotos del producto.',
      },
      {
        pregunta: '¿Se puede borrar algo de forma definitiva desde aquí?',
        respuesta: 'No. Esta pantalla solo permite consultar y restaurar.',
      },
      {
        pregunta: '¿Por qué no veo algunas pestañas?',
        respuesta: 'Cada sección depende de un módulo. Por ejemplo, «Usuarios» requiere acceso a Equipo y permisos.',
      },
    ],
  },

  comunicados: {
    proposito: 'Aquí envías avisos a los compradores, a los fabricantes o a toda la red, y consultas el historial de comunicados enviados.',
    tareas: [
      {
        titulo: 'Enviar un comunicado',
        pasos: [
          'En «Audiencia», elige «Todos», «Compradores» o «Fabricantes».',
          'Escribe el título y el mensaje.',
          'Haz clic en «Enviar comunicado».',
          'Revisa el resumen y haz clic en «Enviar».',
        ],
      },
      {
        titulo: 'Revisar comunicados anteriores',
        pasos: [
          'Revisa la tarjeta «Historial».',
          'Mira la fecha, la audiencia, el número de cuentas y quién lo envió.',
        ],
      },
    ],
    preguntas: [
      {
        pregunta: '¿Quiénes reciben el comunicado?',
        respuesta: 'Solo las cuentas activas: compradores en estado «Activo» y fabricantes «Aprobado», según la audiencia elegida.',
      },
      {
        pregunta: '¿Cómo les llega?',
        respuesta: 'Como aviso en la campana y por correo, según las preferencias de notificación de cada usuario. El aviso muestra hasta 500 caracteres.',
      },
      {
        pregunta: '¿Puedo retirar o editar un comunicado enviado?',
        respuesta: 'No. Una vez enviado no se puede retirar. Revisa bien el texto antes de confirmar.',
      },
      {
        pregunta: '¿Qué largo pueden tener el título y el mensaje?',
        respuesta: 'El título, hasta 160 caracteres, y el mensaje, hasta 2000.',
      },
    ],
  },

  asistente: {
    proposito: 'Aquí mantienes la base de respuestas del asistente de ayuda y revisas lo que preguntan las empresas, para mejorar las respuestas.',
    tareas: [
      { titulo: 'Agregar una respuesta', pasos: ['Pulsa «Nueva respuesta».', 'Escribe la pregunta, las palabras clave y la respuesta.', 'Elige a quién aplica y pulsa «Guardar».'] },
      { titulo: 'Probar el asistente', pasos: ['En «Probar el asistente», escribe una pregunta.', 'Elige si preguntas como comprador o fabricante.', 'Pulsa «Probar» y revisa qué respuesta daría.'] },
      { titulo: 'Mejorar con las consultas', pasos: ['Ve a la pestaña «Consultas».', 'Pulsa «Sin respuesta» o «No sirvieron».', 'Agrega palabras clave o una respuesta nueva para esas preguntas.'] },
    ],
    preguntas: [
      { pregunta: '¿Cómo elige la respuesta?', respuesta: 'Compara las palabras de la pregunta con las palabras clave, sin tildes ni mayúsculas, y elige la respuesta con más coincidencias. Las palabras que aparecen en pocas respuestas pesan más.' },
      { pregunta: '¿Qué son {videos} y {horas_reclamo}?', respuesta: 'Datos que se completan solos: los límites de video de cada plan de fabricante y las horas para reclamar que están en Configuración.' },
      { pregunta: '¿Qué pasa cuando alguien pulsa «Hablar con un asesor»?', respuesta: 'Se abre un ticket de soporte con su pregunta. Lo respondes en «Ayuda y soporte», como cualquier ticket.' },
      { pregunta: '¿Usa inteligencia artificial?', respuesta: 'No. Busca por palabras clave en esta base, sin servicios externos ni costo por consulta.' },
    ],
  },

  whatsapp: {
    proposito: 'Aquí configuras los avisos por WhatsApp: una plantilla por evento, el mensaje de prueba y el historial de envíos.',
    tareas: [
      { titulo: 'Editar una plantilla', pasos: ['Pulsa el lápiz del evento.', 'Escribe el nombre de la plantilla aprobada en Meta, el idioma y el texto.', 'Revisa la vista previa, activa la plantilla y pulsa «Guardar».'] },
      { titulo: 'Enviar un mensaje de prueba', pasos: ['En «Enviar mensaje de prueba», elige el evento.', 'Escribe el número con el código de país.', 'Pulsa «Enviar prueba» y revisa el historial.'] },
    ],
    preguntas: [
      { pregunta: '¿A quién le llega un WhatsApp?', respuesta: 'Solo a quien registró su número, aceptó recibir mensajes y activó ese aviso en la columna WhatsApp de sus notificaciones. Además, la plantilla del evento debe estar activa.' },
      { pregunta: '¿Qué es el modo prueba?', respuesta: 'Mientras JCB no tenga la cuenta de Meta Business, los mensajes se registran como «Simulado» y no se envían. Al configurar la cuenta en el servidor se envían de verdad.' },
      { pregunta: '¿Puedo cambiar el texto libremente?', respuesta: 'En modo prueba, sí. Con Meta, cada texto nuevo debe aprobarlo Meta antes de usarse, y el nombre debe ser el de la plantilla aprobada.' },
      { pregunta: '¿Qué significan {nombre} y {aviso}?', respuesta: '{nombre} es el nombre del usuario y {aviso} el mismo texto del aviso de la campana.' },
    ],
  },
}
