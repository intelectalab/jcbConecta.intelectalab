<?php

namespace Tests\Feature;

use App\Models\Dispositivo;
use App\Models\User;
use App\Services\NotificacionService;
use App\Services\PushService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** APP-7 (P-69): registro de teléfonos y avisos push con los eventos de la campana. */
class NotificacionesPushTest extends TestCase
{
    private User $user;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->withoutDefer();
        $this->user = $this->crearUsuario('comprador');
        $this->token = $this->user->createToken('app', ['acceso'])->plainTextToken;
    }

    private function registrar(string $tokenPush = 'fcm-1'): \Illuminate\Testing\TestResponse
    {
        return $this->withHeader('Authorization', "Bearer {$this->token}")
            ->postJson('/api/notificaciones/dispositivo', ['token_push' => $tokenPush, 'plataforma' => 'android']);
    }

    public function test_registra_el_telefono_ligado_a_la_sesion(): void
    {
        $this->registrar()->assertOk()->assertJsonPath('message', 'Notificaciones activadas en este teléfono.');
        $this->registrar()->assertOk(); // repetir no duplica
        $this->assertSame(1, Dispositivo::count());
        $this->withHeader('Authorization', "Bearer {$this->token}")
            ->postJson('/api/notificaciones/dispositivo', ['token_push' => 'x', 'plataforma' => 'windows'])->assertUnprocessable();

        // Al cerrar la sesión el teléfono deja de recibir avisos.
        $this->withHeader('Authorization', "Bearer {$this->token}")->postJson('/api/auth/logout')->assertOk();
        $this->assertSame(0, Dispositivo::count());
    }

    public function test_el_mismo_telefono_pasa_a_la_otra_cuenta(): void
    {
        $this->registrar('fcm-compartido')->assertOk();
        $otro = $this->crearUsuario('fabricante');
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$otro->createToken('app', ['acceso'])->plainTextToken)
            ->postJson('/api/notificaciones/dispositivo', ['token_push' => 'fcm-compartido', 'plataforma' => 'android'])->assertOk();
        $this->assertSame($otro->id, Dispositivo::sole()->user_id);
    }

    public function test_cada_aviso_de_la_campana_llega_como_push_segun_la_preferencia(): void
    {
        $this->registrar()->assertOk();
        Log::spy();
        app(NotificacionService::class)->enviar($this->user, 'cotizacion_respondida', 'Tu cotización fue respondida.', '/mis-cotizaciones');
        Log::shouldHaveReceived('info')->withArgs(fn ($m, $c) => $m === 'Push (modo log)' && $c['texto'] === 'Tu cotización fue respondida.' && $c['enlace'] === '/mis-cotizaciones')->once();

        // Con «En la app» apagado no hay campana ni push.
        $this->user->preferenciasNotificacion()->create(['evento' => 'cotizacion_respondida', 'app' => false, 'correo' => true]);
        app(NotificacionService::class)->enviar($this->user, 'cotizacion_respondida', 'Otra.', '/mis-cotizaciones');
        Log::shouldHaveReceived('info')->withArgs(fn ($m) => $m === 'Push (modo log)')->once();
    }

    public function test_modo_firebase_envia_el_mensaje_y_olvida_tokens_invalidos(): void
    {
        $this->registrar('fcm-bueno')->assertOk();
        $this->registrar('fcm-viejo')->assertOk();
        // En Windows OpenSSL necesita su archivo de configuración para crear llaves.
        $conf = getenv('OPENSSL_CONF') ?: dirname(PHP_BINARY).'/extras/ssl/openssl.cnf';
        $opciones = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA] + (is_file($conf) ? ['config' => $conf] : []);
        openssl_pkey_export(openssl_pkey_new($opciones), $privada, null, $opciones);
        $ruta = tempnam(sys_get_temp_dir(), 'fcm');
        file_put_contents($ruta, json_encode(['project_id' => 'jcb-prueba', 'client_email' => 'push@jcb-prueba.iam.gserviceaccount.com', 'private_key' => $privada]));
        config(['services.fcm.modo' => 'firebase', 'services.fcm.credenciales' => $ruta]);
        Cache::flush();
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['access_token' => 'acceso-google']),
            'fcm.googleapis.com/*' => fn ($r) => $r['message']['token'] === 'fcm-viejo'
                ? Http::response(['error' => ['status' => 'NOT_FOUND', 'details' => [['errorCode' => 'UNREGISTERED']]]], 404)
                : Http::response(['name' => 'projects/jcb-prueba/messages/1']),
        ]);

        app(PushService::class)->enviar($this->user, 'Tu orden avanzó.', '/mis-ordenes/5', 9);

        Http::assertSent(fn ($r) => str_contains($r->url(), 'projects/jcb-prueba/messages:send')
            && $r->hasHeader('Authorization', 'Bearer acceso-google')
            && $r['message']['notification'] === ['title' => 'JCB CONECTA', 'body' => 'Tu orden avanzó.']
            && $r['message']['data'] === ['enlace' => '/mis-ordenes/5', 'notificacion_id' => '9']);
        $this->assertSame(['fcm-bueno'], Dispositivo::pluck('token_push')->all());
        @unlink($ruta);
    }

    public function test_un_error_de_firebase_no_rompe_la_accion(): void
    {
        $this->registrar()->assertOk();
        config(['services.fcm.modo' => 'firebase', 'services.fcm.credenciales' => '/no/existe.json']);
        app(NotificacionService::class)->enviar($this->user, null, 'Aviso.', '/');
        $this->assertDatabaseHas('notificaciones', ['user_id' => $this->user->id, 'texto' => 'Aviso.']);
    }
}
