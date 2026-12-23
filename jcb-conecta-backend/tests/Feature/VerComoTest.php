<?php

namespace Tests\Feature;

use App\Models\Bitacora;
use App\Models\Comprador;
use App\Models\Plan;
use App\Models\Rol;
use App\Models\TokenAcceso;
use App\Models\User;
use App\Services\SesionService;
use Illuminate\Http\Request;
use Tests\TestCase;

/** V5 (D-29): ver la plataforma como otro usuario, solo de consulta. Usa tokens reales: la regla depende del token. */
class VerComoTest extends TestCase
{
    private User $admin;

    private User $comprador;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->crearUsuario(Rol::ADMINISTRADOR, ['name' => 'Ana Admin']);
        $c = Comprador::create(['razon_social' => 'Distribuidora', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->comprador = $this->crearUsuario('comprador', ['comprador_id' => $c->id, 'name' => 'Luis Comprador']);
    }

    private function token(User $u): string
    {
        return app(SesionService::class)->crearAcceso($u, Request::create('/'));
    }

    private function con(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    public function test_el_administrador_ve_como_un_comprador_y_no_puede_hacer_cambios(): void
    {
        $propio = $this->token($this->admin);
        $lista = $this->con($propio)->getJson('/api/ver-como')->assertOk()->json('usuarios');
        $this->assertSame([$this->comprador->id], array_column($lista, 'id'));

        $ver = $this->con($propio)->postJson("/api/ver-como/{$this->comprador->id}")->assertOk()->json('token');
        $this->con($ver)->getJson('/api/auth/yo')->assertOk()->assertJsonPath('correo', $this->comprador->email)
            ->assertJsonPath('ver_como.administrador', 'Ana Admin')->assertJsonPath('puede_ver_como', false);
        $this->con($ver)->getJson('/api/mi-empresa')->assertOk()->assertJsonPath('razon_social', 'Distribuidora');

        // Solo consulta: ni acciones, ni chat, ni sesiones, ni volver a suplantar.
        $this->con($ver)->putJson('/api/mi-empresa', ['contacto' => 'Otro', 'ciudad' => 'X'])->assertStatus(403)->assertJsonPath('codigo', 'ver_como');
        $this->con($ver)->putJson('/api/cuenta/password', [])->assertStatus(403)->assertJsonPath('codigo', 'ver_como');
        $this->con($ver)->getJson('/api/chat/hilos')->assertStatus(403)->assertJsonPath('codigo', 'ver_como');
        $this->con($ver)->getJson('/api/cuenta/sesiones')->assertStatus(403);
        $this->con($ver)->postJson("/api/ver-como/{$this->comprador->id}")->assertStatus(403);
        $this->assertSame('Luis', $this->comprador->comprador->fresh()->contacto);

        // Lo que se registra mientras mira queda a su nombre, y el comprador no tiene una sesión nueva ni un último acceso.
        $this->con($ver)->get('/api/estado-cuenta/pdf')->assertOk();
        $this->assertNull($this->comprador->fresh()->ultimo_acceso_at);
        $this->assertFalse(Bitacora::where('usuario', 'Luis Comprador')->exists());
        $this->assertTrue(Bitacora::where('usuario', 'Ana Admin')->where('accion', 'like', 'Empezó a ver la plataforma como «Luis Comprador»%')->exists());

        $this->con($ver)->postJson('/api/ver-como/terminar')->assertOk();
        $this->assertTrue(Bitacora::where('usuario', 'Ana Admin')->where('accion', 'Dejó de ver la plataforma como «Luis Comprador»')->exists());
        $this->con($ver)->getJson('/api/auth/yo')->assertStatus(401);
        $this->con($propio)->getJson('/api/auth/yo')->assertOk()->assertJsonPath('ver_como', null)->assertJsonPath('puede_ver_como', true);
    }

    public function test_solo_administradores_y_nunca_a_otro_administrador_ni_a_un_inactivo(): void
    {
        $gerencia = $this->token($this->crearUsuario('gerencia'));
        $this->con($gerencia)->getJson('/api/ver-como')->assertStatus(403);
        $this->con($gerencia)->postJson("/api/ver-como/{$this->comprador->id}")->assertStatus(403);
        $this->con($this->token($this->comprador))->getJson('/api/ver-como')->assertStatus(403);

        $otroAdmin = $this->crearUsuario();
        $propio = $this->token($this->admin);
        $this->con($propio)->postJson("/api/ver-como/{$otroAdmin->id}")->assertStatus(422);
        $this->comprador->update(['activo' => false]);
        $this->con($propio)->postJson("/api/ver-como/{$this->comprador->id}")->assertStatus(422);
    }

    public function test_la_vista_termina_si_el_administrador_sale_o_deja_de_serlo(): void
    {
        $propio = $this->token($this->admin);
        $ver = $this->con($propio)->postJson("/api/ver-como/{$this->comprador->id}")->json('token');
        $this->con($propio)->postJson('/api/auth/logout')->assertOk();
        $this->assertSame(0, TokenAcceso::count());
        $this->con($ver)->getJson('/api/auth/yo')->assertStatus(401);

        $propio = $this->token($this->admin);
        $ver = $this->con($propio)->postJson("/api/ver-como/{$this->comprador->id}")->json('token');
        $this->admin->update(['rol_id' => Rol::where('clave', 'gerencia')->value('id')]);
        $this->con($ver)->getJson('/api/auth/yo')->assertStatus(401);
        $this->assertNull(TokenAcceso::whereNotNull('visto_por')->first());
    }
}
