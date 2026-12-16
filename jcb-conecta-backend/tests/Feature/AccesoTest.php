<?php

namespace Tests\Feature;

use App\Models\Rol;
use App\Models\TokenAcceso;
use Illuminate\Support\Facades\Notification;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class AccesoTest extends TestCase
{
    public function test_credenciales_incorrectas_responden_422_en_espanol(): void
    {
        $this->crearUsuario(Rol::TIPO_COMPRADOR, ['email' => 'c@prueba.local']);
        $this->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'mala'])
            ->assertStatus(422)->assertJsonPath('errors.correo.0', 'El correo o la contraseña no son correctos.');
    }

    public function test_limite_de_intentos_bloquea_el_ingreso(): void
    {
        // E36: con el reloj fijo, el tiempo de espera es siempre 60 s aunque los intentos tarden más de un segundo.
        $this->freezeTime();
        $this->crearUsuario(Rol::TIPO_COMPRADOR, ['email' => 'c@prueba.local']);
        for ($i = 0; $i < config('jcb.seguridad.login_max_intentos'); $i++) {
            $this->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'mala'])->assertStatus(422);
        }
        $this->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'Clave-Prueba-123'])
            ->assertStatus(429)->assertJsonFragment(['message' => __('auth.throttle', ['seconds' => 60])]);
    }

    public function test_comprador_sin_dos_pasos_recibe_token_con_vencimiento(): void
    {
        $this->crearUsuario(Rol::TIPO_COMPRADOR, ['email' => 'c@prueba.local']);
        $r = $this->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'Clave-Prueba-123'])
            ->assertOk()->assertJsonPath('usuario.rol.clave', 'comprador');
        $this->assertNotEmpty($r->json('token'));
        $this->assertNotNull(TokenAcceso::first()->expires_at);
    }

    public function test_interno_debe_configurar_y_usar_dos_pasos(): void
    {
        $user = $this->crearUsuario(Rol::ADMINISTRADOR, ['email' => 'a@prueba.local']);
        $r = $this->postJson('/api/auth/login', ['correo' => 'a@prueba.local', 'password' => 'Clave-Prueba-123'])
            ->assertOk()->assertJson(['requiere_dos_pasos' => true, 'configurar' => true]);
        $temporal = $r->json('token_temporal');

        // El token temporal no da acceso a la plataforma.
        $this->withToken($temporal)->getJson('/api/menu')->assertStatus(403);

        $this->withToken($temporal)->postJson('/api/auth/dos-pasos', ['codigo' => '000000'])->assertStatus(422);

        $codigo = (new Google2FA)->getCurrentOtp($r->json('secreto'));
        $final = $this->withToken($temporal)->postJson('/api/auth/dos-pasos', ['codigo' => $codigo])->assertOk();
        $this->assertNotNull($user->fresh()->two_factor_confirmado_at);

        $this->app['auth']->forgetGuards();
        $this->withToken($final->json('token'))->getJson('/api/menu')->assertOk();
    }

    public function test_d24_cuenta_de_prueba_exceptuada_entra_sin_dos_pasos(): void
    {
        config(['jcb.seguridad.dos_pasos_exceptuados' => ['prueba.compartida@prueba.local']]);
        $this->crearUsuario(Rol::ADMINISTRADOR, ['email' => 'Prueba.Compartida@prueba.local']);
        $r = $this->postJson('/api/auth/login', ['correo' => 'Prueba.Compartida@prueba.local', 'password' => 'Clave-Prueba-123'])
            ->assertOk()->assertJsonMissingPath('requiere_dos_pasos')
            ->assertJsonPath('usuario.dos_pasos_obligatorio', false)->assertJsonPath('usuario.dos_pasos_activo', false);
        $this->withToken($r->json('token'))->getJson('/api/menu')->assertOk();

        // Otro administrador sigue obligado.
        $this->app['auth']->forgetGuards();
        $this->crearUsuario(Rol::ADMINISTRADOR, ['email' => 'otro@prueba.local']);
        $this->postJson('/api/auth/login', ['correo' => 'otro@prueba.local', 'password' => 'Clave-Prueba-123'])
            ->assertOk()->assertJson(['requiere_dos_pasos' => true]);
    }

    public function test_e10_limite_por_correo_desde_varias_ip_avisa_al_usuario(): void
    {
        Notification::fake();
        $user = $this->crearUsuario(Rol::TIPO_COMPRADOR, ['email' => 'c@prueba.local']);
        for ($i = 0; $i < config('jcb.seguridad.login_max_por_correo'); $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
                ->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'mala'])->assertStatus(422);
        }
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.1.1'])
            ->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'Clave-Prueba-123'])->assertStatus(429);
        Notification::assertSentTo($user, \App\Notifications\AvisoCorreo::class);
    }

    public function test_e11_dos_pasos_con_limite_de_intentos_y_sin_reutilizar_codigos(): void
    {
        $this->crearUsuario(Rol::ADMINISTRADOR, ['email' => 'a@prueba.local']);
        $r = $this->postJson('/api/auth/login', ['correo' => 'a@prueba.local', 'password' => 'Clave-Prueba-123'])->assertOk();
        $codigo = (new Google2FA)->getCurrentOtp($r->json('secreto'));
        $this->withToken($r->json('token_temporal'))->postJson('/api/auth/dos-pasos', ['codigo' => $codigo])->assertOk();

        // El mismo código no sirve dos veces.
        $this->app['auth']->forgetGuards();
        $temporal = $this->postJson('/api/auth/login', ['correo' => 'a@prueba.local', 'password' => 'Clave-Prueba-123'])->assertOk()->json('token_temporal');
        $this->app['auth']->forgetGuards();
        $this->withToken($temporal)->postJson('/api/auth/dos-pasos', ['codigo' => $codigo])->assertStatus(422);

        // Con el máximo de códigos errados (el reutilizado cuenta) el token temporal se revoca...
        for ($i = 1; $i < config('jcb.seguridad.dos_pasos_max_intentos'); $i++) {
            $this->app['auth']->forgetGuards();
            $this->withToken($temporal)->postJson('/api/auth/dos-pasos', ['codigo' => '000000'])->assertStatus(422);
        }
        $this->app['auth']->forgetGuards();
        $this->withToken($temporal)->postJson('/api/auth/dos-pasos', ['codigo' => '000000'])->assertStatus(401);

        // ...y un ingreso nuevo queda bloqueado en el segundo paso hasta que pase el tiempo de bloqueo.
        $this->app['auth']->forgetGuards();
        $otro = $this->postJson('/api/auth/login', ['correo' => 'a@prueba.local', 'password' => 'Clave-Prueba-123'])->assertOk()->json('token_temporal');
        $this->app['auth']->forgetGuards();
        $this->withToken($otro)->postJson('/api/auth/dos-pasos', ['codigo' => (new Google2FA)->getCurrentOtp($r->json('secreto'))])->assertStatus(429);
    }

    public function test_cierre_por_inactividad(): void
    {
        $this->crearUsuario(Rol::TIPO_COMPRADOR, ['email' => 'c@prueba.local']);
        $token = $this->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'Clave-Prueba-123'])->json('token');
        TokenAcceso::query()->update(['actividad_at' => now()->subMinutes(config('jcb.seguridad.inactividad_minutos') + 1)]);

        $this->withToken($token)->getJson('/api/auth/yo')->assertStatus(401)->assertJsonPath('codigo', 'sesion_inactiva');
        $this->assertSame(0, TokenAcceso::count());
    }

    public function test_usuario_desactivado_no_ingresa(): void
    {
        $this->crearUsuario(Rol::TIPO_COMPRADOR, ['email' => 'c@prueba.local', 'activo' => false]);
        $this->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'Clave-Prueba-123'])->assertStatus(403);
    }

    public function test_recuperar_no_revela_si_el_correo_existe(): void
    {
        Notification::fake();
        $this->postJson('/api/auth/recuperar', ['correo' => 'nadie@prueba.local'])->assertOk()
            ->assertJsonPath('message', __('passwords.sent'));
    }

    public function test_sin_sesion_responde_401_en_espanol(): void
    {
        $this->getJson('/api/menu')->assertStatus(401)->assertJsonPath('message', 'Tu sesión no es válida o venció. Ingresa de nuevo.');
    }

    public function test_la_sesion_de_la_app_movil_se_reconoce_en_sesiones_activas(): void
    {
        $this->crearUsuario(Rol::TIPO_COMPRADOR, ['email' => 'c@prueba.local']);
        $token = $this->withHeader('User-Agent', 'JCBConectaApp/1.0 (Android)')
            ->postJson('/api/auth/login', ['correo' => 'c@prueba.local', 'password' => 'Clave-Prueba-123'])->assertOk()->json('token');
        $this->withHeader('Authorization', "Bearer {$token}")->getJson('/api/cuenta/sesiones')
            ->assertOk()->assertJsonPath('0.dispositivo', 'App JCB CONECTA · Android');
    }
}
