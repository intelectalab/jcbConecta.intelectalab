<?php

use App\Services\ConfiguracionService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * F2-1 Control interno y postventa (datos). Repetible.
 *  - P-47: niveles de los permisos existentes. Para no cambiar lo que hoy hace cada rol:
 *    Administrador y Gerencia quedan con Aprobar; quien hoy usa ADVANCE CONTROL queda con Aprobar en ese módulo
 *    (hoy ya reembolsa anticipos); el resto queda con Editar. Se ajusta en Equipo y permisos.
 *  - P-57: módulos de casos y paso de las incidencias de Fase 1 a casos de tipo Reclamo.
 *  - P-60: plazos de respuesta por tipo de caso (días hábiles) y feriados de Perú.
 */
return new class extends Migration
{
    private const GRUPO = 'Plazos de reclamos, devoluciones y cancelaciones';

    private const CONFIGURACION = [
        ['clave' => 'caso_plazo_reclamo', 'valor' => '5', 'tipo' => 'entero', 'etiqueta' => 'Reclamo (días hábiles)', 'descripcion' => 'Plazo para responder un reclamo.', 'minimo' => 1, 'maximo' => 60, 'orden' => 90],
        ['clave' => 'caso_plazo_devolucion', 'valor' => '7', 'tipo' => 'entero', 'etiqueta' => 'Devolución (días hábiles)', 'descripcion' => 'Plazo para responder una devolución.', 'minimo' => 1, 'maximo' => 60, 'orden' => 91],
        ['clave' => 'caso_plazo_cancelacion', 'valor' => '3', 'tipo' => 'entero', 'etiqueta' => 'Cancelación (días hábiles)', 'descripcion' => 'Plazo para responder una solicitud de cancelación.', 'minimo' => 1, 'maximo' => 60, 'orden' => 92],
    ];

    private const MODULOS = [
        ['clave' => 'casos', 'nombre' => 'Reclamos y casos', 'ruta' => '/casos', 'icono' => 'MessageSquareWarning'],
        ['clave' => 'mis_casos', 'nombre' => 'Reclamos y devoluciones', 'ruta' => '/mis-casos', 'icono' => 'MessageSquareWarning'],
    ];

    /** [rol, módulo, sección, orden de sección, orden, nivel] */
    private const PERMISOS = [
        ['administrador', 'casos', 'Operación', 1, 23, 'aprobar'], ['gerencia', 'casos', 'Operación', 1, 23, 'aprobar'],
        ['comercial', 'casos', 'Operación', 1, 23, 'editar'], ['finanzas', 'casos', 'Operación', 1, 23, 'editar'],
        ['compras', 'casos', 'Operación', 1, 23, 'ver'], ['almacen', 'casos', 'Operación', 1, 23, 'ver'],
        ['exportaciones', 'casos', 'Operación', 1, 23, 'ver'],
        ['comprador', 'mis_casos', 'Mis compras', 2, 16, 'editar'], ['fabricante', 'mis_casos', 'Mi taller', 1, 51, 'editar'],
    ];

    /** Feriados nacionales de Perú (Ley 31788 y anteriores). JCB los revisa y completa en Configuración. */
    private const FERIADOS = [
        ['2026-01-01', 'Año Nuevo'], ['2026-04-02', 'Jueves Santo'], ['2026-04-03', 'Viernes Santo'], ['2026-05-01', 'Día del Trabajo'],
        ['2026-06-07', 'Batalla de Arica y Día de la Bandera'], ['2026-06-29', 'San Pedro y San Pablo'], ['2026-07-23', 'Día de la Fuerza Aérea del Perú'],
        ['2026-07-28', 'Fiestas Patrias'], ['2026-07-29', 'Fiestas Patrias'], ['2026-08-06', 'Batalla de Junín'], ['2026-08-30', 'Santa Rosa de Lima'],
        ['2026-10-08', 'Combate de Angamos'], ['2026-11-01', 'Día de Todos los Santos'], ['2026-12-08', 'Inmaculada Concepción'],
        ['2026-12-09', 'Batalla de Ayacucho'], ['2026-12-25', 'Navidad'],
        ['2027-01-01', 'Año Nuevo'], ['2027-03-25', 'Jueves Santo'], ['2027-03-26', 'Viernes Santo'], ['2027-05-01', 'Día del Trabajo'],
        ['2027-06-07', 'Batalla de Arica y Día de la Bandera'], ['2027-06-29', 'San Pedro y San Pablo'], ['2027-07-23', 'Día de la Fuerza Aérea del Perú'],
        ['2027-07-28', 'Fiestas Patrias'], ['2027-07-29', 'Fiestas Patrias'], ['2027-08-06', 'Batalla de Junín'], ['2027-08-30', 'Santa Rosa de Lima'],
        ['2027-10-08', 'Combate de Angamos'], ['2027-11-01', 'Día de Todos los Santos'], ['2027-12-08', 'Inmaculada Concepción'],
        ['2027-12-09', 'Batalla de Ayacucho'], ['2027-12-25', 'Navidad'],
    ];

    public function up(): void
    {
        $ahora = now();
        $roles = DB::table('roles')->pluck('id', 'clave');

        // Niveles de los permisos existentes (solo la primera vez: después los cambia JCB en Equipo y permisos).
        if (! DB::table('secuencias')->where('clave', 'F2-1-niveles')->exists()) {
            $internos = DB::table('roles')->where('tipo', 'interno')->pluck('id');
            DB::table('rol_modulo')->update(['nivel' => 'editar']);
            DB::table('rol_modulo')->whereIn('rol_id', [$roles['administrador'] ?? 0, $roles['gerencia'] ?? 0])->update(['nivel' => 'aprobar']);
            DB::table('rol_modulo')->whereIn('rol_id', $internos)
                ->where('modulo_id', DB::table('modulos')->where('clave', 'advance')->value('id'))->update(['nivel' => 'aprobar']);
            DB::table('secuencias')->insert(['clave' => 'F2-1-niveles', 'ultimo' => 1, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }

        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
        $modulos = DB::table('modulos')->pluck('id', 'clave');
        foreach (self::PERMISOS as [$rol, $modulo, $seccion, $ordenSeccion, $orden, $nivel]) {
            $clave = ['rol_id' => $roles[$rol], 'modulo_id' => $modulos[$modulo]];
            if (! DB::table('rol_modulo')->where($clave)->exists()) {
                DB::table('rol_modulo')->insert($clave + ['seccion' => $seccion, 'orden_seccion' => $ordenSeccion, 'orden' => $orden,
                    'nivel' => $nivel, 'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }

        foreach (self::CONFIGURACION as $p) {
            $datos = $p + ['grupo' => self::GRUPO, 'pantalla' => 'configuracion', 'updated_at' => $ahora];
            if (DB::table('configuracion')->where('clave', $p['clave'])->exists()) {
                unset($datos['valor']);
                DB::table('configuracion')->where('clave', $p['clave'])->update($datos);
            } else {
                DB::table('configuracion')->insert($datos + ['created_at' => $ahora]);
            }
        }
        DB::table('configuracion')->where('clave', 'incidencia_horas')->update([
            'etiqueta' => 'Plazo para reportar reclamos tras la entrega (horas)',
            'descripcion' => 'Horas desde la entrega en las que el comprador puede abrir un reclamo de la orden.',
        ]);
        ConfiguracionService::limpiarCache();

        foreach (self::FERIADOS as [$fecha, $descripcion]) {
            if (! DB::table('feriados')->where('fecha', $fecha)->exists()) {
                DB::table('feriados')->insert(['fecha' => $fecha, 'descripcion' => $descripcion, 'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }

        // Preferencias de notificación: el evento "incidencia" pasa a llamarse "caso".
        if (Schema::hasTable('preferencias_notificacion')) {
            $conCaso = DB::table('preferencias_notificacion')->where('evento', 'caso')->pluck('user_id');
            DB::table('preferencias_notificacion')->where('evento', 'incidencia')->whereNotIn('user_id', $conCaso)->update(['evento' => 'caso']);
            DB::table('preferencias_notificacion')->where('evento', 'incidencia')->delete();
        }

        $this->migrarIncidencias($ahora);
        $this->olvidarPermisos();
    }

    /** P-57: cada incidencia de Fase 1 pasa a un caso de tipo Reclamo; la respuesta del fabricante pasa a un mensaje. */
    private function migrarIncidencias($ahora): void
    {
        if (! Schema::hasTable('incidencias')) {
            return;
        }
        $area = DB::table('roles')->where('clave', 'comercial')->value('id');
        foreach (DB::table('incidencias')->orderBy('id')->get() as $i) {
            if (DB::table('casos')->where('incidencia_id', $i->id)->exists()) {
                continue;
            }
            $orden = DB::table('ordenes')->where('id', $i->orden_id)->first();
            if (! $orden) {
                continue;
            }
            DB::table('secuencias')->insertOrIgnore(['clave' => 'RC', 'ultimo' => 0, 'created_at' => $ahora, 'updated_at' => $ahora]);
            $n = DB::table('secuencias')->where('clave', 'RC')->value('ultimo') + 1;
            DB::table('secuencias')->where('clave', 'RC')->update(['ultimo' => $n, 'updated_at' => $ahora]);
            $resuelta = $i->estado === 'Resuelta';
            $casoId = DB::table('casos')->insertGetId([
                'codigo' => 'RC-'.str_pad((string) $n, 4, '0', STR_PAD_LEFT), 'tipo' => 'Reclamo', 'orden_id' => $orden->id,
                'comprador_id' => $orden->comprador_id, 'fabricante_id' => $orden->fabricante_id,
                'abierto_por' => $i->reportada_por === 'Comprador' ? 'comprador' : 'jcb', 'user_id' => $i->user_id,
                'motivo' => $i->descripcion, 'area_rol_id' => $area, 'plazo_at' => substr((string) $i->created_at, 0, 10),
                'estado' => $resuelta ? 'Resuelto' : ($i->respuesta_fabricante ? 'En análisis' : 'Abierto'),
                'resolucion' => $i->resolucion, 'resuelto_por' => $i->resuelta_por, 'resuelto_at' => $i->resuelta_at,
                'incidencia_id' => $i->id, 'created_at' => $i->created_at, 'updated_at' => $ahora,
            ]);
            if ($i->respuesta_fabricante) {
                DB::table('caso_mensajes')->insert(['caso_id' => $casoId, 'user_id' => null, 'parte' => 'fabricante',
                    'texto' => $i->respuesta_fabricante, 'created_at' => $i->updated_at, 'updated_at' => $i->updated_at]);
            }
        }
    }

    public function down(): void
    {
        DB::table('casos')->whereNotNull('incidencia_id')->delete();
        DB::table('feriados')->whereIn('fecha', array_column(self::FERIADOS, 0))->delete();
        DB::table('configuracion')->whereIn('clave', array_column(self::CONFIGURACION, 'clave'))->delete();
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        DB::table('secuencias')->where('clave', 'F2-1-niveles')->delete();
        ConfiguracionService::limpiarCache();
        $this->olvidarPermisos();
    }

    /** Los permisos por rol se guardan en caché (Rol::olvidarPermisos). */
    private function olvidarPermisos(): void
    {
        foreach (DB::table('roles')->pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
            cache()->forget("rol:{$id}:niveles");
        }
    }
};
