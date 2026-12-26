<?php

namespace App\Providers;

use App\Database\ConexionPostgres;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\TokenAcceso;
use Illuminate\Database\Connection;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // D-40: en PostgreSQL las búsquedas y el orden se comportan como en MySQL.
        Connection::resolverFor('pgsql', fn (...$datos) => new ConexionPostgres(...$datos));

        // Una instancia por petición: los parámetros se leen de la caché una sola vez (Reglas e Impuesto los consultan por fila).
        $this->app->scoped(\App\Services\ConfiguracionService::class);
    }

    public function boot(): void
    {
        Sanctum::usePersonalAccessTokenModel(TokenAcceso::class);

        // Nombres cortos para relaciones polimórficas de empresas (documentos, solicitudes de plan).
        Relation::morphMap(['comprador' => Comprador::class, 'fabricante' => Fabricante::class]);

        // Límite general de la API pública (recuperación de contraseña, dos pasos).
        // E10: ingresos desde una IP, con cualquier correo.
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute((int) config('jcb.seguridad.login_max_por_ip', 20))->by($request->ip())
            ->response(fn () => response()->json(['message' => 'Demasiados intentos de ingreso desde esta conexión. Espera un minuto.'], 429)));
        RateLimiter::for('publica', fn (Request $request) => Limit::perMinute(10)->by($request->ip())
            ->response(fn () => response()->json(['message' => 'Demasiadas solicitudes. Espera un momento.'], 429)));
        // D-30: los formatos van aparte, para que descargarlos no impida enviar el registro.
        RateLimiter::for('formatos', fn (Request $request) => Limit::perMinute(30)->by($request->ip())
            ->response(fn () => response()->json(['message' => 'Demasiadas descargas. Espera un momento.'], 429)));
    }
}
