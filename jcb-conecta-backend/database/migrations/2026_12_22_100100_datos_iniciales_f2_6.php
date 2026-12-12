<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * F2-6 Atención y comunicación (datos). Repetible.
 *  - Base de conocimiento (D-15): solo si está vacía; después la edita JCB en «Asistente de ayuda».
 *  - Plantillas de WhatsApp por evento (D-19): solo las que falten.
 *  - Módulos «Asistente de ayuda» y «WhatsApp Business» (JCB) con sus permisos.
 */
return new class extends Migration
{
    /** [pregunta, palabras clave, respuesta, aplica a] */
    private const CONOCIMIENTO = [
        ['¿Cómo funciona el anticipo?', 'anticipo adelanto abono pago comprobante voucher',
            'Registras el anticipo en «Mis anticipos» con su comprobante. JCB lo verifica y lo vincula a una sola orden. Con el anticipo confirmado se inicia la producción.', 'comprador'],
        ['¿Puedo contactar al fabricante por fuera de la plataforma?', 'contactar contacto telefono correo directo fuera whatsapp fabricante',
            'No durante la operación. El chat protegido retiene teléfonos, correos y enlaces para proteger a ambas partes.', 'ambos'],
        ['¿Qué es la modalidad A y B?', 'modalidad intermediacion trading comision margen',
            'A: JCB intermedia y cobra una comisión. B: JCB compra al fabricante y revende, con un margen. Se elige al aceptar la cotización y no puede cambiarse.', 'ambos'],
        ['¿Cómo sé qué pasa con mi pedido?', 'pedido orden estado hitos avance produccion seguimiento',
            'Cada orden muestra seis hitos TRADE PROTECT con fechas y evidencias, y recibes un aviso en cada avance.', 'ambos'],
        ['¿Qué hago si hay un problema con la mercadería?', 'reclamo problema devolucion defecto calidad faltante',
            'Abre un reclamo desde la orden o en «Reclamos y devoluciones» dentro de las {horas_reclamo} horas de la entrega. Cada caso tiene un responsable y un plazo de respuesta en días hábiles.', 'ambos'],
        ['¿Puedo cancelar una orden?', 'cancelar cancelacion anular pedido orden',
            'Sí, antes del despacho: solicítalo en «Reclamos y devoluciones». Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo ya pagado al taller. Después del despacho corresponde una devolución.', 'ambos'],
        ['¿Cómo pago o renuevo mi plan?', 'membresia plan pagar renovar premium business pro vencimiento',
            'En «Mi membresía» eliges el plan, los meses, la moneda y un cupón si tienes. Transfieres a la cuenta de JCB y subes el voucher. JCB activa el plan al verificar el pago y te avisa antes de que venza.', 'ambos'],
        ['¿Tengo un cupón de descuento, dónde lo uso?', 'cupon descuento codigo promocion',
            'Al pagar tu plan en «Mi membresía», escribe el código en «Cupón» y pulsa «Aplicar». El descuento se aplica al total del pago.', 'ambos'],
        ['¿Dónde veo por dónde va mi mercadería?', 'envio tracking exportacion llegada transito despacho tramo consolidado',
            '«Seguimiento de exportación» muestra el tramo en que va cada orden, desde la preparación en Lima hasta la entrega.', 'comprador'],
        ['¿Cómo pido una cotización?', 'cotizacion cotizar precio solicitar presupuesto',
            'Abre el producto en el catálogo y pulsa «Solicitar cotización». El fabricante responde con su precio y plazo, y lo ves en «Mis cotizaciones».', 'comprador'],
        ['¿Cuánto puede durar el video de un producto?', 'video duracion minutos segundos',
            'La duración máxima depende de tu plan: {videos}.', 'fabricante'],
        ['¿Cómo destaco mi marca en el catálogo?', 'publicidad destacar anuncio banner posicionamiento visibilidad',
            'En «Mi publicidad» contratas el banner del catálogo, el destacado de una categoría o los primeros resultados de búsqueda, por 7, 15 o 30 días. JCB lo activa al verificar el pago.', 'fabricante'],
        ['¿Cuándo me paga JCB?', 'pago cobro saldo me pagan transferencia',
            '«Mis pagos y saldos» muestra lo que JCB te paga por cada orden, los ajustes y los comprobantes.', 'fabricante'],
        ['¿Puedo recibir los avisos por WhatsApp?', 'whatsapp mensajes avisos notificaciones celular',
            'Sí. En «Mi cuenta y seguridad», pestaña Notificaciones, registra tu número de WhatsApp, acepta recibir mensajes y elige qué avisos te llegan.', 'ambos'],
    ];

    /** Eventos con WhatsApp activo al inicio (prototipo: cotización, anticipo y hitos). */
    private const ACTIVOS = ['cotizacion_respondida', 'anticipo_confirmado', 'avance_orden'];

    private const MODULOS = [
        ['clave' => 'asistente', 'nombre' => 'Asistente de ayuda', 'ruta' => '/asistente', 'icono' => 'Bot'],
        ['clave' => 'whatsapp', 'nombre' => 'WhatsApp Business', 'ruta' => '/whatsapp', 'icono' => 'MessageCircle'],
    ];

    /** [rol, módulo, sección, orden de sección, orden, nivel] */
    private const PERMISOS = [
        ['administrador', 'asistente', 'Plataforma', 2, 70, 'aprobar'], ['gerencia', 'asistente', 'Plataforma', 2, 70, 'aprobar'],
        ['comercial', 'asistente', 'Plataforma', 2, 70, 'editar'],
        ['administrador', 'whatsapp', 'Plataforma', 2, 75, 'aprobar'], ['gerencia', 'whatsapp', 'Plataforma', 2, 75, 'aprobar'],
        ['comercial', 'whatsapp', 'Plataforma', 2, 75, 'ver'],
    ];

    public function up(): void
    {
        $ahora = now();
        if (! DB::table('conocimiento')->exists()) {
            foreach (self::CONOCIMIENTO as $i => [$pregunta, $claves, $respuesta, $aplica]) {
                DB::table('conocimiento')->insert(['pregunta' => $pregunta, 'palabras_clave' => $claves, 'respuesta' => $respuesta,
                    'aplica_a' => $aplica, 'activo' => true, 'orden' => $i + 1, 'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }

        foreach (array_keys(config('notificaciones.eventos')) as $evento) {
            if (! DB::table('plantillas_whatsapp')->where('evento', $evento)->exists()) {
                DB::table('plantillas_whatsapp')->insert(['evento' => $evento, 'nombre_meta' => "jcb_{$evento}", 'idioma' => 'es',
                    'texto' => 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 'activo' => in_array($evento, self::ACTIVOS, true),
                    'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }

        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
        $roles = DB::table('roles')->pluck('id', 'clave');
        $modulos = DB::table('modulos')->pluck('id', 'clave');
        foreach (self::PERMISOS as [$rol, $modulo, $seccion, $ordenSeccion, $orden, $nivel]) {
            if (! isset($roles[$rol])) {
                continue;
            }
            $clave = ['rol_id' => $roles[$rol], 'modulo_id' => $modulos[$modulo]];
            if (! DB::table('rol_modulo')->where($clave)->exists()) {
                DB::table('rol_modulo')->insert($clave + ['seccion' => $seccion, 'orden_seccion' => $ordenSeccion, 'orden' => $orden,
                    'nivel' => $nivel, 'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }
        foreach (DB::table('roles')->pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
            cache()->forget("rol:{$id}:niveles");
        }
    }

    public function down(): void
    {
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        DB::table('plantillas_whatsapp')->delete();
        DB::table('conocimiento')->delete();
    }
};
