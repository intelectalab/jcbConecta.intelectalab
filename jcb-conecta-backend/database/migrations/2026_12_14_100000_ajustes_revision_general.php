<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use App\Services\ConfiguracionService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Correcciones de la revisión general (E7 a E35). Repetible.
 *  - E11: último paso de tiempo TOTP aceptado, para no aceptar dos veces el mismo código.
 *  - E21: borrado lógico de las evaluaciones del fabricante (cascada del fabricante).
 *  - E24: indicador de impuesto en las escalas de precio y en la contraoferta.
 *  - E33: "Primeros pasos" se desmarca sin borrar la fila (completado_at nulo).
 *  - Plazo de incidencias congelado en cada orden (ordenes.horas_incidencia), como el resto de sus términos.
 *  - E22: umbrales de negocio editables en Configuración > Reglas de operación.
 */
return new class extends Migration
{
    private const GRUPO = 'Reglas de operación';

    private const CONFIGURACION = [
        ['clave' => 'riesgo_dias_atraso', 'valor' => '3', 'tipo' => 'entero', 'etiqueta' => 'Días de atraso para marcar una orden como atrasada', 'descripcion' => 'Días sobre la fecha plan del siguiente hito.', 'minimo' => 0, 'maximo' => 60, 'orden' => 80],
        ['clave' => 'incidencia_horas', 'valor' => '72', 'tipo' => 'entero', 'etiqueta' => 'Plazo para reportar incidencias (horas)', 'descripcion' => 'Horas desde la entrega en las que el comprador puede reportar una incidencia.', 'minimo' => 1, 'maximo' => 720, 'orden' => 81],
        ['clave' => 'aprobacion_documentos_minimos', 'valor' => '4', 'tipo' => 'entero', 'etiqueta' => 'Documentos mínimos para aprobar un fabricante', 'descripcion' => null, 'minimo' => 0, 'maximo' => 20, 'orden' => 82],
        ['clave' => 'aprobacion_puntaje_minimo', 'valor' => '3.0', 'tipo' => 'decimal', 'etiqueta' => 'Puntaje mínimo de evaluación para aprobar', 'descripcion' => 'Promedio de la evaluación (1 a 5).', 'minimo' => 1, 'maximo' => 5, 'orden' => 83],
        ['clave' => 'cotizacion_validez_dias', 'valor' => '15', 'tipo' => 'entero', 'etiqueta' => 'Validez sugerida de una cotización (días)', 'descripcion' => null, 'minimo' => 1, 'maximo' => 180, 'orden' => 84],
        ['clave' => 'invitacion_dias', 'valor' => '14', 'tipo' => 'entero', 'etiqueta' => 'Vigencia de una invitación al equipo (días)', 'descripcion' => null, 'minimo' => 1, 'maximo' => 90, 'orden' => 85],
        ['clave' => 'capacidad_umbral_alto', 'valor' => '85', 'tipo' => 'entero', 'etiqueta' => 'Uso de capacidad alto (%)', 'descripcion' => 'Por encima de este uso la barra se muestra en rojo.', 'minimo' => 1, 'maximo' => 200, 'orden' => 86],
        ['clave' => 'capacidad_umbral_medio', 'valor' => '60', 'tipo' => 'entero', 'etiqueta' => 'Uso de capacidad medio (%)', 'descripcion' => 'Por encima de este uso la barra se muestra en ámbar.', 'minimo' => 1, 'maximo' => 200, 'orden' => 87],
        ['clave' => 'contraoferta_descuento_sugerido', 'valor' => '5.0', 'tipo' => 'decimal', 'etiqueta' => 'Descuento sugerido en contraofertas (%)', 'descripcion' => 'Precio que se propone al comprador al contraofertar.', 'minimo' => 0, 'maximo' => 90, 'orden' => 88],
    ];

    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'two_factor_ultimo_paso')) {
                $table->unsignedBigInteger('two_factor_ultimo_paso')->nullable()->after('two_factor_confirmado_at')
                    ->comment('Último paso de tiempo TOTP aceptado (evita reutilizar un código)');
            }
        });

        Schema::table('fabricante_evaluaciones', function (Blueprint $table) {
            if (! Schema::hasColumn('fabricante_evaluaciones', 'deleted_at')) {
                $table->softDeletes();
            }
        });

        if (Schema::hasTable('primeros_pasos')) {
            Schema::table('primeros_pasos', function (Blueprint $table) {
                $table->timestamp('completado_at')->nullable()->comment('Nulo = paso desmarcado')->change();
            });
        }

        Schema::table('ordenes', function (Blueprint $table) {
            if (! Schema::hasColumn('ordenes', 'horas_incidencia')) {
                $table->unsignedSmallInteger('horas_incidencia')->nullable()->after('plazo_dias')
                    ->comment('Plazo para reportar incidencias, congelado al crear la orden');
            }
        });

        foreach (['cotizacion_escalas' => 'precio', 'contraofertas' => 'precio'] as $tabla => $despues) {
            Schema::table($tabla, function (Blueprint $table) use ($tabla, $despues) {
                if (! Schema::hasColumn($tabla, 'precio_incluye_impuesto')) {
                    $table->boolean('precio_incluye_impuesto')->default(false)->after($despues)->comment('Regla 7: el precio incluye impuesto');
                }
            });
        }

        $ahora = now();
        foreach (self::CONFIGURACION as $p) {
            $datos = $p + ['grupo' => self::GRUPO, 'pantalla' => 'configuracion', 'updated_at' => $ahora];
            if (DB::table('configuracion')->where('clave', $p['clave'])->exists()) {
                unset($datos['valor']);
                DB::table('configuracion')->where('clave', $p['clave'])->update($datos);
            } else {
                DB::table('configuracion')->insert($datos + ['created_at' => $ahora]);
            }
        }
        ConfiguracionService::limpiarCache();

        // Las órdenes anteriores quedan con el plazo vigente al aplicar este cambio.
        $horas = (int) (DB::table('configuracion')->where('clave', 'incidencia_horas')->value('valor') ?? 72);
        DB::table('ordenes')->whereNull('horas_incidencia')->update(['horas_incidencia' => $horas]);
    }

    public function down(): void
    {
        DB::table('configuracion')->whereIn('clave', array_column(self::CONFIGURACION, 'clave'))->delete();
        ConfiguracionService::limpiarCache();

        if (Schema::hasTable('primeros_pasos')) {
            DB::table('primeros_pasos')->whereNull('completado_at')->delete();
            Schema::table('primeros_pasos', function (Blueprint $table) {
                $table->timestamp('completado_at')->nullable(false)->comment('')->change();
            });
        }

        Schema::table('ordenes', function (Blueprint $table) {
            if (Schema::hasColumn('ordenes', 'horas_incidencia')) {
                $table->dropColumn('horas_incidencia');
            }
        });

        foreach (['cotizacion_escalas', 'contraofertas'] as $tabla) {
            Schema::table($tabla, function (Blueprint $table) use ($tabla) {
                if (Schema::hasColumn($tabla, 'precio_incluye_impuesto')) {
                    $table->dropColumn('precio_incluye_impuesto');
                }
            });
        }

        Schema::table('fabricante_evaluaciones', function (Blueprint $table) {
            if (Schema::hasColumn('fabricante_evaluaciones', 'deleted_at')) {
                $table->dropSoftDeletes();
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'two_factor_ultimo_paso')) {
                $table->dropColumn('two_factor_ultimo_paso');
            }
        });
    }
};
