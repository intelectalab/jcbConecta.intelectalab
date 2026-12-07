<?php

namespace App\Services;

use App\Models\Configuracion;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;

class ConfiguracionService
{
    private const CACHE = 'configuracion:valores';

    /** Parámetros que deben quedar en orden: el primero menor que el segundo (con los valores nuevos o los vigentes). */
    private const MENOR_QUE = [['capacidad_umbral_medio', 'capacidad_umbral_alto']];

    /** Valores leídos en esta petición: el servicio es "scoped", así que la caché se consulta una sola vez por petición. */
    private ?array $valores = null;

    public function __construct(private readonly BitacoraService $bitacora) {}

    /** Valor tipado de un parámetro. */
    public function valor(string $clave, mixed $porDefecto = null): mixed
    {
        $this->valores ??= Cache::rememberForever(self::CACHE, fn () => Configuracion::all()
            ->mapWithKeys(fn (Configuracion $c) => [$c->clave => $c->valorTipado()])->all());

        return $this->valores[$clave] ?? $porDefecto;
    }

    /** Descarta los valores guardados (tras cambiar parámetros, también desde migraciones). */
    public static function limpiarCache(): void
    {
        Cache::forget(self::CACHE);
        if (app()->resolved(self::class)) {
            app(self::class)->valores = null;
        }
    }

    /** Parámetros agrupados de una pantalla (Configuración o Recomendaciones). */
    public function agrupada(string $pantalla = 'configuracion'): Collection
    {
        return Configuracion::where('pantalla', $pantalla)->orderBy('orden')->get()
            ->map(fn (Configuracion $c) => [
                'clave' => $c->clave,
                'valor' => $c->valorTipado(),
                'tipo' => $c->tipo,
                'grupo' => $c->grupo,
                'etiqueta' => $c->etiqueta,
                'descripcion' => $c->descripcion,
                'minimo' => $c->minimo,
                'maximo' => $c->maximo,
            ])
            ->groupBy('grupo')
            ->map(fn ($items, $grupo) => ['grupo' => $grupo, 'parametros' => $items->values()])
            ->values();
    }

    /**
     * Actualiza varios parámetros. Valida tipo y rango y deja constancia en la bitácora.
     *
     * @param  array<string, mixed>  $valores
     */
    public function actualizar(array $valores, int $usuarioId): void
    {
        $parametros = Configuracion::whereIn('clave', array_keys($valores))->get()->keyBy('clave');
        $errores = [];

        foreach ($valores as $clave => $valor) {
            $p = $parametros->get($clave);
            if (! $p) {
                $errores["valores.{$clave}"] = 'El parámetro no existe.';
                continue;
            }
            if ($p->tipo === 'booleano') {
                if (! in_array($valor, [true, false, 0, 1, '0', '1'], true)) {
                    $errores["valores.{$clave}"] = "El valor de «{$p->etiqueta}» debe ser verdadero o falso.";
                }
                continue;
            }
            if (in_array($p->tipo, ['entero', 'decimal'], true)) {
                if (! is_numeric($valor) || ($p->tipo === 'entero' && (string) (int) $valor !== (string) $valor && (int) $valor != $valor)) {
                    $errores["valores.{$clave}"] = "El valor de «{$p->etiqueta}» debe ser un número".($p->tipo === 'entero' ? ' entero.' : '.');
                    continue;
                }
                if (($p->minimo !== null && $valor < $p->minimo) || ($p->maximo !== null && $valor > $p->maximo)) {
                    $errores["valores.{$clave}"] = "El valor de «{$p->etiqueta}» debe estar entre {$p->minimo} y {$p->maximo}.";
                }
            }
        }
        foreach (self::MENOR_QUE as [$menor, $mayor]) {
            if (! array_key_exists($menor, $valores) && ! array_key_exists($mayor, $valores)) {
                continue;
            }
            $actuales = Configuracion::whereIn('clave', [$menor, $mayor])->get()->keyBy('clave');
            if ($actuales->count() < 2) {
                continue;
            }
            $a = (float) ($valores[$menor] ?? $actuales[$menor]->valor);
            $b = (float) ($valores[$mayor] ?? $actuales[$mayor]->valor);
            if ($a >= $b) {
                $errores['valores.'.(array_key_exists($menor, $valores) ? $menor : $mayor)] ??=
                    "«{$actuales[$menor]->etiqueta}» debe ser menor que «{$actuales[$mayor]->etiqueta}».";
            }
        }
        if ($errores) {
            throw ValidationException::withMessages($errores);
        }

        foreach ($valores as $clave => $valor) {
            $p = $parametros[$clave];
            $nuevo = $p->tipo === 'booleano' ? ((bool) $valor ? '1' : '0') : (string) $valor;
            if ($nuevo === (string) $p->valor) {
                continue;
            }
            $anterior = $p->valorTipado();
            $p->update(['valor' => $nuevo, 'updated_by' => $usuarioId]);
            $this->bitacora->registrar(
                "Cambió «{$p->etiqueta}» de ".$this->texto($anterior).' a '.$this->texto($p->valorTipado()),
                'Configuración', $p
            );
        }
        self::limpiarCache();
    }

    private function texto(mixed $valor): string
    {
        return is_bool($valor) ? ($valor ? 'activado' : 'desactivado') : (string) $valor;
    }
}
