<?php

use App\Http\Middleware\ControlarSesion;
use App\Http\Middleware\VerificarPermisoRuta;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Laravel\Sanctum\Http\Middleware\CheckForAnyAbility;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Routing\Exceptions\InvalidSignatureException;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // D-40: la API en Node entrega las rutas sin migrar desde este mismo equipo; así se registra la IP real de la persona.
        $middleware->trustProxies(at: ['127.0.0.1', '::1']);
        $middleware->alias([
            'ability' => CheckForAnyAbility::class,
            'sesion' => ControlarSesion::class,
            'ver-como' => \App\Http\Middleware\ModoVerComo::class,
            'permiso' => VerificarPermisoRuta::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            return response()->json(['message' => 'Tu sesión no es válida o venció. Ingresa de nuevo.', 'codigo' => 'no_autenticado'], 401);
        });
        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => $e->getPrevious() ? 'El registro no existe.' : ($e->getMessage() && ! str_starts_with($e->getMessage(), 'The route ') ? $e->getMessage() : 'La dirección no existe o está incompleta.')], 404);
            }
        });
        $exceptions->render(function (AccessDeniedHttpException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => $e->getMessage() && $e->getMessage() !== 'This action is unauthorized.' ? $e->getMessage() : 'No tienes permiso para realizar esta acción.'], 403);
            }
        });
        // E15: enlace firmado vencido (fotos, videos y evidencias: 60 minutos).
        $exceptions->render(function (InvalidSignatureException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'El enlace del archivo venció. Actualiza la página para verlo.'], 403);
            }
        });
        // E26: dos envíos simultáneos de la misma acción (aceptar, calificar, vincular...): la base impide el duplicado.
        $exceptions->render(function (UniqueConstraintViolationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'Esta acción ya se registró. Actualiza la pantalla para ver el estado actual.'], 422);
            }
        });
        // E15: el resto de errores HTTP y los errores inesperados, siempre en español.
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*') || $e instanceof ValidationException || $e instanceof HttpResponseException || $e instanceof AuthenticationException) {
                return null;
            }
            $estado = $e instanceof HttpExceptionInterface ? $e->getStatusCode() : 500;
            $mensaje = match (true) {
                $estado === 405 => 'Esta acción no está disponible.',
                $estado === 413 => 'El archivo es demasiado grande.',
                $estado === 419 => 'La sesión del formulario venció. Actualiza la página.',
                $estado === 429 => 'Demasiadas solicitudes. Espera un momento.',
                $estado === 503 => 'La plataforma está en mantenimiento. Vuelve a intentarlo en unos minutos.',
                $estado >= 500 => 'Ocurrió un error inesperado. Inténtalo de nuevo; si continúa, escribe a soporte.',
                default => null,
            };
            // El resto de los 4xx (403, 404, 409...) conserva el mensaje propio, en español, de la aplicación.
            if ($mensaje === null) {
                return null;
            }

            return response()->json(['message' => $mensaje], $estado, $e instanceof HttpExceptionInterface ? $e->getHeaders() : []);
        });
    })->create();
